// Pure helpers for the demo sandbox id. No Next.js imports, so they can be unit-tested.

/** A sandbox lives for a fixed 24 hours from its first write, on every instance. */
export const DEMO_TTL_MS = 24 * 60 * 60 * 1000;

/** Tolerated clock skew between instances for an id issued "in the future". */
const MAX_FUTURE_SKEW_MS = 60_000;

const SID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[0-9a-z]{8,9}$/;

export interface DemoSid {
  sid: string;
  issuedAt: number;
  expiresAt: number;
}

/** `<uuid>.<issuedAt in base 36>` */
export function newDemoSid(now: number): string {
  return `${crypto.randomUUID()}.${now.toString(36)}`;
}

/** Returns the parsed id, or null when it is malformed, expired, or issued too far in the future. */
export function parseDemoSid(value: string | undefined, now: number): DemoSid | null {
  if (!value || !SID_PATTERN.test(value)) return null;
  const issuedAt = parseInt(value.slice(value.indexOf(".") + 1), 36);
  if (!Number.isFinite(issuedAt)) return null;
  if (issuedAt > now + MAX_FUTURE_SKEW_MS) return null;
  const expiresAt = issuedAt + DEMO_TTL_MS;
  if (now >= expiresAt) return null;
  return { sid: value, issuedAt, expiresAt };
}
