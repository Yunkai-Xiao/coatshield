// Database failures that mean "the database is not reachable right now" become a 503 (and one
// retry for reads); anything else is a bug and propagates unchanged (a logged 500, as today).
import { serviceUnavailable } from "@/server/errors";
import { errorFields, logEvent } from "@/server/log";

// Codes postgres.js 4.x gives connection-level failures (checked against the installed driver:
// src/errors.js, pool.js, startup.js, query.js), plus Node socket errors.
const CONNECTION_CODES = new Set([
  "CONNECTION_CLOSED",
  "CONNECTION_ENDED",
  "CONNECTION_DESTROYED",
  "CONNECT_TIMEOUT",
  "QUEUE_TIMEOUT",
  "QUERY_TIMEOUT",
  // Workers (postgres.js workerd build, src/cf.js): the TLS handshake did not complete.
  "TLS_HANDSHAKE_FAILED",
  "ECONNREFUSED",
  "ECONNRESET",
  "ENOTFOUND",
  "EAI_AGAIN",
  "ETIMEDOUT",
  "EHOSTUNREACH",
  "ENETUNREACH",
  "EPIPE",
]);

// SQLSTATEs: class 08 (connection exception), admin/crash shutdown, starting up, too many
// connections (a pooler or a paused project answers with these).
const CONNECTION_SQLSTATES = new Set(["57P01", "57P02", "57P03", "53300"]);

function codeOf(err: unknown): string | undefined {
  if (!err || typeof err !== "object") return undefined;
  const code = (err as { code?: unknown }).code;
  return typeof code === "string" ? code : undefined;
}

export function isConnectionError(err: unknown): boolean {
  const code = codeOf(err);
  if (!code) return false;
  return CONNECTION_CODES.has(code) || CONNECTION_SQLSTATES.has(code) || /^08[0-9A-Z]{3}$/.test(code);
}

// A code is logged only if it looks like one (SQLSTATE or an upper-case constant), never text.
const SAFE_CODE = /^[0-9A-Z_]{1,40}$/;

/**
 * Runs one repo operation. On a connection error it retries once when `retry` is set (reads
 * only: a write may have reached the server), then logs `db.unavailable` and throws a 503.
 */
export async function guard<T>(fn: () => Promise<T>, opts: { retry: boolean }): Promise<T> {
  try {
    return await fn();
  } catch (first) {
    if (!isConnectionError(first)) throw first;
    let last: unknown = first;
    if (opts.retry) {
      try {
        return await fn();
      } catch (second) {
        if (!isConnectionError(second)) throw second;
        last = second;
      }
    }
    const code = codeOf(last);
    logEvent("error", "db.unavailable", {
      ...(code && SAFE_CODE.test(code) ? { code } : {}),
      ...errorFields(last),
    });
    throw serviceUnavailable();
  }
}
