// Invented test data only (no real people; example.ca addresses).
// Runtime imports are relative: the browser tests (tests/e2e) import this file too.
import { createHash } from "node:crypto";
import type { IntakeRecord, Locale, SalonConfig } from "@/lib/types";
import { AGREEMENT_VERSION, buildAgreement, type AgreementPolicy } from "../../src/shared/agreement";

/** A 1×1 PNG, the smallest signature the schema accepts. */
export const PNG_1X1 =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

/** A tiny (not decodable, but schema-valid) JPEG data URL. */
export const SMALL_JPEG = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2w==";

/** The demo salon's agreement-relevant policy (src/server/demo/seed-data.ts; a unit test checks). */
export const FIXTURE_POLICY: AgreementPolicy = {
  name: "Kumo Pet Atelier",
  city: "Cambie Village, Vancouver, BC",
  cancellationHours: 48,
  noShowFeePercent: 100,
  dematRatePer15Min: 20,
  threeStrikeMattingRule: true,
};

/** The agreement text and version a page would send for this body under these salon terms. */
export function agreementFor(body: Record<string, unknown>, salon: AgreementPolicy = FIXTURE_POLICY) {
  const temperament = body.temperament as { isSenior: boolean };
  const built = buildAgreement({
    salon,
    locale: body.clientLocale as Locale,
    petName: String(body.petName),
    petBreedEn: String(body.petBreed),
    ownerName: String(body.ownerName),
    isSenior: temperament.isSenior,
    petAgeYears: Number(body.petAgeYears),
  });
  return { agreementVersion: AGREEMENT_VERSION, agreementText: built.text };
}

/**
 * The intake body from Phase 0's verification script, with the agreement a page would show for it
 * under `salon`'s terms (computed after the overrides, so a changed pet or owner still matches).
 * It also carries keys the server must ignore (`salonSlug`, `assessment`, `vaccine`,
 * `waiver.signedByName`); the vaccine claim's dates, status and provider are lies.
 * A test that wants a mismatching agreement changes `waiver.agreementText` afterwards.
 */
export function validIntakeBody(
  overrides: Record<string, unknown> = {},
  salon: AgreementPolicy = FIXTURE_POLICY
): Record<string, unknown> {
  const body: Record<string, unknown> = {
    clientLocale: "en",
    ownerName: "Test Visitor A",
    ownerPhone: "604-555-0100",
    ownerEmail: "",
    preferredDate: "",
    petName: "Pixel",
    petBreed: "Goldendoodle",
    petWeightLbs: 38,
    petAgeYears: 3,
    weeksSinceLastGroom: 10,
    brushFrequency: "rarely",
    coatPhotoUrl: "/images/boba.jpg",
    salonSlug: "evil",
    assessment: { mattingRisk: "low", estimatedPriceMinCAD: 1, estimatedPriceMaxCAD: 1 },
    temperament: {
      isSenior: false,
      isAnxious: false,
      dryerSensitive: false,
      pawSensitive: false,
      reactiveToDogs: false,
      medicalNotes: "",
    },
    styleSpec: {
      preset: "asian_teddy",
      bodyLength: "",
      facePreference: "",
      earPreference: "",
      keepWhiskers: true,
      customNotes: "",
    },
    vaccine: {
      status: "verified",
      clinicName: "Fake Clinic",
      rabiesExpiry: "2020-01-01",
      dhppExpiry: "2030-01-01",
      bordetellaExpiry: "2030-01-01",
      confidence: 0.5,
      providerUsed: "openai",
    },
    waiver: {
      signedByName: "Mallory Liar",
      signatureMethod: "drawn",
      signatureDataUrl: PNG_1X1,
      acceptedMattingClause: true,
      acceptedSeniorClause: false,
      acceptedCancellationClause: true,
    },
    ...overrides,
  };
  body.waiver = { ...(body.waiver as object), ...agreementFor(body, salon) };
  return body;
}

/** Over every route's byte cap (the largest is 1.2 MB). */
export const BIG_IMAGE_BODY = { imageDataUrl: "data:image/jpeg;base64," + "A".repeat(2_000_000) };

const LOCALIZED = { en: "English", zh: "中文", ja: "日本語", ko: "한국어" };

export function makeIntakeRecord(overrides: Partial<IntakeRecord> = {}): IntakeRecord {
  return {
    id: "cs-test000001",
    salonSlug: "test-salon",
    createdAt: "2026-12-01T10:00:00.000Z",
    status: "pending",
    clientLocale: "en",
    ownerName: "Test Owner",
    ownerPhone: "604-555-0101",
    ownerEmail: "owner@example.ca",
    preferredDate: "Next Available",
    petName: "Pixel",
    petBreed: "Goldendoodle",
    petWeightLbs: 38,
    petAgeYears: 3,
    weeksSinceLastGroom: 10,
    brushFrequency: "rarely",
    coatPhotoUrl: "/images/boba.jpg",
    assessment: {
      detectedBreed: "Goldendoodle",
      coatType: "curly",
      mattingRisk: "high",
      mattingZones: ["Behind ears"],
      estimatedMinutes: 150,
      extraDematMinutes: 45,
      estimatedPriceMinCAD: 185,
      estimatedPriceMaxCAD: 270,
      shaveDownWarningRequired: true,
      summary: { ...LOCALIZED },
      groomerActionNote: { ...LOCALIZED },
      providerUsed: "demo",
    },
    temperament: {
      isSenior: false,
      isAnxious: false,
      dryerSensitive: false,
      pawSensitive: false,
      reactiveToDogs: false,
      medicalNotes: "",
    },
    styleSpec: {
      preset: "asian_teddy",
      bodyLength: "",
      facePreference: "",
      earPreference: "",
      keepWhiskers: true,
      customNotes: "",
      translatedNotes: { ...LOCALIZED },
    },
    vaccine: {
      status: "verified",
      clinicName: "Test Clinic",
      rabiesExpiry: "2030-01-01",
      dhppExpiry: "2030-01-01",
      bordetellaExpiry: "2030-01-01",
      confidence: 0.9,
      providerUsed: "demo",
    },
    waiver: {
      signedByName: "Test Owner",
      signedAt: "2026-12-01T10:00:00.000Z",
      signatureDataUrl: PNG_1X1,
      acceptedMattingClause: true,
      acceptedSeniorClause: false,
      acceptedCancellationClause: true,
    },
    ...overrides,
  };
}

export const TEST_SALON: SalonConfig = {
  slug: "test-salon",
  name: "Test Salon",
  city: "Testville",
  address: "1 Test St",
  phone: "(604) 555-0000",
  currency: "CAD",
  dematRatePer15Min: 20,
  cancellationHours: 48,
  noShowFeePercent: 100,
  seniorSurcharge: 25,
  threeStrikeMattingRule: true,
  languages: ["en", "zh", "ja", "ko"],
};

/** A record as stored since A2/F1: with the agreement, the signature method and `verifiedAt`. */
export function makeSealedIntakeRecord(overrides: Partial<IntakeRecord> = {}): IntakeRecord {
  const base = makeIntakeRecord(overrides);
  const built = buildAgreement({
    salon: TEST_SALON,
    locale: base.clientLocale,
    petName: base.petName,
    petBreedEn: base.petBreed,
    ownerName: base.ownerName,
    isSenior: base.temperament.isSenior,
    petAgeYears: base.petAgeYears,
  });
  return {
    ...base,
    vaccine: { ...base.vaccine, verifiedAt: "2026-12-01T09:55:00.000Z", verificationId: "vv-" + "a".repeat(32) },
    waiver: {
      ...base.waiver,
      signatureMethod: "drawn",
      agreementText: built.text,
      agreementVersion: built.version,
      agreementLocale: built.locale,
      agreementSha256: createHash("sha256").update(built.text, "utf8").digest("hex"),
      ...overrides.waiver,
    },
  };
}
