// Sign-in names shared by the server, the pages and src/proxy.ts. No secrets, no server imports.

/** HttpOnly session cookie: `v1.<43 base64url characters>`. The database stores only its SHA-256. */
export const SESSION_COOKIE = "cs_session";
/** HttpOnly cookie holding the validated page to open after sign-in (one hour). */
export const LOGIN_NEXT_COOKIE = "cs_login_next";
export const LOGIN_PATH = "/login";
export const AFTER_LOGIN_PATH = "/dashboard";
/** Absolute session lifetime: 30 days, no idle timeout. */
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
