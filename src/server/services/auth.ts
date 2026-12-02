// Sign-in, sessions and sign-out. The identity provider only proves who someone is; the session
// is ours: a random cookie token whose SHA-256 is a row in app.sessions (see
// docs/plans/2026-12-02-phase-4a-auth.md, Approach 2).
//
// Two ways in, each with its own switch (src/server/container.ts), both needing an AccountRepo
// (Postgres):
//   - "email": an emailed link or code, verified by the IdentityProvider (Supabase).
//   - "password": one temporary test account set by environment variables
//     (docs/plans/2026-12-02-test-login.md). Turning it off also ends that account's sessions.
// The AccountRepo alone still lets sign-out delete a session row. Nothing here logs an email, a
// password, a token or an id.
import type { AuthCookies } from "@/server/auth/session";
import { limitKey, newSessionToken, secretsEqual, sessionIdOf, testUserId } from "@/server/auth/token";
import { IdentityError, type EmailProof, type IdentityProvider } from "@/server/auth/types";
import {
  authUnavailable,
  invalidCredentials,
  invalidToken,
  rateLimited,
  serviceUnavailable,
  unauthorized,
} from "@/server/errors";
import { logEvent } from "@/server/log";
import type { AccountRepo, UserRecord } from "@/server/repos/types";
import { AFTER_LOGIN_PATH, SESSION_TTL_MS } from "@/shared/auth/constants";
import { safeNextPath } from "@/shared/auth/next-path";
import type { AuthMethod } from "@/shared/api/dto";
import { EmailSchema } from "@/shared/schemas";

const WINDOW_MS = 15 * 60_000;
/** Sign-in emails per address, and per client IP, per window. */
export const EMAIL_PER_ADDRESS = 3;
export const EMAIL_PER_IP = 10;
/** Confirm attempts per client IP, and code attempts per address (link or typed), per window. */
export const CONFIRM_PER_IP = 20;
export const CODE_PER_ADDRESS = 5;
/** Test-login attempts per submitted address, and per client IP, per window (successes count). */
export const PASSWORD_PER_ADDRESS = 5;
export const PASSWORD_PER_IP = 20;
/** A user keeps at most this many sessions (devices); older ones are deleted on sign-in. */
export const MAX_SESSIONS = 10;
/** last_seen_at is written at most this often per session. */
export const TOUCH_INTERVAL_MS = 60 * 60_000;

/** The temporary test account's address (lower-cased) and password (as set). */
export interface TestLogin {
  email: string;
  password: string;
}

/**
 * The configured test account: null when neither value is set, "invalid" when only one is set, the
 * address is not an email, or the password is not 8 to 128 characters or holds a line break (a
 * password field cannot submit one). The password is not trimmed.
 */
export function parseTestLogin(
  email: string | undefined,
  password: string | undefined,
): TestLogin | null | "invalid" {
  if (email === undefined && password === undefined) return null;
  if (email === undefined || password === undefined) return "invalid";
  const parsed = EmailSchema.safeParse(email);
  if (!parsed.success) return "invalid";
  const characters = [...password].length; // code points: an emoji is one character
  if (characters < 8 || characters > 128 || /[\r\n]/.test(password)) return "invalid";
  return { email: parsed.data, password };
}

export interface AuthServiceDeps {
  accounts: AccountRepo | null;
  identity: IdentityProvider | null;
  testLogin: TestLogin | null;
  now: () => Date;
}

export interface AuthStatus {
  enabled: boolean;
  methods: AuthMethod[];
}

export function createAuthService({ accounts, identity, testLogin, now }: AuthServiceDeps) {
  const emailOn = accounts !== null && identity !== null;
  const passwordOn = accounts !== null && testLogin !== null;
  const methods: AuthMethod[] = [];
  if (emailOn) methods.push("email");
  if (passwordOn) methods.push("password");
  const enabled = methods.length > 0;

  function requireEmail(): { accounts: AccountRepo; identity: IdentityProvider } {
    if (accounts === null || identity === null) throw authUnavailable();
    return { accounts, identity };
  }

  /** Counts one hit; throws 429 once the count is over `limit`. */
  async function limit(repo: AccountRepo, key: string, max: number): Promise<void> {
    const count = await repo.hit(key, WINDOW_MS, now());
    if (count > max) throw rateLimited();
  }

  /** A new session (new cookie) for `user`, replacing this browser's previous one. */
  async function startSession(repo: AccountRepo, cookies: AuthCookies, user: UserRecord): Promise<void> {
    const token = newSessionToken();
    const at = now();
    const expiresAt = new Date(at.getTime() + SESSION_TTL_MS);
    await repo.signIn({
      user,
      sessionId: sessionIdOf(token)!,
      expiresAt,
      replaceSessionId: sessionIdOf(await cookies.token()),
      maxSessions: MAX_SESSIONS,
      now: at,
    });
    await cookies.set(token, expiresAt);
  }

  /** False for a test-account user while the test login is off or set to another address. */
  function stillAllowed(user: UserRecord): boolean {
    if (user.id !== testUserId(user.email)) return true;
    return passwordOn && testLogin !== null && testLogin.email === user.email;
  }

  return {
    status(): AuthStatus {
      return { enabled, methods: [...methods] };
    },

    /**
     * Sends a sign-in email (link and code). Answers the same for any well-formed address: a
     * provider refusal is logged and swallowed, so the response does not reveal it.
     */
    async requestEmail(cookies: AuthCookies, input: { email: string; next?: string }): Promise<void> {
      const { accounts, identity } = requireEmail();
      await limit(accounts, limitKey("ip", await cookies.clientIp()), EMAIL_PER_IP);
      await limit(accounts, limitKey("email", input.email), EMAIL_PER_ADDRESS);
      try {
        await identity.sendSignInEmail(input.email);
      } catch (err) {
        if (!(err instanceof IdentityError)) throw err;
        if (err.kind === "rate_limited") throw rateLimited();
        if (err.kind === "rejected") {
          logEvent("warn", "auth.email_rejected");
        } else {
          logEvent("error", "auth.provider_unavailable", { code: "send" });
          throw serviceUnavailable();
        }
      }
      // Every request replaces the destination, so an abandoned earlier request cannot steer this one.
      const next = safeNextPath(input.next);
      if (next === AFTER_LOGIN_PATH) await cookies.clearNext();
      else await cookies.setNext(next);
    },

    /** Verifies the code (typed, or from the link), starts a session (new cookie) and says where to go next. */
    async confirm(cookies: AuthCookies, proof: EmailProof): Promise<{ next: string }> {
      const { accounts, identity } = requireEmail();
      await limit(accounts, limitKey("confirm", await cookies.clientIp()), CONFIRM_PER_IP);
      await limit(accounts, limitKey("code", proof.email), CODE_PER_ADDRESS);

      let who;
      try {
        who = await identity.verifyEmail(proof);
      } catch (err) {
        if (!(err instanceof IdentityError)) throw err;
        if (err.kind === "invalid_token") throw invalidToken();
        if (err.kind === "rate_limited") throw rateLimited();
        logEvent("error", "auth.provider_unavailable", { code: "verify" });
        throw serviceUnavailable();
      }

      await startSession(accounts, cookies, { id: who.subject, email: who.email });
      logEvent("info", "auth.sign_in");
      return { next: safeNextPath(await cookies.takeNext()) };
    },

    /**
     * The test account's sign-in. A wrong address and a wrong password get the same 401: both are
     * always compared, in constant time, and the per-address limit counts any submitted address.
     */
    async passwordSignIn(
      cookies: AuthCookies,
      input: { email: string; password: string; next?: string },
    ): Promise<{ next: string }> {
      if (accounts === null || testLogin === null) throw authUnavailable();
      await limit(accounts, limitKey("password-ip", await cookies.clientIp()), PASSWORD_PER_IP);
      await limit(accounts, limitKey("password", input.email), PASSWORD_PER_ADDRESS);

      const emailOk = secretsEqual(input.email, testLogin.email);
      const passwordOk = secretsEqual(input.password, testLogin.password);
      if (!(emailOk && passwordOk)) {
        logEvent("warn", "auth.test_login_failed");
        throw invalidCredentials();
      }

      await startSession(accounts, cookies, { id: testUserId(testLogin.email), email: testLogin.email });
      // A destination left by an earlier email request must not steer this sign-in.
      await cookies.clearNext();
      logEvent("info", "auth.sign_in", { code: "test_login" });
      return { next: safeNextPath(input.next) };
    },

    /**
     * The signed-in user, or null (also when sign-in is off). A cookie that is no longer valid is
     * left alone: a read must not send a deletion that could land after another tab's fresh sign-in
     * and wipe its new cookie (round-2 review). Sign-in replaces it; sign-out clears it.
     */
    async currentUser(cookies: AuthCookies): Promise<UserRecord | null> {
      if (accounts === null || !enabled) return null;
      const sessionId = sessionIdOf(await cookies.token());
      if (sessionId === null) return null;
      const user = await accounts.findSessionUser(sessionId, now());
      if (user === null || !stillAllowed(user)) return null;
      await accounts.touchSession(sessionId, now(), TOUCH_INTERVAL_MS);
      return user;
    },

    /** The signed-in user, or 401 (the member API, 4a-2). */
    async requireUser(cookies: AuthCookies): Promise<UserRecord> {
      const user = await this.currentUser(cookies);
      if (user === null) throw unauthorized();
      return user;
    },

    /** Deletes the session and clears the cookie. Idempotent; works with sign-in off. */
    async signOut(cookies: AuthCookies): Promise<void> {
      const sessionId = sessionIdOf(await cookies.token());
      if (sessionId !== null && accounts !== null) await accounts.deleteSession(sessionId);
      await cookies.clear();
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
