// Response bodies of /api/v1/*, shared by the route handlers and their callers. Types only.
// The handlers check their responses against these with `satisfies`.
import type {
  AIProviderMode,
  CoatAssessment,
  IntakeRecord,
  IntakeStatus,
  SalonConfig,
  VaccineRecord,
} from "@/lib/types";

export type IntakeDTO = IntakeRecord;
export type SalonDTO = SalonConfig;

export interface IntakeListResponse {
  intakes: IntakeDTO[];
}

export interface IntakeCreatedResponse {
  intake: { id: string; status: IntakeStatus; createdAt: string };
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
}

export interface AnalyzeCoatResponse {
  assessment: CoatAssessment;
}

export interface VerifyVaccineResponse {
  vaccine: VaccineRecord;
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
  | "server_error";

export interface ApiErrorResponse {
  error: string;
  code: ApiErrorCode;
  issues?: { path: string; message: string }[];
}
