import { AFTER_LOGIN_PATH } from "./constants";

const BASE = "http://x.invalid";
const MAX_LENGTH = 200;
const CONTROL = /[\u0000-\u001f\u007f]/;

/**
 * Where to go after sign-in. Only a same-site path under /dashboard is accepted (path and query,
 * no fragment); anything else, including other site pages, gives AFTER_LOGIN_PATH. This is the
 * open-redirect guard for `?next=`: used by the server and again by the pages before navigating.
 */
export function safeNextPath(raw: unknown): string {
  if (typeof raw !== "string" || raw.length > MAX_LENGTH) return AFTER_LOGIN_PATH;
  if (!raw.startsWith("/") || raw.startsWith("//")) return AFTER_LOGIN_PATH;
  if (raw.includes("\\") || raw.includes("//") || CONTROL.test(raw)) return AFTER_LOGIN_PATH;
  let url: URL;
  try {
    url = new URL(raw, BASE);
  } catch {
    return AFTER_LOGIN_PATH;
  }
  if (url.origin !== BASE) return AFTER_LOGIN_PATH;
  const { pathname } = url;
  if (pathname !== AFTER_LOGIN_PATH && !pathname.startsWith(`${AFTER_LOGIN_PATH}/`)) {
    return AFTER_LOGIN_PATH;
  }
  const result = pathname + url.search;
  // Normalising can lengthen it (percent-encoding); the request schema and the cookie stay small.
  return result.length > MAX_LENGTH ? AFTER_LOGIN_PATH : result;
}
