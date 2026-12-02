// Storage interfaces. Services depend on these; only src/server/container.ts picks an
// implementation (today: ./json, the sandboxed demo store; Phase 3 adds Postgres).
//
// The scope is the tenant key. Today it is the demo sandbox (the visitor's cookie); Phase 4 adds
// a salon id. Callers never construct a scope by hand outside the session module and tests.
import type { IntakeRecord, IntakeStatus, SalonConfig, VaccineRecord } from "@/lib/types";
import type { SalonPolicyUpdate } from "@/shared/schemas/salon";

/** Reading needs no sandbox: `null` sees only the shared seed data. */
export interface ReadScope {
  sandboxId: string | null;
}

/** Writing always happens inside a sandbox. */
export interface WriteScope {
  sandboxId: string;
}

export interface IntakePatch {
  status?: IntakeStatus;
  internalGroomerNote?: string;
}

/** A vaccine record as the server read it (F1). Never the document image, never owner data. */
export interface VaccineVerification {
  id: string;
  issuedAt: string;
  expiresAt: string;
  result: Pick<
    VaccineRecord,
    "clinicName" | "rabiesExpiry" | "dhppExpiry" | "bordetellaExpiry" | "confidence" | "providerUsed"
  >;
}

export interface VaccineVerificationRepo {
  /** Stores it in this scope; the scope keeps only its newest MAX_VERIFICATIONS_PER_SANDBOX. */
  issue(scope: WriteScope, verification: VaccineVerification): Promise<void>;
  /**
   * The verification, or null when it is unknown, expired at `now`, already used, or belongs to
   * another scope or salon.
   */
  find(scope: ReadScope, id: string, now: Date): Promise<VaccineVerification | null>;
}

export interface AddIntakeOptions {
  /**
   * Marks this verification used and saves the record in one atomic step. If it cannot be used
   * (see `VaccineVerificationRepo.find`), throws `vaccineVerificationUnavailable()` and saves nothing.
   */
  consumeVerificationId?: string;
  /** The time the verification's expiry is checked against (required with the id). */
  now?: Date;
}

export interface IntakeRepo {
  /** Newest first. */
  list(scope: ReadScope): Promise<IntakeRecord[]>;
  exists(scope: ReadScope, id: string): Promise<boolean>;
  add(scope: WriteScope, record: IntakeRecord, options?: AddIntakeOptions): Promise<IntakeRecord>;
  /** `null` when the id is not visible in this scope. */
  update(scope: WriteScope, id: string, patch: IntakePatch): Promise<IntakeRecord | null>;
  /** `false` when the id is not visible in this scope. */
  remove(scope: WriteScope, id: string): Promise<boolean>;
}

export interface SalonRepo {
  get(scope: ReadScope): Promise<SalonConfig>;
  /** Stores the patch's defined fields for this scope only. */
  updatePolicy(scope: WriteScope, patch: SalonPolicyUpdate): Promise<SalonConfig>;
}

export interface Repos {
  intakes: IntakeRepo;
  salons: SalonRepo;
  vaccineVerifications: VaccineVerificationRepo;
}

/** A signed-in person: the identity provider's user id and their lower-cased email. */
export interface UserRecord {
  id: string;
  email: string;
}

export interface SignInInput {
  user: UserRecord;
  /** sha256(cookie token) in hex; never the token. */
  sessionId: string;
  expiresAt: Date;
  /** The session this browser held before (deleted), or null. */
  replaceSessionId: string | null;
  /** The user keeps at most this many live sessions (the newest). */
  maxSessions: number;
  now: Date;
}

/** Accounts and sessions (Postgres only: the JSON demo store has no accounts). */
export interface AccountRepo {
  /**
   * One transaction: upsert the user (email, last_sign_in_at), delete `replaceSessionId` if given,
   * insert the session, delete this user's expired sessions and all but the `maxSessions` newest.
   */
  signIn(input: SignInInput): Promise<void>;
  /** The session's user, or null when the id is unknown or `expires_at <= now`. */
  findSessionUser(sessionId: string, now: Date): Promise<UserRecord | null>;
  /** Sets last_seen_at = now only if it is older than `minIntervalMs` (most requests write nothing). */
  touchSession(sessionId: string, now: Date, minIntervalMs: number): Promise<void>;
  /** Idempotent. */
  deleteSession(sessionId: string): Promise<void>;
  /** Fixed window: resets the counter when the window has passed, then increments. Returns the count after this hit. */
  hit(key: string, windowMs: number, now: Date): Promise<number>;
}
