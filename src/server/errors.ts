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
