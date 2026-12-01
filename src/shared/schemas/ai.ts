import { z } from "zod";
import {
  BreedLabelSchema,
  BrushFrequencySchema,
  IMAGE_LIMITS,
  imageDataUrl,
  LocalizedTextSchema,
  text,
} from "./common";
import { VaccineClaimSchema } from "./intake";

export const AnalyzeCoatRequestSchema = z.object({
  breed: BreedLabelSchema,
  weightLbs: z.number().min(1).max(300),
  ageYears: z.number().min(0).max(30),
  weeksSinceLastGroom: z.number().min(0).max(104),
  brushFrequency: BrushFrequencySchema,
  imageDataUrl: imageDataUrl(IMAGE_LIMITS.coatPhotoChars, ["jpeg", "png", "webp"]).optional(),
});

export const DetectBreedRequestSchema = z.object({
  imageDataUrl: imageDataUrl(IMAGE_LIMITS.breedCopyChars, ["jpeg", "png", "webp"]),
});

export const VerifyVaccineRequestSchema = z.object({
  imageDataUrl: imageDataUrl(IMAGE_LIMITS.vaccineDocChars, ["jpeg", "png", "webp"]).optional(),
});

/** Model output for the coat check, validated before use (providerUsed is added by the server). */
export const CoatAssessmentCoreSchema = z
  .object({
    detectedBreed: text(120, 1),
    coatType: z.enum(["curly", "long_silky", "double_coat", "short_smooth", "wire"]),
    mattingRisk: z.enum(["low", "moderate", "high"]),
    mattingZones: z.array(text(80, 1)).max(8),
    estimatedMinutes: z.number().min(0).max(600),
    extraDematMinutes: z.number().min(0).max(240),
    estimatedPriceMinCAD: z.number().min(0).max(5000),
    estimatedPriceMaxCAD: z.number().min(0).max(5000),
    shaveDownWarningRequired: z.boolean(),
    summary: LocalizedTextSchema,
    groomerActionNote: LocalizedTextSchema,
  })
  .refine((a) => a.estimatedPriceMaxCAD >= a.estimatedPriceMinCAD, {
    message: "Price range is reversed",
  });

/** Model output for vaccine OCR (providerUsed is added by the server). */
export const VaccineModelOutputSchema = VaccineClaimSchema.omit({ providerUsed: true });
