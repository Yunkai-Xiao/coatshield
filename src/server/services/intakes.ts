// Intake business rules: the server-owned fields of a new intake, and who may change which card.
import type { IntakeRecord, IntakeStatus, MattingRisk } from "@/lib/types";
import { normalizeVaccine, type CreateIntakeRequest } from "@/shared/schemas";
import type { AiPort } from "../ai/types";
import { notFound } from "../errors";
import type { IntakePatch, Repos } from "../repos/types";
import type { VisitorSession } from "./types";

/** Senior or anxious pets get a quiet slot; otherwise high matting risk needs a call first. */
export function deriveIntakeStatus(
  temperament: { isSenior: boolean; isAnxious: boolean },
  mattingRisk: MattingRisk
): IntakeStatus {
  if (temperament.isSenior || temperament.isAnxious) return "quiet_slot";
  return mattingRisk === "high" ? "call_needed" : "pending";
}

export const newIntakeId = () => `cs-${crypto.randomUUID().replace(/-/g, "").slice(0, 10)}`;

export interface IntakeServiceDeps {
  repos: Repos;
  ai: AiPort;
  now: () => Date;
  newId: () => string;
}

export function createIntakeService({ repos, ai, now: clock, newId }: IntakeServiceDeps) {
  /** The same 404 whether the id is in another visitor's sandbox or nowhere; no session created. */
  async function assertVisible(session: VisitorSession, id: string): Promise<void> {
    if (!(await repos.intakes.exists(await session.read(), id))) {
      throw notFound("Intake not found");
    }
  }

  return {
    async list(session: VisitorSession): Promise<IntakeRecord[]> {
      return repos.intakes.list(await session.read());
    },

    async create(session: VisitorSession, input: CreateIntakeRequest): Promise<IntakeRecord> {
      // Read-only until the write: the session is established right before saving (below), so it
      // cannot expire while the AI calls run, and a failed request sets no cookie.
      const salon = await repos.salons.get(await session.read());

      // Server-owned: the assessment is recomputed, never taken from the client.
      const assessment = await ai.analyzeCoat({
        breed: input.petBreed,
        weightLbs: input.petWeightLbs,
        ageYears: input.petAgeYears,
        weeksSinceLastGroom: input.weeksSinceLastGroom,
        brushFrequency: input.brushFrequency,
        imageDataUrl: input.coatPhotoUrl.startsWith("data:") ? input.coatPhotoUrl : undefined,
        dematRatePer15Min: salon.dematRatePer15Min,
      });
      const translatedNotes = await ai.translateNotes(
        input.styleSpec.customNotes,
        input.clientLocale
      );
      const now = clock();
      // The provider is the server's own, except that a record the client marks as a demo sample
      // stays a sample (that can only downgrade it, never make it look verified).
      const vaccineProvider = input.vaccine?.providerUsed === "demo" ? "demo" : ai.activeProvider();
      const vaccine = normalizeVaccine(input.vaccine, vaccineProvider, now);
      const status = deriveIntakeStatus(input.temperament, assessment.mattingRisk);
      const timestamp = now.toISOString();

      // Built field by field: nothing from the request reaches storage unless named here.
      const record: IntakeRecord = {
        id: newId(),
        salonSlug: salon.slug,
        createdAt: timestamp,
        status,
        clientLocale: input.clientLocale,
        ownerName: input.ownerName,
        ownerPhone: input.ownerPhone,
        ownerEmail: input.ownerEmail,
        preferredDate: input.preferredDate || "Next Available",
        petName: input.petName,
        petBreed: input.petBreed,
        petWeightLbs: input.petWeightLbs,
        petAgeYears: input.petAgeYears,
        weeksSinceLastGroom: input.weeksSinceLastGroom,
        brushFrequency: input.brushFrequency,
        coatPhotoUrl: input.coatPhotoUrl,
        assessment,
        temperament: {
          isSenior: input.temperament.isSenior,
          isAnxious: input.temperament.isAnxious,
          dryerSensitive: input.temperament.dryerSensitive,
          pawSensitive: input.temperament.pawSensitive,
          reactiveToDogs: input.temperament.reactiveToDogs,
          medicalNotes: input.temperament.medicalNotes,
        },
        styleSpec: {
          preset: input.styleSpec.preset,
          bodyLength: input.styleSpec.bodyLength,
          facePreference: input.styleSpec.facePreference,
          earPreference: input.styleSpec.earPreference,
          keepWhiskers: input.styleSpec.keepWhiskers,
          customNotes: input.styleSpec.customNotes,
          translatedNotes,
        },
        vaccine,
        waiver: {
          signedByName: input.waiver.signedByName,
          signedAt: timestamp,
          signatureDataUrl: input.waiver.signatureDataUrl,
          acceptedMattingClause: input.waiver.acceptedMattingClause,
          acceptedSeniorClause: input.waiver.acceptedSeniorClause,
          acceptedCancellationClause: input.waiver.acceptedCancellationClause,
        },
      };

      return repos.intakes.add(await session.ensure(), record);
    },

    async patch(session: VisitorSession, id: string, patch: IntakePatch): Promise<IntakeRecord> {
      await assertVisible(session, id);
      const updated = await repos.intakes.update(await session.ensure(), id, {
        status: patch.status,
        internalGroomerNote: patch.internalGroomerNote,
      });
      if (!updated) throw notFound("Intake not found");
      return updated;
    },

    async remove(session: VisitorSession, id: string): Promise<void> {
      await assertVisible(session, id);
      if (!(await repos.intakes.remove(await session.ensure(), id))) {
        throw notFound("Intake not found");
      }
    },
  };
}

export type IntakeService = ReturnType<typeof createIntakeService>;
