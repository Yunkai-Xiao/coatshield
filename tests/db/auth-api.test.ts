// The sign-in API end to end on Postgres, with a local stand-in for Supabase Auth
// (tests/helpers/fake-gotrue.ts): DATABASE_URL, SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY set.
// Addresses and client IPs are random per test, so reruns within a rate-limit window still pass.
import { randomInt, randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { limitKey, sessionIdOf } from "@/server/auth/token";
import { startFakeGoTrue, type FakeGoTrue, type OutboxEntry } from "../helpers/fake-gotrue";
import { validIntakeBody } from "../helpers/fixtures";
import { jsonRequest, newVisitor, type FakeVisitor } from "../helpers/visitor";
import { TEST_DB_URL } from "./env";
import { describeDb, useTestSql } from "./helpers";

type RouteModules = typeof import("../api/routes");
type Routes = RouteModules & {
  call: (typeof import("../helpers/visitor"))["call"];
  setRequestHeaders: (typeof import("../helpers/fake-next-headers"))["setRequestHeaders"];
};

async function loadRoutes(): Promise<Routes> {
  vi.resetModules();
  const routes = await import("../api/routes");
  const { call } = await import("../helpers/visitor");
  const { setRequestHeaders } = await import("../helpers/fake-next-headers");
  return { ...routes, call, setRequestHeaders };
}

const ORIGIN = { origin: "http://test.local" };
const newEmail = () => `t-${randomUUID().slice(0, 12)}@example.test`;
const newIp = () => `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}`;

interface Browser {
  visitor: FakeVisitor;
  ip: string;
}
const newBrowser = (): Browser => ({ visitor: newVisitor(), ip: newIp() });

describeDb("auth API on Postgres", () => {
  const db = useTestSql();
  let fake: FakeGoTrue;
  let routes: Routes;

  beforeAll(async () => {
    fake = await startFakeGoTrue();
    vi.stubEnv("DATABASE_URL", TEST_DB_URL);
    vi.stubEnv("SUPABASE_URL", fake.url);
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "test-key");
    routes = await loadRoutes();
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    await globalThis.__coatshieldSql?.end({ timeout: 5 });
    globalThis.__coatshieldSql = undefined;
    await fake?.close();
  });

  function as<T>(browser: Browser | null, fn: () => Promise<T>): Promise<T> {
    const b = browser ?? newBrowser();
    routes.setRequestHeaders({ "x-forwarded-for": `${b.ip}, 203.0.113.1` });
    return routes.call(b.visitor, fn);
  }

  const post = (
    browser: Browser | null,
    name: "authEmail" | "authConfirm" | "authLogout",
    body: unknown,
    headers: Record<string, string> = ORIGIN
  ) => {
    const path = { authEmail: "email", authConfirm: "confirm", authLogout: "logout" }[name];
    return as(browser, () => routes[name].POST(jsonRequest("POST", `/api/v1/auth/${path}`, body, headers)));
  };

  async function me(browser: Browser | null) {
    const res = await as(browser, () => routes.me.GET());
    expect(res.status).toBe(200);
    return (await res.json()) as { auth: { enabled: boolean; methods: string[] }; user: { email: string } | null; salon: null };
  }

  const outboxFor = (email: string) => fake.outbox.filter((e) => e.email === email);
  /** What the email's link carries (the same pair the person could type). */
  const proofOf = (mail: OutboxEntry) => ({ email: mail.email, code: mail.code });
  const sessionCookie = (b: Browser) => b.visitor.jar.get("cs_session") || null;

  /** Requests an email and confirms its link; returns the browser, signed in. */
  async function signIn(email = newEmail(), browser = newBrowser()): Promise<Browser> {
    expect((await post(browser, "authEmail", { email })).status).toBe(200);
    const [mail] = outboxFor(email).slice(-1);
    expect((await post(browser, "authConfirm", proofOf(mail))).status).toBe(200);
    return browser;
  }

  test("1. /me: sign-in on, nobody signed in", async () => {
    expect(await me(null)).toEqual({ auth: { enabled: true, methods: ["email"] }, user: null, salon: null });
  });

  const alice = newBrowser();
  const aliceEmail = newEmail();

  test("2. requesting an email sends one and sets no session", async () => {
    const res = await post(alice, "authEmail", { email: aliceEmail.toUpperCase() });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(outboxFor(aliceEmail)).toHaveLength(1);
    expect(alice.visitor.setCalls.some((c) => c.name === "cs_session")).toBe(false);
  });

  test("3. confirming the link starts a 30-day HttpOnly session", async () => {
    const res = await post(alice, "authConfirm", proofOf(outboxFor(aliceEmail)[0]));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, next: "/dashboard" });
    const set = alice.visitor.setCalls.filter((c) => c.name === "cs_session").at(-1)!;
    expect(set.options).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/" });
    const days = ((set.options!.expires as Date).getTime() - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(29.9);
    expect(days).toBeLessThan(30.1);
  });

  test("4. /me shows the email and no id", async () => {
    const res = await as(alice, () => routes.me.GET());
    const body = await res.json();
    expect(body.user).toEqual({ email: aliceEmail });
    expect(body.salon).toBeNull();
    expect(JSON.stringify(body)).not.toContain('"id"');
  });

  test("5. a used link fails for anyone else", async () => {
    const bob = newBrowser();
    const res = await post(bob, "authConfirm", proofOf(outboxFor(aliceEmail)[0]));
    expect(res.status).toBe(401);
    expect((await res.json()).code).toBe("invalid_token");
    expect(sessionCookie(bob)).toBeNull();
  });

  test("6. sign-in by code; five wrong codes lock the address out", async () => {
    const email = newEmail();
    const carol = newBrowser();
    await post(carol, "authEmail", { email });
    const { code } = outboxFor(email)[0];
    expect((await post(carol, "authConfirm", { email, code })).status).toBe(200);
    expect((await me(carol)).user).toEqual({ email });

    const other = newEmail();
    const dave = newBrowser();
    await post(dave, "authEmail", { email: other });
    const right = outboxFor(other)[0].code;
    const wrong = right === "000000" ? "111111" : "000000";
    for (let i = 0; i < 5; i++) {
      expect((await post(dave, "authConfirm", { email: other, code: wrong })).status).toBe(401);
    }
    const locked = await post(dave, "authConfirm", { email: other, code: right });
    expect(locked.status).toBe(429);
    expect((await locked.json()).code).toBe("rate_limited");
  });

  test("7. next: a /dashboard path survives, anything else becomes /dashboard", async () => {
    const one = newBrowser();
    const e1 = newEmail();
    await post(one, "authEmail", { email: e1, next: "/dashboard?selected=cs-1" });
    const r1 = await post(one, "authConfirm", proofOf(outboxFor(e1)[0]));
    expect((await r1.json()).next).toBe("/dashboard?selected=cs-1");

    const two = newBrowser();
    const e2 = newEmail();
    await post(two, "authEmail", { email: e2, next: "https://evil.test" });
    const r2 = await post(two, "authConfirm", proofOf(outboxFor(e2)[0]));
    expect((await r2.json()).next).toBe("/dashboard");

    // An abandoned request's destination does not steer a later plain one from the same browser.
    const three = newBrowser();
    const e3 = newEmail();
    await post(three, "authEmail", { email: e3, next: "/dashboard/settings" });
    await post(three, "authEmail", { email: e3 });
    const r3 = await post(three, "authConfirm", proofOf(outboxFor(e3)[1]));
    expect((await r3.json()).next).toBe("/dashboard");

    // An over-long next never blocks sign-in.
    const four = newBrowser();
    const e4 = newEmail();
    expect((await post(four, "authEmail", { email: e4, next: "/dashboard?q=" + "x".repeat(500) })).status).toBe(200);
    const r4 = await post(four, "authConfirm", proofOf(outboxFor(e4)[0]));
    expect((await r4.json()).next).toBe("/dashboard");
  });

  test("8. no cookie, or a tampered one: nobody, and /me sets no cookie", async () => {
    expect((await me(newBrowser())).user).toBeNull();
    const forged = newBrowser();
    forged.visitor.jar.set("cs_session", `v1.${"A".repeat(43)}`);
    expect((await me(forged)).user).toBeNull();
    expect(forged.visitor.setCalls.filter((c) => c.name === "cs_session")).toHaveLength(0);
  });

  test("9. sign-out ends the session; twice is fine", async () => {
    const browser = await signIn();
    expect((await me(browser)).user).not.toBeNull();
    // This browser's own row, by the hash of its cookie (other suites share the database).
    const sessionId = sessionIdOf(sessionCookie(browser))!;
    const [{ user_id: userId }] = await db()<{ user_id: string }[]>`
      select user_id from app.sessions where id = ${sessionId}`;
    expect((await post(browser, "authLogout", {})).status).toBe(200);
    expect((await me(browser)).user).toBeNull();
    const [{ count }] = await db()<{ count: number }[]>`
      select count(*)::int as count from app.sessions where user_id = ${userId}`;
    expect(count).toBe(0);
    expect((await post(browser, "authLogout", {})).status).toBe(200);
  });

  test("10. no Origin, or another one: 403 and nothing written", async () => {
    const email = newEmail();
    const browser = newBrowser();
    for (const headers of [{}, { origin: "https://evil.test" }] as Record<string, string>[]) {
      for (const [name, body] of [
        ["authEmail", { email }],
        ["authConfirm", { email, code: "123456" }],
        ["authLogout", {}],
      ] as const) {
        const res = await post(browser, name, body, headers);
        expect(res.status).toBe(403);
        expect((await res.json()).code).toBe("bad_origin");
      }
    }
    expect(outboxFor(email)).toHaveLength(0);
    expect(browser.visitor.setCalls).toHaveLength(0);
  });

  test("11. the fourth email to one address in 15 minutes is refused", async () => {
    const email = newEmail();
    for (let i = 0; i < 3; i++) expect((await post(null, "authEmail", { email })).status).toBe(200);
    const res = await post(null, "authEmail", { email });
    expect(res.status).toBe(429);
    expect(outboxFor(email)).toHaveLength(3);
  });

  test("12. the provider down or misconfigured: 503 service_unavailable", async () => {
    for (const kind of ["down", "notFound"] as const) {
      fake.failNext(kind);
      const res = await post(null, "authEmail", { email: newEmail() });
      expect(res.status, kind).toBe(503);
      expect((await res.json()).code).toBe("service_unavailable");
    }
  });

  test("13. the database holds hashes, never the cookie or an address in a limit key", async () => {
    const email = newEmail();
    const browser = await signIn(email);
    const token = sessionCookie(browser)!;
    const raw = await db()`select 1 from app.sessions where id = ${token}`;
    expect(raw).toHaveLength(0);
    const hashed = await db()`select 1 from app.sessions where id = ${sessionIdOf(token)}`;
    expect(hashed).toHaveLength(1);
    // This sign-in's own counters exist under hashed keys ...
    for (const key of [limitKey("email", email), limitKey("code", email), limitKey("ip", browser.ip)]) {
      expect(key).toMatch(/^(email|ip|code|confirm):[0-9a-f]{40}$/);
      expect(await db()`select 1 from app.rate_limits where key = ${key}`).toHaveLength(1);
    }
    // ... and no key anywhere (the repo contract adds its own "test:" keys) holds an address.
    const keys = await db()<{ key: string }[]>`select key from app.rate_limits`;
    for (const { key } of keys) expect(key).not.toContain("@");
  });

  test("14. signing in keeps this browser's demo sandbox; another browser has its own", async () => {
    const browser = newBrowser();
    const created = await as(browser, () =>
      routes.intakes.POST(jsonRequest("POST", "/api/v1/intakes", validIntakeBody()))
    );
    expect(created.status).toBe(201);
    const { id } = ((await created.json()) as { intake: { id: string } }).intake;
    expect(browser.visitor.jar.get("cs_demo_sid")).toBeTruthy();

    const email = newEmail();
    await signIn(email, browser);
    expect(browser.visitor.jar.get("cs_demo_sid")).toBeTruthy();
    const ids = async (b: Browser) => {
      const res = await as(b, () => routes.intakes.GET());
      expect(res.status).toBe(200);
      return ((await res.json()) as { intakes: { id: string }[] }).intakes.map((i) => i.id).sort();
    };
    expect(await ids(browser)).toEqual(["cs-101", "cs-102", "cs-103", id].sort());
    expect((await me(browser)).user).toEqual({ email });
    expect(await ids(newBrowser())).toEqual(["cs-101", "cs-102", "cs-103"]);
  });
});
