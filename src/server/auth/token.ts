// Session tokens, rate-limit keys and the test account's helpers. Pure (node:crypto only).
//
// The cookie holds `v1.` + 32 random bytes in base64url (256 bits). The database stores only the
// token's SHA-256, so a database leak gives no usable cookie. Rate-limit keys hash the email or
// IP address, so neither is stored. The stopgap test account (docs/plans/2026-12-02-test-login.md)
// gets a deterministic version-5 id, and its password is compared in constant time.
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

const TOKEN = /^v1\.[A-Za-z0-9_-]{43}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const sha256 = (value: string) => createHash("sha256").update(value, "utf8").digest();
const sha256hex = (value: string) => sha256(value).toString("hex");

export function newSessionToken(): string {
  return `v1.${randomBytes(32).toString("base64url")}`;
}

/** The session id stored for a cookie token (hex SHA-256), or null for anything malformed. */
export function sessionIdOf(token: string | null | undefined): string | null {
  if (typeof token !== "string" || !TOKEN.test(token)) return null;
  return sha256hex(token);
}

export type LimitKind = "email" | "ip" | "code" | "confirm" | "password" | "password-ip";

/** `<kind>:<40 hex characters>`: stable for a value, and never the value itself. */
export function limitKey(kind: LimitKind, value: string): string {
  return `${kind}:${sha256hex(value).slice(0, 40)}`;
}

/** RFC 9562 version-5 UUID (SHA-1 of the namespace's 16 bytes, then the UTF-8 name). */
export function uuidV5(namespace: string, name: string): string {
  if (!UUID.test(namespace)) throw new Error("uuidV5: the namespace is not a UUID");
  const ns = Buffer.from(namespace.replace(/-/g, ""), "hex");
  const b = createHash("sha1").update(ns).update(name, "utf8").digest().subarray(0, 16);
  b[6] = (b[6] & 0x0f) | 0x50;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = b.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Fixed forever: changing it changes the test account's id. */
export const TEST_LOGIN_NAMESPACE = "b242876f-2bf4-4cc4-8598-0690740441ee";

/** The test account's user id for a (lower-cased) address. Version 5, so never a Supabase (v4) id. */
export function testUserId(email: string): string {
  return uuidV5(TEST_LOGIN_NAMESPACE, email);
}

/** Constant-time equality of two strings of any length (their SHA-256 digests are compared). */
export function secretsEqual(a: string, b: string): boolean {
  return timingSafeEqual(sha256(a), sha256(b));
}
