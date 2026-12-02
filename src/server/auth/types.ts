// The identity provider port: proves that someone controls an email address. Sessions are ours
// (src/server/services/auth.ts); the provider's own tokens are never kept.

/** `subject`: the provider's stable user id (a UUID). `email`: lower-cased. */
export interface Identity {
  subject: string;
  email: string;
}

/** The address plus the 6-digit code from its email. The emailed link carries the same pair, so
 *  one per-address attempt limit covers both ways of signing in. */
export type EmailProof = { email: string; code: string };

export interface IdentityProvider {
  sendSignInEmail(email: string): Promise<void>;
  verifyEmail(proof: EmailProof): Promise<Identity>;
}

export type IdentityErrorKind = "invalid_token" | "rate_limited" | "rejected" | "unavailable";

/** The message is the kind only: never a provider response body. */
export class IdentityError extends Error {
  constructor(public kind: IdentityErrorKind) {
    super(kind);
    this.name = "IdentityError";
  }
}
