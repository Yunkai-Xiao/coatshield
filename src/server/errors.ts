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
