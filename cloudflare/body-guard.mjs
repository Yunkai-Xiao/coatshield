// Request-body limit for the Cloudflare Worker, applied before OpenNext. OpenNext reads the whole
// body into memory (arrayBuffer) before the app's own per-route limits (BODY_LIMITS in
// src/shared/schemas/common.ts, enforced by readJsonBody) can answer 413, so an oversized or
// unbounded upload would cost Worker memory first. This guard keeps that from happening:
// - a body must declare its size (Content-Length); a body without one gets 411;
// - a declared size above MAX_BODY_BYTES gets 413.
// Cloudflare's edge enforces that the body matches its Content-Length.
// The app's own, tighter per-route limits still apply after this.

/** The largest per-route limit (BODY_LIMITS.intakeCreate, 1,200,000 bytes) plus headroom. */
export const MAX_BODY_BYTES = 1_300_000;

// The methods OpenNext never reads a body for (its edge converter buffers every other one,
// OPTIONS included); a body-less request of any method passes via `request.body === null`.
const NO_BODY_METHODS = new Set(["GET", "HEAD"]);

function reject(status, code, message) {
  return new Response(JSON.stringify({ error: message, code }), {
    status,
    headers: {
      "content-type": "application/json",
      "cache-control": "no-store",
      "x-robots-tag": "noindex, nofollow",
      "referrer-policy": "strict-origin",
    },
  });
}

/** A 411 or 413 Response when the request's body is not allowed through, else null. */
export function rejectOversizedBody(request) {
  if (NO_BODY_METHODS.has(request.method) || request.body === null) return null;
  const raw = request.headers.get("content-length");
  if (raw === null || raw.trim() === "") {
    return reject(411, "length_required", "Content-Length is required");
  }
  const declared = Number(raw);
  if (!Number.isFinite(declared) || declared < 0) {
    return reject(400, "invalid_content_length", "Content-Length is invalid");
  }
  if (declared > MAX_BODY_BYTES) {
    return reject(413, "payload_too_large", "Request body is too large");
  }
  return null;
}
