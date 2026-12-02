// Session tokens and rate-limit keys. Pure (node:crypto only).
//
// The cookie holds `v1.` + 32 random bytes in base64url (256 bits). The database stores only the
// token's SHA-256, so a database leak gives no usable cookie. Rate-limit keys hash the email or
// IP address, so neither is stored.
import { createHash, randomBytes } from "node:crypto";

const TOKEN = /^v1\.[A-Za-z0-9_-]{43}$/;

const sha256hex = (value: string) => createHash("sha256").update(value, "utf8").digest("hex");

export function newSessionToken(): string {
  return `v1.${randomBytes(32).toString("base64url")}`;
}

/** The session id stored for a cookie token (hex SHA-256), or null for anything malformed. */
export function sessionIdOf(token: string | null | undefined): string | null {
  if (typeof token !== "string" || !TOKEN.test(token)) return null;
  return sha256hex(token);
}

export type LimitKind = "email" | "ip" | "code" | "confirm";

/** `<kind>:<40 hex characters>`: stable for a value, and never the value itself. */
export function limitKey(kind: LimitKind, value: string): string {
  return `${kind}:${sha256hex(value).slice(0, 40)}`;
}
