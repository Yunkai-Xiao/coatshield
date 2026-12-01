// The stand-alone AI checks the intake page calls before submitting.
import { BREED_OPTIONS } from "@/lib/breeds";
import type { CoatAssessment, VaccineRecord } from "@/lib/types";
import type { DetectBreedResponse } from "@/shared/api/dto";
import type { AiPort, AnalyzeCoatInput } from "../ai/types";
import { errorFields, logEvent } from "../log";
import type { Repos } from "../repos/types";
import type { VisitorSession } from "./types";

export type CoatCheckInput = Omit<AnalyzeCoatInput, "dematRatePer15Min">;

export function createAiService({ repos, ai }: { repos: Repos; ai: AiPort }) {
  return {
    /** The coat check, priced at the visitor's own demat rate. */
    async analyzeCoat(session: VisitorSession, input: CoatCheckInput): Promise<CoatAssessment> {
      const salon = await repos.salons.get(await session.read());
      return ai.analyzeCoat({
        breed: input.breed,
        weightLbs: input.weightLbs,
        ageYears: input.ageYears,
        weeksSinceLastGroom: input.weeksSinceLastGroom,
        brushFrequency: input.brushFrequency,
        imageDataUrl: input.imageDataUrl,
        dematRatePer15Min: salon.dematRatePer15Min,
      });
    },

    verifyVaccine(imageDataUrl?: string): Promise<VaccineRecord> {
      return ai.verifyVaccine(imageDataUrl);
    },

    /** A provider failure falls back to the in-browser result ("no pet found"). */
    async detectBreed(imageDataUrl: string): Promise<DetectBreedResponse> {
      try {
        return await ai.detectBreed(
          imageDataUrl,
          BREED_OPTIONS.map((b) => b.id)
        );
      } catch (err) {
        logEvent("error", "ai.detect_breed_failed", errorFields(err));
        return { providerUsed: "demo", petFound: false };
      }
    },
  };
}

export type AiService = ReturnType<typeof createAiService>;
