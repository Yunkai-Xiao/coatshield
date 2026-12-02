// Errors that map directly to HTTP responses. No imports, so services can throw them.
// Never put request data (names, phones, bodies, image data) in an error message.

export interface IssueSummary {
  path: string;
  message: string;
}

/** An error that maps directly to an HTTP response. */
export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public issues?: IssueSummary[]
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export const notFound = (message: string) => new HttpError(404, "not_found", message);

/** The database is configured but cannot be reached (Postgres store only; never a fallback). */
export const serviceUnavailable = () =>
  new HttpError(503, "service_unavailable", "Service temporarily unavailable");

/**
 * The demo session expired between the request starting and the write (Postgres store). Nothing
 * was saved; the browser cookie has expired too, so a retry starts a new session.
 */
export const sessionExpired = () =>
  new HttpError(409, "session_expired", "The demo session expired. Please try again.");

/**
 * The agreement the page showed is not the one the server builds for this submission (the salon's
 * terms or the agreement version changed). Nothing was saved; the owner reads and signs again.
 */
export const agreementChanged = () =>
  new HttpError(409, "agreement_changed", "The agreement has changed. Read and sign it again.");

/** The referenced vaccine verification is unknown, expired, used, or not this visitor's. */
export const vaccineVerificationUnavailable = () =>
  new HttpError(
    409,
    "vaccine_verification_unavailable",
    "The vaccine check is no longer valid. Verify the record again."
  );

/** No valid session (the desk API, 4a-2). */
export const unauthorized = () => new HttpError(401, "unauthorized", "Sign in required");

/** A cookie-authenticated mutation without a same-origin Origin header (CSRF guard). */
export const badOrigin = () => new HttpError(403, "bad_origin", "Cross-site request refused");

export const rateLimited = () =>
  new HttpError(429, "rate_limited", "Too many attempts. Try again later.");

/** Sign-in is not configured here (no database or no Supabase settings). */
export const authUnavailable = () =>
  new HttpError(503, "auth_unavailable", "Sign-in is not available");

export const invalidToken = () =>
  new HttpError(401, "invalid_token", "The sign-in link or code is invalid or has expired");

/** The test login: one answer for a wrong address and a wrong password. */
export const invalidCredentials = () =>
  new HttpError(401, "invalid_credentials", "Email or password is incorrect");

/** An AI provider answered with a non-2xx status. Carries only the provider and the status. */
export class ProviderHttpError extends Error {
  constructor(
    public provider: "gemini" | "openai" | "anthropic",
    public status: number
  ) {
    super(`${provider} HTTP ${status}`);
    this.name = "ProviderHttpError";
  }
}
