// Demo sandbox limits, shared by the JSON store and the Postgres repos.

// GET /api/v1/intakes returns every card with its photo and signature. Each intake can be up to
// ~1.2 MB (BODY_LIMITS.intakeCreate), so 3 own cards plus the seed cards stay under a serverless
// host's response limit (Vercel's was 4.5 MB).
export const MAX_INTAKES_PER_SANDBOX = 3;
/** Sandboxes kept per store (JSON) or per salon (Postgres); the least recently updated go first. */
export const MAX_SANDBOXES = 200;
/** Postgres: ceiling on the sandboxed record payload of one salon (records still carry inline photos). */
export const PG_DEMO_MAX_BYTES = 150_000_000;

/** A server-issued vaccine verification can be referenced by one intake for this long (F1). */
export const VACCINE_VERIFICATION_TTL_MS = 2 * 60 * 60 * 1000;
/** Verifications kept per sandbox (the newest); an intake can reference only one. */
export const MAX_VERIFICATIONS_PER_SANDBOX = 5;
