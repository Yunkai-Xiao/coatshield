import type { VaccineStatus } from "@/shared/intake-rules";

export type Locale = "en" | "zh" | "ja" | "ko";

export type MattingRisk = "low" | "moderate" | "high";

export type IntakeStatus = "pending" | "approved" | "quiet_slot" | "call_needed";

export type StylePreset =
  | "asian_teddy"
  | "japanese_round"
  | "breed_standard"
  | "comfort_short"
  | "bath_tidy";

export type AIProviderMode = "demo" | "gemini" | "openai" | "anthropic";

export interface LocalizedText {
  en: string;
  zh: string;
  ja: string;
  ko: string;
}

export interface CoatAssessment {
  detectedBreed: string;
  coatType: "curly" | "long_silky" | "double_coat" | "short_smooth" | "wire";
  mattingRisk: MattingRisk;
  mattingZones: string[];
  estimatedMinutes: number;
  extraDematMinutes: number;
  estimatedPriceMinCAD: number;
  estimatedPriceMaxCAD: number;
  shaveDownWarningRequired: boolean;
  summary: LocalizedText;
  groomerActionNote: LocalizedText;
  providerUsed: AIProviderMode;
}

export interface VaccineRecord {
  /** As of the day the server stored it; screens recompute it for today (`vaccineStatusOn`). */
  status: VaccineStatus;
  clinicName: string;
  rabiesExpiry: string;
  dhppExpiry: string;
  bordetellaExpiry: string;
  confidence: number;
  providerUsed: AIProviderMode;
  /** When the server issued the verification this record came from. Absent on older records. */
  verifiedAt?: string;
  /** The server-issued verification the submission referenced. Stored, never sent to clients. */
  verificationId?: string;
}

export interface TemperamentProfile {
  isSenior: boolean;
  isAnxious: boolean;
  dryerSensitive: boolean;
  pawSensitive: boolean;
  reactiveToDogs: boolean;
  medicalNotes: string;
}

export interface StyleSpec {
  preset: StylePreset;
  bodyLength: string;
  facePreference: string;
  earPreference: string;
  keepWhiskers: boolean;
  customNotes: string;
  translatedNotes: LocalizedText;
}

export interface SignedWaiver {
  /** Always the intake's owner name (set by the server). */
  signedByName: string;
  signedAt: string;
  /** A drawn signature's PNG; "" for a typed signature (rendered from `signedByName`). */
  signatureDataUrl: string;
  acceptedMattingClause: boolean;
  acceptedSeniorClause: boolean;
  acceptedCancellationClause: boolean;
  /** Absent on records stored before typed signatures were recorded: treat as "drawn". */
  signatureMethod?: "drawn" | "typed";
  /** The exact agreement the owner accepted (server rebuild, equal to what the page showed). */
  agreementText?: string;
  agreementVersion?: string;
  agreementLocale?: Locale;
  /** SHA-256 (hex) of `agreementText` as UTF-8. */
  agreementSha256?: string;
}

export interface IntakeRecord {
  id: string;
  salonSlug: string;
  createdAt: string;
  status: IntakeStatus;
  clientLocale: Locale;
  ownerName: string;
  ownerPhone: string;
  ownerEmail: string;
  preferredDate: string;
  petName: string;
  petBreed: string;
  petWeightLbs: number;
  petAgeYears: number;
  weeksSinceLastGroom: number;
  brushFrequency: "daily" | "weekly" | "rarely";
  coatPhotoUrl: string;
  assessment: CoatAssessment;
  temperament: TemperamentProfile;
  styleSpec: StyleSpec;
  vaccine: VaccineRecord;
  waiver: SignedWaiver;
  internalGroomerNote?: string;
}

export interface SalonConfig {
  slug: string;
  name: string;
  city: string;
  address: string;
  phone: string;
  currency: "CAD" | "USD";
  dematRatePer15Min: number;
  cancellationHours: number;
  noShowFeePercent: number;
  seniorSurcharge: number;
  threeStrikeMattingRule: boolean;
  languages: Locale[];
}
