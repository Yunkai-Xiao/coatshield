import { z } from "zod";
import type { AIProviderMode, VaccineRecord } from "@/lib/types";
import {
  BreedLabelSchema,
  BrushFrequencySchema,
  IMAGE_LIMITS,
  imageDataUrl,
  IsoDateSchema,
  LocaleSchema,
  text,
} from "./common";
import { seniorClauseApplies } from "../intake-rules";

export const SAMPLE_PHOTO_PATHS = ["/images/boba.jpg", "/images/mochi.jpg", "/images/yuzu.jpg"] as const;

export const IntakeStatusSchema = z.enum(["pending", "approved", "quiet_slot", "call_needed"]);

export const PetFieldsSchema = z.object({
  petWeightLbs: z.number().min(1).max(300),
  petAgeYears: z.number().min(0).max(30),
  weeksSinceLastGroom: z.number().min(0).max(104),
  brushFrequency: BrushFrequencySchema,
});

export const TemperamentSchema = z.object({
  isSenior: z.boolean(),
  isAnxious: z.boolean(),
  dryerSensitive: z.boolean(),
  pawSensitive: z.boolean(),
  reactiveToDogs: z.boolean(),
  medicalNotes: text(1000),
});

export const StyleSpecInputSchema = z.object({
  preset: z.enum(["asian_teddy", "japanese_round", "breed_standard", "comfort_short", "bath_tidy"]),
  bodyLength: text(120),
  facePreference: text(120),
  earPreference: text(120),
  keepWhiskers: z.boolean(),
  customNotes: text(1000),
});

const OptionalIsoDate = z.union([IsoDateSchema, z.literal("")]);

export const VaccineClaimSchema = z.object({
  status: z.enum(["verified", "expiring_soon", "missing"]),
  clinicName: text(120),
  rabiesExpiry: OptionalIsoDate,
  dhppExpiry: OptionalIsoDate,
  bordetellaExpiry: OptionalIsoDate,
  confidence: z.number().min(0).max(1),
  // Accepted for compatibility with today's client; ignored (the server sets it).
  providerUsed: z.string().max(20).optional(),
});
export type VaccineClaim = z.infer<typeof VaccineClaimSchema>;

export const WaiverInputSchema = z.object({
  signedByName: text(80, 1),
  signatureDataUrl: imageDataUrl(IMAGE_LIMITS.signatureChars, ["png"]),
  acceptedMattingClause: z.literal(true),
  acceptedCancellationClause: z.literal(true),
  acceptedSeniorClause: z.boolean(),
});

export const CoatPhotoSchema = z.union([
  z.enum(SAMPLE_PHOTO_PATHS),
  imageDataUrl(IMAGE_LIMITS.coatPhotoChars, ["jpeg", "png", "webp"]),
]);

/**
 * Body of POST /api/intakes. A plain object schema, so unknown keys sent by the
 * client (for example `assessment` or `salonSlug`) are dropped, never stored.
 */
export const CreateIntakeRequestSchema = z.object({
  clientLocale: LocaleSchema,
  ownerName: text(80, 1),
  ownerPhone: text(32, 3),
  ownerEmail: text(120).refine((v) => !/\s/.test(v), { message: "Email must not contain spaces" }),
  preferredDate: text(80),
  petName: text(40, 1),
  petBreed: BreedLabelSchema,
  ...PetFieldsSchema.shape,
  coatPhotoUrl: CoatPhotoSchema,
  temperament: TemperamentSchema,
  styleSpec: StyleSpecInputSchema,
  vaccine: VaccineClaimSchema.optional(),
  waiver: WaiverInputSchema,
}).superRefine((body, ctx) => {
  const applies = seniorClauseApplies({ isSenior: body.temperament.isSenior, petAgeYears: body.petAgeYears });
  if (applies && !body.waiver.acceptedSeniorClause) {
    ctx.addIssue({
      code: "custom",
      path: ["waiver", "acceptedSeniorClause"],
      message: "A senior or 9+ pet needs the senior clause accepted",
    });
  }
});
export type CreateIntakeRequest = z.infer<typeof CreateIntakeRequestSchema>;

export const PatchIntakeRequestSchema = z
  .object({
    status: IntakeStatusSchema.optional(),
    internalGroomerNote: text(1000).optional(),
  })
  .refine((v) => v.status !== undefined || v.internalGroomerNote !== undefined, {
    message: "Provide status or internalGroomerNote",
  });

export const IntakeIdSchema = z.string().regex(/^cs-[a-z0-9]{1,16}$/);

const EXPIRING_WINDOW_DAYS = 30;

/**
 * The server's view of a vaccine record. The status is derived from the dates,
 * never taken from the client; the provider is the server's own.
 */
export function normalizeVaccine(
  claim: VaccineClaim | undefined,
  provider: AIProviderMode,
  today: Date
): VaccineRecord {
  const missing: VaccineRecord = {
    status: "missing",
    clinicName: "",
    rabiesExpiry: "",
    dhppExpiry: "",
    bordetellaExpiry: "",
    confidence: 0,
    providerUsed: provider,
  };
  if (!claim) return missing;

  const dates = [claim.rabiesExpiry, claim.dhppExpiry, claim.bordetellaExpiry];
  if (dates.some((d) => !d || !IsoDateSchema.safeParse(d).success)) return missing;

  const startOfToday = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const threshold = startOfToday + EXPIRING_WINDOW_DAYS * 24 * 60 * 60 * 1000;
  const earliest = Math.min(...dates.map((d) => Date.parse(`${d}T00:00:00Z`)));

  return {
    status: earliest < threshold ? "expiring_soon" : "verified",
    clinicName: claim.clinicName,
    rabiesExpiry: claim.rabiesExpiry,
    dhppExpiry: claim.dhppExpiry,
    bordetellaExpiry: claim.bordetellaExpiry,
    confidence: claim.confidence,
    providerUsed: provider,
  };
}
