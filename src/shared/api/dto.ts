// Response bodies of /api/v1/*, shared by the route handlers and their callers. Types only.
// The handlers check their responses against these with `satisfies`.
import type {
  AIProviderMode,
  CoatAssessment,
  IntakeRecord,
  IntakeStatus,
  SalonConfig,
  SignedWaiver,
  VaccineRecord,
} from "@/lib/types";

/**
 * Whether a card's stored agreement still matches its hash: `not_stored` for cards signed before
 * agreements were stored (the desk shows a labelled reconstruction).
 */
export type AgreementCheck = "ok" | "mismatch" | "not_stored";

/** A card as the desk receives it. `vaccine.verificationId` is never sent. */
export interface IntakeDTO extends Omit<IntakeRecord, "waiver" | "vaccine"> {
  vaccine: Omit<VaccineRecord, "verificationId">;
  waiver: SignedWaiver & { agreementCheck: AgreementCheck };
}
export type SalonDTO = SalonConfig;

export interface IntakeListResponse {
  intakes: IntakeDTO[];
}

export interface IntakeCreatedResponse {
  intake: {
    id: string;
    status: IntakeStatus;
    createdAt: string;
    waiver: { signedByName: string; agreementVersion: string; agreementSha256: string };
  };
}

export interface IntakeUpdatedResponse {
  intake: IntakeDTO;
}

export interface OkResponse {
  ok: true;
}

export interface HealthResponse {
  ok: true;
  /** Which store answers: Postgres when DATABASE_URL is set, else the JSON demo store. */
  store: "postgres" | "json";
}

export interface SalonResponse {
  salon: SalonDTO;
  activeProvider: AIProviderMode;
  /** The agreement version this server builds; a page built for another one must reload. */
  agreementVersion: string;
}

export interface AnalyzeCoatResponse {
  assessment: CoatAssessment;
}

export interface VerifyVaccineResponse {
  vaccine: Omit<VaccineRecord, "verificationId">;
  /** The server-issued verification the intake submission references; null when nothing was read. */
  verification: { id: string; expiresAt: string } | null;
}

export interface DetectBreedResponse {
  providerUsed: AIProviderMode;
  petFound: boolean;
  primaryBreedId?: string;
  candidateBreedIds?: string[];
  estimatedWeightLbs?: number;
  confidence?: number;
}

export type ApiErrorCode =
  | "invalid_json"
  | "invalid_body"
  | "unsupported_media_type"
  | "payload_too_large"
  | "not_found"
  | "service_unavailable"
  | "session_expired"
  | "unauthorized"
  | "bad_origin"
  | "rate_limited"
  | "auth_unavailable"
  | "invalid_token"
  | "invalid_credentials"
  | "agreement_changed"
  | "vaccine_verification_unavailable"
  | "server_error";

export type AuthMethod = "email" | "google" | "password";

/** GET /api/v1/me. The user's id is never sent; `salon` is always null until Phase 4a-2. */
export interface MeResponse {
  auth: { enabled: boolean; methods: AuthMethod[] };
  user: { email: string } | null;
  salon: { slug: string; name: string; role: "owner" | "staff" } | null;
}

/** POST /api/v1/auth/confirm and /auth/password: the page to open (a path under /dashboard). */
export interface ConfirmResponse {
  ok: true;
  next: string;
}

export interface ApiErrorResponse {
  error: string;
  code: ApiErrorCode;
  issues?: { path: string; message: string }[];
}
