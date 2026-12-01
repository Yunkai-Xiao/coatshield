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
  status: "verified" | "expiring_soon" | "missing";
  clinicName: string;
  rabiesExpiry: string;
  dhppExpiry: string;
  bordetellaExpiry: string;
  confidence: number;
  providerUsed: AIProviderMode;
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
  signedByName: string;
  signedAt: string;
  signatureDataUrl: string;
  acceptedMattingClause: boolean;
  acceptedSeniorClause: boolean;
  acceptedCancellationClause: boolean;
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
