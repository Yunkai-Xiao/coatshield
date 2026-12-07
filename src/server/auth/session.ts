import "server-only";
import { cookies, headers } from "next/headers";
import { serverEnv } from "@/server/config/env";
import { LOGIN_NEXT_COOKIE, SESSION_COOKIE } from "@/shared/auth/constants";

// The request's sign-in cookies, as the auth service sees them (like visitorSession() for the
// demo). One of the three files allowed to import Next (lint block 8).

export interface AuthCookies {
  /** The cs_session value, or null. Not validated here. */
  token(): Promise<string | null>;
  set(token: string, expiresAt: Date): Promise<void>;
  clear(): Promise<void>;
  /** Reads and clears cs_login_next. */
  takeNext(): Promise<string | null>;
  setNext(path: string): Promise<void>;
  /** Clears cs_login_next if present. */
  clearNext(): Promise<void>;
  /**
   * The client's address for rate limits: `CF-Connecting-IP` on Cloudflare (there the first
   * x-forwarded-for entry is client-supplied), else the first x-forwarded-for entry, else "unknown".
   */
  clientIp(): Promise<string>;
}

const NEXT_MAX_AGE_S = 60 * 60;

async function baseOptions() {
  const secure =
    serverEnv.isVercel() ||
    serverEnv.isCloudflare() ||
    (await headers()).get("x-forwarded-proto") === "https";
  return { httpOnly: true, sameSite: "lax" as const, path: "/", secure };
}

export function authCookies(): AuthCookies {
  return {
    async token() {
      return (await cookies()).get(SESSION_COOKIE)?.value || null;
    },
    async set(token, expiresAt) {
      (await cookies()).set(SESSION_COOKIE, token, { ...(await baseOptions()), expires: expiresAt });
    },
    async clear() {
      const store = await cookies();
      if (store.get(SESSION_COOKIE) === undefined) return;
      store.set(SESSION_COOKIE, "", { ...(await baseOptions()), maxAge: 0 });
    },
    async takeNext() {
      const store = await cookies();
      const value = store.get(LOGIN_NEXT_COOKIE)?.value || null;
      if (value !== null) store.set(LOGIN_NEXT_COOKIE, "", { ...(await baseOptions()), maxAge: 0 });
      return value;
    },
    async setNext(path) {
      (await cookies()).set(LOGIN_NEXT_COOKIE, path, {
        ...(await baseOptions()),
        maxAge: NEXT_MAX_AGE_S,
      });
    },
    async clearNext() {
      const store = await cookies();
      if (store.get(LOGIN_NEXT_COOKIE) === undefined) return;
      store.set(LOGIN_NEXT_COOKIE, "", { ...(await baseOptions()), maxAge: 0 });
    },
    async clientIp() {
      const h = await headers();
      const raw = serverEnv.isCloudflare()
        ? h.get("cf-connecting-ip")
        : h.get("x-forwarded-for")?.split(",")[0];
      const ip = raw?.trim();
      return ip ? ip.slice(0, 100) : "unknown";
    },
  };
}
