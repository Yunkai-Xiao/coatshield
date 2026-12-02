// Intake business rules: the server-owned fields of a new intake, and who may change which card.
import type { IntakeRecord, IntakeStatus, MattingRisk, VaccineRecord } from "@/lib/types";
import { AGREEMENT_VERSION, buildAgreement } from "@/shared/agreement";
import { seniorClauseApplies, vaccineStatusOn } from "@/shared/intake-rules";
import type { CreateIntakeRequest } from "@/shared/schemas";
import { sealAgreement } from "../agreement";
import type { AiPort } from "../ai/types";
import { agreementChanged, notFound, vaccineVerificationUnavailable } from "../errors";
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
      const scope = await session.read();
      const salon = await repos.salons.get(scope);

      // A2: the agreement is the server's own rebuild from the validated submission and this
      // visitor's salon terms. The page's copy is only a witness: it must be identical, or the
      // owner accepted something else (terms changed while reading, or an older page).
      const agreement = buildAgreement({
        salon,
        locale: input.clientLocale,
        petName: input.petName,
        petBreedEn: input.petBreed,
        ownerName: input.ownerName,
        isSenior: input.temperament.isSenior,
        petAgeYears: input.petAgeYears,
      });
      if (
        input.waiver.agreementVersion !== AGREEMENT_VERSION ||
        input.waiver.agreementText !== agreement.text
      ) {
        throw agreementChanged();
      }
      const agreementHasSeniorClause = seniorClauseApplies({
        isSenior: input.temperament.isSenior,
        petAgeYears: input.petAgeYears,
      });

      // F1: vaccine dates come only from a verification this server issued to this visitor.
      // Checked before the AI calls, so a refused submission never reaches a paid model.
      const verification = input.vaccineVerificationId
        ? await repos.vaccineVerifications.find(scope, input.vaccineVerificationId, clock())
        : null;
      if (input.vaccineVerificationId && !verification) throw vaccineVerificationUnavailable();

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
      const vaccine: VaccineRecord = verification
        ? {
            status: vaccineStatusOn(verification.result, now),
            clinicName: verification.result.clinicName,
            rabiesExpiry: verification.result.rabiesExpiry,
            dhppExpiry: verification.result.dhppExpiry,
            bordetellaExpiry: verification.result.bordetellaExpiry,
            confidence: verification.result.confidence,
            providerUsed: verification.result.providerUsed,
            verifiedAt: verification.issuedAt,
            verificationId: verification.id,
          }
        : {
            status: "missing",
            clinicName: "",
            rabiesExpiry: "",
            dhppExpiry: "",
            bordetellaExpiry: "",
            confidence: 0,
            providerUsed: ai.activeProvider(),
          };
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
          // One signer name: the intake's owner. A typed signature is that name, so it has no image.
          signedByName: input.ownerName,
          signedAt: timestamp,
          signatureMethod: input.waiver.signatureMethod,
          signatureDataUrl:
            input.waiver.signatureMethod === "drawn" ? input.waiver.signatureDataUrl : "",
          acceptedMattingClause: input.waiver.acceptedMattingClause,
          // Only a clause that is in the signed text can be recorded as accepted.
          acceptedSeniorClause: input.waiver.acceptedSeniorClause && agreementHasSeniorClause,
          acceptedCancellationClause: input.waiver.acceptedCancellationClause,
          ...sealAgreement(agreement),
        },
      };

      return repos.intakes.add(
        await session.ensure(),
        record,
        verification ? { consumeVerificationId: verification.id, now } : undefined
      );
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
