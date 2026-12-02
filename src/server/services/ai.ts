// The stand-alone AI checks the intake page calls before submitting.
import { BREED_OPTIONS } from "@/lib/breeds";
import type { CoatAssessment, VaccineRecord } from "@/lib/types";
import type { DetectBreedResponse, VerifyVaccineResponse } from "@/shared/api/dto";
import { vaccineStatusOn } from "@/shared/intake-rules";
import type { AiPort, AnalyzeCoatInput } from "../ai/types";
import { VACCINE_VERIFICATION_TTL_MS } from "../demo/limits";
import { errorFields, logEvent } from "../log";
import type { Repos, VaccineVerification } from "../repos/types";
import type { VisitorSession } from "./types";

export type CoatCheckInput = Omit<AnalyzeCoatInput, "dematRatePer15Min">;

/** 128 random bits; honoured only in the scope that received it (see the verification repo). */
export const newVaccineVerificationId = () => `vv-${crypto.randomUUID().replace(/-/g, "")}`;

export interface AiServiceDeps {
  repos: Repos;
  ai: AiPort;
  now: () => Date;
  newVerificationId: () => string;
}

export function createAiService({ repos, ai, now: clock, newVerificationId }: AiServiceDeps) {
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

    /**
     * Reads the record (the labelled sample in demo mode) and, when anything was read, stores a
     * server-issued verification in the visitor's scope (F1). The intake references its id; the
     * dates and confidence it stores come from here, never from the browser.
     */
    async verifyVaccine(session: VisitorSession, imageDataUrl?: string): Promise<VerifyVaccineResponse> {
      // The AI call first: the session is established right before the write, so a failed or
      // unreadable check sets no cookie.
      const record: VaccineRecord = await ai.verifyVaccine(imageDataUrl);
      if (record.status === "missing") return { vaccine: record, verification: null };

      const issued = clock();
      const verification: VaccineVerification = {
        id: newVerificationId(),
        issuedAt: issued.toISOString(),
        expiresAt: new Date(issued.getTime() + VACCINE_VERIFICATION_TTL_MS).toISOString(),
        // Named one by one: nothing else from the provider's answer is stored.
        result: {
          clinicName: record.clinicName,
          rabiesExpiry: record.rabiesExpiry,
          dhppExpiry: record.dhppExpiry,
          bordetellaExpiry: record.bordetellaExpiry,
          confidence: record.confidence,
          providerUsed: record.providerUsed,
        },
      };
      await repos.vaccineVerifications.issue(await session.ensure(), verification);
      return {
        vaccine: {
          ...verification.result,
          status: vaccineStatusOn(verification.result, issued),
          verifiedAt: verification.issuedAt,
        },
        verification: { id: verification.id, expiresAt: verification.expiresAt },
      };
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
