// The AI port: what services need from a vision/translation provider. The live implementation is
// ./provider.ts; tests use a fake. Only src/server/container.ts picks the implementation.
import type {
  AIProviderMode,
  CoatAssessment,
  Locale,
  LocalizedText,
  VaccineRecord,
} from "@/lib/types";
import type { DetectBreedResponse } from "@/shared/api/dto";

export interface AnalyzeCoatInput {
  breed: string;
  weightLbs: number;
  ageYears: number;
  weeksSinceLastGroom: number;
  brushFrequency: "daily" | "weekly" | "rarely";
  imageDataUrl?: string;
  dematRatePer15Min?: number;
}

export type DetectBreedLLMResult = DetectBreedResponse;

export interface AiPort {
  activeProvider(): AIProviderMode;
  analyzeCoat(input: AnalyzeCoatInput): Promise<CoatAssessment>;
  verifyVaccine(imageDataUrl?: string): Promise<VaccineRecord>;
  translateNotes(text: string, sourceLocale: Locale): Promise<LocalizedText>;
  detectBreed(imageDataUrl: string, allowedBreedIds: string[]): Promise<DetectBreedResponse>;
}
