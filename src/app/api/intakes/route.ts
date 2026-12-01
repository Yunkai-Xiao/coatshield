import { addIntake, getSalonConfig, listIntakes } from "@/lib/store";
import { analyzeCoatPhoto, getActiveProvider, translateCustomNotes } from "@/lib/ai-provider";
import { IntakeRecord, IntakeStatus } from "@/lib/types";
import { BODY_LIMITS, CreateIntakeRequestSchema, normalizeVaccine } from "@/shared/schemas";
import { errorResponse, jsonNoStore, parseBody, readJsonBody } from "@/server/http";
import { ensureDemoSession, readDemoSession } from "@/server/demo-session";

// The list depends on the visitor's sandbox cookie: never prerender or cache it.
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const intakes = listIntakes(await readDemoSession());
    return jsonNoStore({ intakes });
  } catch (error) {
    return errorResponse(error, "GET intakes error:");
  }
}

export async function POST(request: Request) {
  try {
    const input = parseBody(
      CreateIntakeRequestSchema,
      await readJsonBody(request, BODY_LIMITS.intakeCreate)
    );
    // Read-only until the write: the session is established right before saving (below), so it
    // cannot expire while the AI calls run, and a failed request sets no cookie.
    const salon = getSalonConfig(await readDemoSession());

    // Server-owned: the assessment is recomputed, never taken from the client.
    const assessment = await analyzeCoatPhoto({
      breed: input.petBreed,
      weightLbs: input.petWeightLbs,
      ageYears: input.petAgeYears,
      weeksSinceLastGroom: input.weeksSinceLastGroom,
      brushFrequency: input.brushFrequency,
      imageDataUrl: input.coatPhotoUrl.startsWith("data:") ? input.coatPhotoUrl : undefined,
      dematRatePer15Min: salon.dematRatePer15Min,
    });
    const translatedNotes = await translateCustomNotes(
      input.styleSpec.customNotes,
      input.clientLocale
    );
    // The provider is the server's own, except that a record the client marks as a demo sample
    // stays a sample (that can only downgrade it, never make it look verified).
    const vaccineProvider =
      input.vaccine?.providerUsed === "demo" ? "demo" : getActiveProvider();
    const vaccine = normalizeVaccine(input.vaccine, vaccineProvider, new Date());

    const status: IntakeStatus =
      input.temperament.isSenior || input.temperament.isAnxious
        ? "quiet_slot"
        : assessment.mattingRisk === "high"
          ? "call_needed"
          : "pending";
    const now = new Date().toISOString();

    // Built field by field: nothing from the request reaches storage unless named here.
    const record: IntakeRecord = {
      id: `cs-${crypto.randomUUID().replace(/-/g, "").slice(0, 10)}`,
      salonSlug: salon.slug,
      createdAt: now,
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
        signedAt: now,
        signatureDataUrl: input.waiver.signatureDataUrl,
        acceptedMattingClause: input.waiver.acceptedMattingClause,
        acceptedSeniorClause: input.waiver.acceptedSeniorClause,
        acceptedCancellationClause: input.waiver.acceptedCancellationClause,
      },
    };

    const sid = await ensureDemoSession();
    addIntake(sid, record);
    return jsonNoStore(
      { intake: { id: record.id, status: record.status, createdAt: record.createdAt } },
      { status: 201 }
    );
  } catch (error) {
    return errorResponse(error, "POST intakes error:");
  }
}
