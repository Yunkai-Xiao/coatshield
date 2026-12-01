import { cookies, headers } from "next/headers";
import { DEMO_TTL_MS, newDemoSid, parseDemoSid } from "./demo-sid";

export const DEMO_COOKIE = "cs_demo_sid";

/** The visitor's sandbox id, or null if they have none (or it expired). Never sets a cookie. */
export async function readDemoSession(): Promise<string | null> {
  const value = (await cookies()).get(DEMO_COOKIE)?.value;
  return parseDemoSid(value, Date.now())?.sid ?? null;
}

/**
 * Returns the visitor's sandbox id, creating one (and setting the cookie) if needed.
 * Call only from route handlers that write, so read-only visitors and crawlers get no cookie.
 */
export async function ensureDemoSession(): Promise<string> {
  const now = Date.now();
  const store = await cookies();
  const existing = parseDemoSid(store.get(DEMO_COOKIE)?.value, now);
  if (existing) return existing.sid;

  const sid = newDemoSid(now);
  const secure =
    Boolean(process.env.VERCEL) || (await headers()).get("x-forwarded-proto") === "https";
  store.set(DEMO_COOKIE, sid, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: Math.floor(DEMO_TTL_MS / 1000),
    secure,
  });
  return sid;
}
