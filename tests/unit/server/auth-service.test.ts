import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import type { AuthCookies } from "@/server/auth/session";
import { sessionIdOf, testUserId } from "@/server/auth/token";
import { IdentityError, type EmailProof, type IdentityErrorKind, type IdentityProvider } from "@/server/auth/types";
import { HttpError } from "@/server/errors";
import { setLogSink, type LogEntry } from "@/server/log";
import { createMemoryAccounts } from "@/server/repos/memory";
import type { AccountRepo } from "@/server/repos/types";
import { createAuthService, parseTestLogin, type TestLogin } from "@/server/services/auth";

const DAY = 24 * 60 * 60 * 1000;

/** A hand-written identity provider: every sent email gets a code, usable once. */
function fakeIdentity() {
  const sent: { email: string; code: string }[] = [];
  const used = new Set<(typeof sent)[number]>();
  const ids = new Map<string, string>();
  let failSend: IdentityErrorKind | null = null;
  let failVerify: IdentityErrorKind | null = null;
  const provider: IdentityProvider = {
    async sendSignInEmail(email) {
      if (failSend) throw new IdentityError(failSend);
      sent.push({ email, code: String(sent.length).padStart(6, "0") });
    },
    async verifyEmail(proof: EmailProof) {
      if (failVerify) throw new IdentityError(failVerify);
      const match = sent.find((s) => s.email === proof.email && s.code === proof.code);
      if (!match || used.has(match)) throw new IdentityError("invalid_token");
      used.add(match);
      if (!ids.has(match.email)) ids.set(match.email, randomUUID());
      return { subject: ids.get(match.email)!, email: match.email };
    },
  };
  return {
    provider,
    sent,
    failSend: (k: IdentityErrorKind | null) => (failSend = k),
    failVerify: (k: IdentityErrorKind | null) => (failVerify = k),
  };
}

/** One browser's sign-in cookies, over a Map. */
function fakeCookies(ip = "203.0.113.7") {
  const jar = new Map<string, { value: string; expires?: Date }>();
  const cookies: AuthCookies = {
    token: async () => jar.get("cs_session")?.value || null,
    set: async (token, expires) => void jar.set("cs_session", { value: token, expires }),
    clear: async () => void jar.delete("cs_session"),
    takeNext: async () => {
      const value = jar.get("cs_login_next")?.value ?? null;
      jar.delete("cs_login_next");
      return value;
    },
    setNext: async (path) => void jar.set("cs_login_next", { value: path }),
    clearNext: async () => void jar.delete("cs_login_next"),
    clientIp: async () => ip,
  };
  return { cookies, jar };
}

let clock: Date;
let accounts: AccountRepo;
let idp: ReturnType<typeof fakeIdentity>;
let logs: LogEntry[];

/** What the n-th email's link (or its typed code) proves. */
const mail = (n: number) => ({ email: idp.sent[n].email, code: idp.sent[n].code });
const WRONG = { email: "z@example.test", code: "999999" };

function service(
  overrides: { accounts?: AccountRepo | null; identity?: IdentityProvider | null; testLogin?: TestLogin | null } = {},
) {
  return createAuthService({
    accounts: overrides.accounts === undefined ? accounts : overrides.accounts,
    identity: overrides.identity === undefined ? idp.provider : overrides.identity,
    testLogin: overrides.testLogin === undefined ? null : overrides.testLogin,
    now: () => clock,
  });
}

async function codeOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (err) {
    if (err instanceof HttpError) return `${err.status} ${err.code}`;
    throw err;
  }
  return "ok";
}

beforeEach(() => {
  clock = new Date("2031-05-01T09:00:00.000Z");
  accounts = createMemoryAccounts();
  idp = fakeIdentity();
  logs = [];
  setLogSink((entry) => void logs.push(entry));
});

afterEach(() => {
  setLogSink(null);
  // No log line ever carries an email address.
  expect(JSON.stringify(logs)).not.toContain("@");
});

describe("auth service", () => {
  test("status reflects configuration", () => {
    expect(service().status()).toEqual({ enabled: true, methods: ["email"] });
    expect(service({ accounts: null }).status()).toEqual({ enabled: false, methods: [] });
    expect(service({ identity: null }).status()).toEqual({ enabled: false, methods: [] });
  });

  test("sign in (link or code): a session cookie whose stored id is not the token", async () => {
    const auth = service();
    const { cookies, jar } = fakeCookies();
    await auth.requestEmail(cookies, { email: "a@example.test" });
    expect(idp.sent).toHaveLength(1);
    const { next } = await auth.confirm(cookies, mail(0));
    expect(next).toBe("/dashboard");
    const token = jar.get("cs_session")!;
    expect(token.value).toMatch(/^v1\./);
    expect(token.expires!.getTime() - clock.getTime()).toBe(30 * DAY);
    const user = await auth.currentUser(cookies);
    expect(user?.email).toBe("a@example.test");
    expect(await accounts.findSessionUser(token.value, clock)).toBeNull();
    expect(await accounts.findSessionUser(sessionIdOf(token.value)!, clock)).toEqual(user);
  });

  test("sign in by code", async () => {
    const auth = service();
    const { cookies } = fakeCookies();
    await auth.requestEmail(cookies, { email: "b@example.test" });
    await auth.confirm(cookies, { email: "b@example.test", code: idp.sent[0].code });
    expect((await auth.currentUser(cookies))?.email).toBe("b@example.test");
  });

  test("signing in again in the same browser deletes the previous session", async () => {
    const auth = service();
    const { cookies, jar } = fakeCookies();
    await auth.requestEmail(cookies, { email: "a@example.test" });
    await auth.confirm(cookies, mail(0));
    const first = jar.get("cs_session")!.value;
    await auth.requestEmail(cookies, { email: "a@example.test" });
    await auth.confirm(cookies, mail(1));
    expect(jar.get("cs_session")!.value).not.toBe(first);
    expect(await accounts.findSessionUser(sessionIdOf(first)!, clock)).toBeNull();
  });

  test("next survives only when it is a /dashboard path", async () => {
    const auth = service();
    const a = fakeCookies();
    await auth.requestEmail(a.cookies, { email: "a@example.test", next: "/dashboard?selected=cs-1" });
    expect(await auth.confirm(a.cookies, mail(0))).toEqual({
      next: "/dashboard?selected=cs-1",
    });
    const b = fakeCookies("203.0.113.8");
    await auth.requestEmail(b.cookies, { email: "b@example.test", next: "https://evil.test/dashboard" });
    expect(b.jar.has("cs_login_next")).toBe(false);
    expect(await auth.confirm(b.cookies, mail(1))).toEqual({ next: "/dashboard" });
  });

  test("a later request without next clears an earlier request's destination", async () => {
    const auth = service();
    const { cookies, jar } = fakeCookies();
    await auth.requestEmail(cookies, { email: "a@example.test", next: "/dashboard/settings" });
    expect(jar.get("cs_login_next")?.value).toBe("/dashboard/settings");
    await auth.requestEmail(cookies, { email: "a@example.test" });
    expect(jar.has("cs_login_next")).toBe(false);
    expect(await auth.confirm(cookies, mail(1))).toEqual({ next: "/dashboard" });
  });

  test("the fourth email to one address in 15 minutes is refused without calling the provider", async () => {
    const auth = service();
    for (let i = 0; i < 3; i++) {
      await auth.requestEmail(fakeCookies(`198.51.100.${i}`).cookies, { email: "a@example.test" });
    }
    expect(await codeOf(auth.requestEmail(fakeCookies("198.51.100.9").cookies, { email: "a@example.test" }))).toBe(
      "429 rate_limited"
    );
    expect(idp.sent).toHaveLength(3);
    clock = new Date(clock.getTime() + 15 * 60_000);
    await auth.requestEmail(fakeCookies().cookies, { email: "a@example.test" });
    expect(idp.sent).toHaveLength(4);
  });

  test("one IP may request ten emails per window", async () => {
    const auth = service();
    const { cookies } = fakeCookies();
    for (let i = 0; i < 10; i++) await auth.requestEmail(cookies, { email: `u${i}@example.test` });
    expect(await codeOf(auth.requestEmail(cookies, { email: "u10@example.test" }))).toBe("429 rate_limited");
  });

  test("the sixth code attempt for an address is refused, even with the right code", async () => {
    const auth = service();
    const { cookies } = fakeCookies();
    await auth.requestEmail(cookies, { email: "a@example.test" });
    for (let i = 0; i < 5; i++) {
      expect(await codeOf(auth.confirm(cookies, { email: "a@example.test", code: "999999" }))).toBe(
        "401 invalid_token"
      );
    }
    expect(await codeOf(auth.confirm(cookies, { email: "a@example.test", code: idp.sent[0].code }))).toBe(
      "429 rate_limited"
    );
  });

  test("provider errors map to HTTP errors; a refused address still looks sent", async () => {
    const auth = service();
    const { cookies } = fakeCookies();
    idp.failSend("rejected");
    expect(await codeOf(auth.requestEmail(cookies, { email: "a@example.test" }))).toBe("ok");
    expect(logs.map((l) => l.event)).toContain("auth.email_rejected");
    idp.failSend("rate_limited");
    expect(await codeOf(auth.requestEmail(cookies, { email: "b@example.test" }))).toBe("429 rate_limited");
    idp.failSend("unavailable");
    expect(await codeOf(auth.requestEmail(cookies, { email: "c@example.test" }))).toBe("503 service_unavailable");
    idp.failVerify("unavailable");
    expect(await codeOf(auth.confirm(cookies, WRONG))).toBe("503 service_unavailable");
    idp.failVerify("rate_limited");
    expect(await codeOf(auth.confirm(cookies, WRONG))).toBe("429 rate_limited");
    idp.failVerify(null);
    expect(await codeOf(auth.confirm(cookies, WRONG))).toBe("401 invalid_token");
  });

  test("an expired session is null; the read leaves the cookie for sign-in or sign-out to replace", async () => {
    const auth = service();
    const { cookies, jar } = fakeCookies();
    await auth.requestEmail(cookies, { email: "a@example.test" });
    await auth.confirm(cookies, mail(0));
    clock = new Date(clock.getTime() + 30 * DAY);
    expect(await auth.currentUser(cookies)).toBeNull();
    expect(jar.has("cs_session")).toBe(true);
  });

  test("a malformed or unknown cookie is null and not touched by the read", async () => {
    const auth = service();
    for (const value of ["garbage", "v1." + "a".repeat(43)]) {
      const { cookies, jar } = fakeCookies();
      jar.set("cs_session", { value });
      expect(await auth.currentUser(cookies)).toBeNull();
      expect(jar.get("cs_session")?.value).toBe(value);
    }
    await expect(auth.requireUser(fakeCookies().cookies)).rejects.toMatchObject({ status: 401 });
  });

  test("sign-out deletes the session and clears the cookie, twice without error", async () => {
    const auth = service();
    const { cookies, jar } = fakeCookies();
    await auth.requestEmail(cookies, { email: "a@example.test" });
    await auth.confirm(cookies, mail(0));
    const sessionId = sessionIdOf(jar.get("cs_session")!.value)!;
    await auth.signOut(cookies);
    expect(jar.has("cs_session")).toBe(false);
    expect(await accounts.findSessionUser(sessionId, clock)).toBeNull();
    await auth.signOut(cookies);
  });

  test("sign-out still deletes the row when only the identity provider is missing", async () => {
    const { cookies, jar } = fakeCookies();
    await service().requestEmail(cookies, { email: "a@example.test" });
    await service().confirm(cookies, mail(0));
    const sessionId = sessionIdOf(jar.get("cs_session")!.value)!;
    const off = service({ identity: null });
    expect(off.status().enabled).toBe(false);
    await off.signOut(cookies);
    expect(jar.has("cs_session")).toBe(false);
    expect(await accounts.findSessionUser(sessionId, clock)).toBeNull();
  });

  test("with sign-in off, mutations answer auth_unavailable and nobody is signed in", async () => {
    const auth = service({ accounts: null });
    const { cookies, jar } = fakeCookies();
    expect(await codeOf(auth.requestEmail(cookies, { email: "a@example.test" }))).toBe("503 auth_unavailable");
    expect(await codeOf(auth.confirm(cookies, WRONG))).toBe("503 auth_unavailable");
    jar.set("cs_session", { value: "v1." + "a".repeat(43) });
    expect(await auth.currentUser(cookies)).toBeNull();
    await auth.signOut(cookies);
    expect(jar.has("cs_session")).toBe(false);
    expect(idp.sent).toHaveLength(0);
  });
});

describe("test login", () => {
  // Values are made up per test: the repository never holds a real address or password.
  let pair: TestLogin;
  const tl = (overrides: { identity?: IdentityProvider | null; testLogin?: TestLogin | null } = {}) =>
    service({ identity: null, testLogin: pair, ...overrides });

  beforeEach(() => {
    pair = { email: `tl-${randomUUID().slice(0, 8)}@example.test`, password: randomUUID() };
  });

  afterEach(() => {
    expect(JSON.stringify(logs)).not.toContain(pair.password);
  });

  test("status lists the methods that are on", () => {
    expect(service().status()).toEqual({ enabled: true, methods: ["email"] });
    expect(tl().status()).toEqual({ enabled: true, methods: ["password"] });
    expect(tl({ identity: idp.provider }).status()).toEqual({ enabled: true, methods: ["email", "password"] });
    expect(service({ accounts: null, testLogin: pair }).status()).toEqual({ enabled: false, methods: [] });
  });

  test("the right pair signs in without the identity provider", async () => {
    const auth = tl();
    const { cookies, jar } = fakeCookies();
    expect(await auth.passwordSignIn(cookies, pair)).toEqual({ next: "/dashboard" });
    const token = jar.get("cs_session")!;
    expect(token.expires!.getTime() - clock.getTime()).toBe(30 * DAY);
    expect(await auth.currentUser(cookies)).toEqual({ id: testUserId(pair.email), email: pair.email });
    expect(await accounts.findSessionUser(token.value, clock)).toBeNull();
    expect(idp.sent).toHaveLength(0);
    expect(logs.at(-1)).toMatchObject({ event: "auth.sign_in", code: "test_login" });
  });

  test("a wrong password and a wrong address get the same 401, and no session", async () => {
    const auth = tl();
    const { cookies, jar } = fakeCookies();
    const messages: string[] = [];
    for (const input of [
      { email: pair.email, password: pair.password + "x" },
      { email: "other@example.test", password: pair.password },
      { email: "other@example.test", password: "wrong" },
    ]) {
      const err = await auth.passwordSignIn(cookies, input).catch((e: unknown) => e);
      expect(err).toBeInstanceOf(HttpError);
      expect([(err as HttpError).status, (err as HttpError).code]).toEqual([401, "invalid_credentials"]);
      messages.push((err as HttpError).message);
    }
    expect(new Set(messages).size).toBe(1);
    expect(jar.has("cs_session")).toBe(false);
    expect(logs.filter((l) => l.event === "auth.test_login_failed")).toHaveLength(3);
  });

  test("parseTestLogin: 8 to 128 characters, both values, a real address", async () => {
    const email = pair.email;
    expect(parseTestLogin(undefined, undefined)).toBeNull();
    expect(parseTestLogin(email, undefined)).toBe("invalid");
    expect(parseTestLogin(undefined, "x".repeat(8))).toBe("invalid");
    expect(parseTestLogin(email, "x".repeat(7))).toBe("invalid");
    expect(parseTestLogin(email, "x".repeat(129))).toBe("invalid");
    expect(parseTestLogin("not-an-email", "x".repeat(8))).toBe("invalid");
    expect(parseTestLogin(email, "x".repeat(8) + "\n")).toBe("invalid");
    // Characters are code points: 4 cats are 4 (too short), 128 cats are 128 (allowed).
    expect(parseTestLogin(email, "\u{1F408}".repeat(4))).toBe("invalid");
    expect(parseTestLogin(email, "\u{1F408}".repeat(128))).toEqual({ email, password: "\u{1F408}".repeat(128) });
    expect(parseTestLogin(email, "\u{1F408}".repeat(129))).toBe("invalid");
    expect(parseTestLogin(email, "x".repeat(4) + "\r" + "x".repeat(4))).toBe("invalid");
    expect(parseTestLogin(email.toUpperCase(), " ".repeat(8))).toEqual({ email, password: " ".repeat(8) });
    const eight = parseTestLogin(email, "x".repeat(8));
    expect(eight).toEqual({ email, password: "x".repeat(8) });
    pair = eight as TestLogin;
    const { cookies } = fakeCookies();
    await tl().passwordSignIn(cookies, pair);
    expect((await tl().currentUser(cookies))?.email).toBe(email);
  });

  test("five attempts per submitted address per window, successes included", async () => {
    const auth = tl();
    for (let i = 0; i < 5; i++) await auth.passwordSignIn(fakeCookies(`198.51.100.${i}`).cookies, pair);
    expect(await codeOf(auth.passwordSignIn(fakeCookies("198.51.100.9").cookies, pair))).toBe("429 rate_limited");

    const other = { email: "other@example.test", password: "wrong" };
    for (let i = 0; i < 5; i++) {
      expect(await codeOf(auth.passwordSignIn(fakeCookies(`192.0.2.${i}`).cookies, other))).toBe("401 invalid_credentials");
    }
    expect(await codeOf(auth.passwordSignIn(fakeCookies("192.0.2.9").cookies, other))).toBe("429 rate_limited");

    clock = new Date(clock.getTime() + 16 * 60_000);
    expect(await codeOf(auth.passwordSignIn(fakeCookies("198.51.100.9").cookies, pair))).toBe("ok");
  });

  test("twenty attempts per client IP per window", async () => {
    const auth = tl();
    const { cookies } = fakeCookies("203.0.113.50");
    for (let i = 0; i < 20; i++) {
      expect(await codeOf(auth.passwordSignIn(cookies, { email: `n${i}@example.test`, password: "wrong" }))).toBe(
        "401 invalid_credentials",
      );
    }
    expect(await codeOf(auth.passwordSignIn(cookies, pair))).toBe("429 rate_limited");
  });

  test("next: a safe path is kept, anything else is /dashboard, and an old email destination is dropped", async () => {
    const auth = tl();
    const a = fakeCookies("198.51.100.1");
    expect(await auth.passwordSignIn(a.cookies, { ...pair, next: "/dashboard?selected=cs-1" })).toEqual({
      next: "/dashboard?selected=cs-1",
    });
    const b = fakeCookies("198.51.100.2");
    expect(await auth.passwordSignIn(b.cookies, { ...pair, next: "https://evil.test" })).toEqual({ next: "/dashboard" });
    const c = fakeCookies("198.51.100.3");
    c.jar.set("cs_login_next", { value: "/dashboard?selected=old" });
    await auth.passwordSignIn(c.cookies, pair);
    expect(c.jar.has("cs_login_next")).toBe(false);
  });

  test("signing in twice in one browser replaces the session; one user id throughout", async () => {
    const auth = tl();
    const { cookies, jar } = fakeCookies();
    await auth.passwordSignIn(cookies, pair);
    const first = jar.get("cs_session")!.value;
    await auth.passwordSignIn(cookies, pair);
    expect(await accounts.findSessionUser(sessionIdOf(first)!, clock)).toBeNull();
    const other = fakeCookies("198.51.100.77");
    await auth.passwordSignIn(other.cookies, pair);
    expect((await auth.currentUser(cookies))?.id).toBe(testUserId(pair.email));
    expect((await auth.currentUser(other.cookies))?.id).toBe(testUserId(pair.email));
  });

  test("each method answers auth_unavailable when it is off", async () => {
    const { cookies } = fakeCookies();
    expect(await codeOf(service({ testLogin: null }).passwordSignIn(cookies, pair))).toBe("503 auth_unavailable");
    expect(await codeOf(service({ accounts: null, testLogin: pair }).passwordSignIn(cookies, pair))).toBe(
      "503 auth_unavailable",
    );
    expect(await codeOf(tl().requestEmail(cookies, { email: "a@example.test" }))).toBe("503 auth_unavailable");
    expect(await codeOf(tl().confirm(cookies, WRONG))).toBe("503 auth_unavailable");
  });

  test("turning the test login off, or moving it to another address, ends its sessions at once", async () => {
    const { cookies, jar } = fakeCookies();
    await tl().passwordSignIn(cookies, pair);

    // An email-code user in the same database is never affected.
    const emailUser = fakeCookies("198.51.100.5");
    await service().requestEmail(emailUser.cookies, { email: "a@example.test" });
    await service().confirm(emailUser.cookies, mail(0));

    const moved = { email: "moved@example.test", password: pair.password };
    for (const auth of [
      service({ testLogin: null }),
      tl({ testLogin: moved }),
      service({ identity: null, testLogin: null }),
    ]) {
      expect(await auth.currentUser(cookies)).toBeNull();
    }
    for (const auth of [service({ testLogin: null }), tl({ identity: idp.provider, testLogin: moved })]) {
      expect((await auth.currentUser(emailUser.cookies))?.email).toBe("a@example.test");
    }
    // The read deleted nothing: with the original setting the session is back.
    expect(jar.has("cs_session")).toBe(true);
    expect((await tl().currentUser(cookies))?.email).toBe(pair.email);
  });

  test("sign-out deletes a test-login session", async () => {
    const auth = tl();
    const { cookies, jar } = fakeCookies();
    await auth.passwordSignIn(cookies, pair);
    const sessionId = sessionIdOf(jar.get("cs_session")!.value)!;
    await auth.signOut(cookies);
    expect(jar.has("cs_session")).toBe(false);
    expect(await accounts.findSessionUser(sessionId, clock)).toBeNull();
  });
});
