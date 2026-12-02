// Sign-in, sessions and sign-out. The identity provider only proves who someone is; the session
// is ours: a random cookie token whose SHA-256 is a row in app.sessions (see
// docs/plans/2026-12-02-phase-4a-auth.md, Approach 2).
//
// Sign-in is enabled only when both an AccountRepo (Postgres) and an IdentityProvider are
// configured (src/server/container.ts). The AccountRepo alone (Postgres without the Supabase
// settings) still lets sign-out delete a session row. Nothing here logs an email, a token or an id.
import type { AuthCookies } from "@/server/auth/session";
import { newSessionToken, limitKey, sessionIdOf } from "@/server/auth/token";
import { IdentityError, type EmailProof, type IdentityProvider } from "@/server/auth/types";
import {
  authUnavailable,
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

const WINDOW_MS = 15 * 60_000;
/** Sign-in emails per address, and per client IP, per window. */
export const EMAIL_PER_ADDRESS = 3;
export const EMAIL_PER_IP = 10;
/** Confirm attempts per client IP, and code attempts per address (link or typed), per window. */
export const CONFIRM_PER_IP = 20;
export const CODE_PER_ADDRESS = 5;
/** A user keeps at most this many sessions (devices); older ones are deleted on sign-in. */
export const MAX_SESSIONS = 10;
/** last_seen_at is written at most this often per session. */
export const TOUCH_INTERVAL_MS = 60 * 60_000;

export interface AuthServiceDeps {
  accounts: AccountRepo | null;
  identity: IdentityProvider | null;
  now: () => Date;
}

export interface AuthStatus {
  enabled: boolean;
  methods: AuthMethod[];
}

export function createAuthService({ accounts, identity, now }: AuthServiceDeps) {
  const enabled = accounts !== null && identity !== null;

  function requireEnabled(): { accounts: AccountRepo; identity: IdentityProvider } {
    if (accounts === null || identity === null) throw authUnavailable();
    return { accounts, identity };
  }

  /** Counts one hit; throws 429 once the count is over `limit`. */
  async function limit(repo: AccountRepo, key: string, max: number): Promise<void> {
    const count = await repo.hit(key, WINDOW_MS, now());
    if (count > max) throw rateLimited();
  }

  return {
    status(): AuthStatus {
      return { enabled, methods: enabled ? ["email"] : [] };
    },

    /**
     * Sends a sign-in email (link and code). Answers the same for any well-formed address: a
     * provider refusal is logged and swallowed, so the response does not reveal it.
     */
    async requestEmail(cookies: AuthCookies, input: { email: string; next?: string }): Promise<void> {
      const { accounts, identity } = requireEnabled();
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
      const { accounts, identity } = requireEnabled();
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

      const token = newSessionToken();
      const at = now();
      const expiresAt = new Date(at.getTime() + SESSION_TTL_MS);
      await accounts.signIn({
        user: { id: who.subject, email: who.email },
        sessionId: sessionIdOf(token)!,
        expiresAt,
        replaceSessionId: sessionIdOf(await cookies.token()),
        maxSessions: MAX_SESSIONS,
        now: at,
      });
      await cookies.set(token, expiresAt);
      logEvent("info", "auth.sign_in");
      return { next: safeNextPath(await cookies.takeNext()) };
    },

    /**
     * The signed-in user, or null (also when sign-in is off). A cookie that is no longer valid is
     * left alone: a read must not send a deletion that could land after another tab's fresh sign-in
     * and wipe its new cookie (round-2 review). Sign-in replaces it; sign-out clears it.
     */
    async currentUser(cookies: AuthCookies): Promise<UserRecord | null> {
      if (accounts === null || identity === null) return null;
      const sessionId = sessionIdOf(await cookies.token());
      if (sessionId === null) return null;
      const user = await accounts.findSessionUser(sessionId, now());
      if (user === null) return null;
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
