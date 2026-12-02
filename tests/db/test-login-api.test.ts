// The test login end to end on Postgres (docs/plans/2026-12-02-test-login.md): DATABASE_URL plus
// AUTH_TEST_LOGIN_EMAIL / AUTH_TEST_LOGIN_PASSWORD, with and without the Supabase settings.
// The pairs are made up per run, so reruns inside a rate-limit window still pass. Tests 1 to 10
// share the first pair and run in order; tests 11 to 13 each load their own.
import { randomInt, randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { limitKey, sessionIdOf, testUserId } from "@/server/auth/token";
import { startFakeGoTrue, type FakeGoTrue } from "../helpers/fake-gotrue";
import { jsonRequest, newVisitor, type FakeVisitor } from "../helpers/visitor";
import { TEST_DB_URL } from "./env";
import { describeDb, useTestSql } from "./helpers";

type RouteModules = typeof import("../api/routes");
type Routes = RouteModules & {
  call: (typeof import("../helpers/visitor"))["call"];
  setRequestHeaders: (typeof import("../helpers/fake-next-headers"))["setRequestHeaders"];
};

const ORIGIN = { origin: "http://test.local" };
const newEmail = () => `tl-${randomUUID().slice(0, 12)}@example.test`;
const newIp = () => `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}`;
const newPair = () => ({ email: newEmail(), password: randomUUID() });

interface Browser {
  visitor: FakeVisitor;
  ip: string;
}
const newBrowser = (): Browser => ({ visitor: newVisitor(), ip: newIp() });

const AUTH_VARS = ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "AUTH_TEST_LOGIN_EMAIL", "AUTH_TEST_LOGIN_PASSWORD"];

describeDb("test login on Postgres", () => {
  const db = useTestSql();
  const pair = newPair();
  const second = newPair();
  const limited = newPair();
  let fake: FakeGoTrue;
  let routes: Routes;

  /** Reloads the routes with DATABASE_URL and exactly the given auth variables. */
  async function load(env: Record<string, string>): Promise<void> {
    vi.stubEnv("DATABASE_URL", TEST_DB_URL);
    for (const name of AUTH_VARS) vi.stubEnv(name, env[name] ?? "");
    vi.resetModules();
    const modules = await import("../api/routes");
    const { call } = await import("../helpers/visitor");
    const { setRequestHeaders } = await import("../helpers/fake-next-headers");
    routes = { ...modules, call, setRequestHeaders };
  }

  const testLoginEnv = (p: { email: string; password: string }) => ({
    AUTH_TEST_LOGIN_EMAIL: p.email,
    AUTH_TEST_LOGIN_PASSWORD: p.password,
  });

  beforeAll(async () => {
    fake = await startFakeGoTrue();
    await load(testLoginEnv(pair));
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
    name: "authEmail" | "authConfirm" | "authPassword" | "authLogout",
    body: unknown,
    headers: Record<string, string> = ORIGIN,
  ) => {
    const path = { authEmail: "email", authConfirm: "confirm", authPassword: "password", authLogout: "logout" }[name];
    return as(browser, () => routes[name].POST(jsonRequest("POST", `/api/v1/auth/${path}`, body, headers)));
  };

  async function me(browser: Browser | null) {
    const res = await as(browser, () => routes.me.GET());
    expect(res.status).toBe(200);
    return (await res.json()) as { auth: { enabled: boolean; methods: string[] }; user: { email: string } | null };
  }

  const sessionCookie = (b: Browser) => b.visitor.jar.get("cs_session") || null;
  const usersWith = async (id: string) =>
    (await db()`select count(*)::int as n from app.users where id = ${id}`)[0].n as number;
  const sessionsOf = async (id: string) =>
    (await db()`select count(*)::int as n from app.sessions where user_id = ${id}`)[0].n as number;

  const alice = newBrowser();

  test("1. /me: only the password method is on", async () => {
    expect(await me(null)).toEqual({ auth: { enabled: true, methods: ["password"] }, user: null, salon: null });
  });

  test("2. the email routes answer 503 auth_unavailable", async () => {
    for (const [name, body] of [
      ["authEmail", { email: newEmail() }],
      ["authConfirm", { email: newEmail(), code: "123456" }],
    ] as const) {
      const res = await post(null, name, body);
      expect(res.status).toBe(503);
      expect((await res.json()).code).toBe("auth_unavailable");
    }
  });

  test("3. a wrong password and a wrong address look the same; no session, no user row", async () => {
    const b = newBrowser();
    const wrongPassword = await post(b, "authPassword", { email: pair.email, password: pair.password + "x" });
    const wrongAddress = await post(b, "authPassword", { email: newEmail(), password: pair.password });
    expect([wrongPassword.status, wrongAddress.status]).toEqual([401, 401]);
    const [one, two] = [await wrongPassword.json(), await wrongAddress.json()];
    expect(one).toEqual(two);
    expect(one.code).toBe("invalid_credentials");
    expect(sessionCookie(b)).toBeNull();
    expect(await usersWith(testUserId(pair.email))).toBe(0);
  });

  test("4. the right pair starts a 30-day HttpOnly session", async () => {
    const res = await post(alice, "authPassword", pair);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, next: "/dashboard" });
    const set = alice.visitor.setCalls.filter((c) => c.name === "cs_session").at(-1)!;
    expect(set.options).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/" });
    const days = ((set.options!.expires as Date).getTime() - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(29.9);
    expect(days).toBeLessThan(30.1);
  });

  test("5. /me shows the address and no id; one user row, the session stored hashed", async () => {
    const res = await as(alice, () => routes.me.GET());
    const body = await res.json();
    expect(body.user).toEqual({ email: pair.email });
    expect(JSON.stringify(body)).not.toContain('"id"');
    const id = testUserId(pair.email);
    expect(await usersWith(id)).toBe(1);
    const cookie = sessionCookie(alice)!;
    const rows = await db()`select id from app.sessions where user_id = ${id}`;
    expect(rows.map((r) => r.id)).toContain(sessionIdOf(cookie));
    expect(rows.map((r) => r.id)).not.toContain(cookie);
  });

  test("6. a second browser: still one user, two sessions", async () => {
    expect((await post(newBrowser(), "authPassword", pair)).status).toBe(200);
    const id = testUserId(pair.email);
    expect(await usersWith(id)).toBe(1);
    expect(await sessionsOf(id)).toBe(2);
  });

  test("7. next: a /dashboard path survives, anything else becomes /dashboard", async () => {
    const r1 = await post(newBrowser(), "authPassword", { ...pair, next: "/dashboard?selected=cs-1" });
    expect((await r1.json()).next).toBe("/dashboard?selected=cs-1");
    const r2 = await post(newBrowser(), "authPassword", { ...pair, next: "https://evil.test" });
    expect((await r2.json()).next).toBe("/dashboard");
  });

  test("8. no Origin, or a foreign one → 403 bad_origin, no session added", async () => {
    const id = testUserId(pair.email);
    const before = await sessionsOf(id);
    for (const headers of [{}, { origin: "https://evil.test" }] as Record<string, string>[]) {
      const res = await post(newBrowser(), "authPassword", pair, headers);
      expect(res.status).toBe(403);
      expect((await res.json()).code).toBe("bad_origin");
    }
    expect(await sessionsOf(id)).toBe(before);
  });

  test("9. the rate-limit keys are hashed", async () => {
    const keys = [limitKey("password", pair.email), limitKey("password-ip", alice.ip)];
    const rows = await db()`select key from app.rate_limits where key in ${db()(keys)}`;
    expect(rows.map((r) => r.key).sort()).toEqual([...keys].sort());
    const ours = await db()`select key from app.rate_limits where key like 'password%'`;
    for (const r of ours) expect(r.key).not.toContain("@");
  });

  test("10. sign-out ends the session", async () => {
    const before = sessionIdOf(sessionCookie(alice));
    expect((await post(alice, "authLogout", {})).status).toBe(200);
    expect((await me(alice)).user).toBeNull();
    expect(await db()`select 1 from app.sessions where id = ${before}`).toHaveLength(0);
  });

  test("11. five attempts per address per window, then 429 even with the right password", async () => {
    const stranger = newEmail();
    for (let i = 0; i < 5; i++) {
      expect((await post(newBrowser(), "authPassword", { email: stranger, password: "wrong" })).status).toBe(401);
    }
    const locked = await post(newBrowser(), "authPassword", { email: stranger, password: "wrong" });
    expect(locked.status).toBe(429);
    expect((await locked.json()).code).toBe("rate_limited");

    // The configured address too: five wrong passwords, then the right one is refused.
    await load(testLoginEnv(limited));
    for (let i = 0; i < 5; i++) {
      const res = await post(newBrowser(), "authPassword", { email: limited.email, password: "wrong" });
      expect(res.status).toBe(401);
    }
    const res = await post(newBrowser(), "authPassword", limited);
    expect(res.status).toBe(429);
  });

  const bob = newBrowser();

  test("12. with the Supabase settings too, both methods are listed", async () => {
    await load({ SUPABASE_URL: fake.url, SUPABASE_PUBLISHABLE_KEY: "test-key", ...testLoginEnv(second) });
    expect((await me(null)).auth).toEqual({ enabled: true, methods: ["email", "password"] });
    expect((await post(bob, "authPassword", second)).status).toBe(200);
    expect((await me(bob)).user).toEqual({ email: second.email });
  });

  test("13. removing the test login ends its sessions at once, without deleting them", async () => {
    await load({ SUPABASE_URL: fake.url, SUPABASE_PUBLISHABLE_KEY: "test-key" });
    expect(await me(bob)).toEqual({ auth: { enabled: true, methods: ["email"] }, user: null, salon: null });
    const res = await post(newBrowser(), "authPassword", second);
    expect(res.status).toBe(503);
    expect((await res.json()).code).toBe("auth_unavailable");
    expect(await db()`select 1 from app.sessions where id = ${sessionIdOf(sessionCookie(bob))}`).toHaveLength(1);
  });

  test("14. a password under 8 characters keeps the method off", async () => {
    await load({ AUTH_TEST_LOGIN_EMAIL: newEmail(), AUTH_TEST_LOGIN_PASSWORD: "x".repeat(7) });
    expect((await me(null)).auth).toEqual({ enabled: false, methods: [] });
  });
});
