import { z } from "zod";
import { BREED_OPTIONS } from "@/lib/breeds";

/** Maximum request body size per route, in bytes. Enforced while streaming (see src/server/http.ts). */
export const BODY_LIMITS = {
  intakeCreate: 1_200_000,
  analyzeCoat: 750_000,
  verifyVaccine: 950_000,
  detectBreed: 320_000,
  intakePatch: 2_048,
  salonUpdate: 4_096,
  auth: 2_048,
} as const;

/** Maximum length, in characters, of each image data URL field. */
export const IMAGE_LIMITS = {
  coatPhotoChars: 700_000,
  signatureChars: 300_000,
  vaccineDocChars: 900_000,
  breedCopyChars: 300_000,
} as const;

// Control characters other than tab (\u0009) and newline (\u000A).
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

// Half of a UTF-16 surrogate pair on its own: not a Unicode character, so it cannot be stored as
// UTF-8 (Postgres rejects it in text and jsonb). Every store must refuse the same input.
const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

/**
 * Trimmed, length-bounded text without control characters (tab and newline allowed) and without
 * ill-formed Unicode (lone surrogates).
 */
export function text(max: number, min = 0) {
  return z
    .string()
    .trim()
    .min(min)
    .max(max)
    .refine((v) => !CONTROL_CHARS.test(v), { message: "Contains control characters" })
    .refine((v) => !LONE_SURROGATE.test(v), { message: "Contains invalid characters" });
}

/**
 * Text that must arrive exactly as sent (not trimmed): 1..max characters, without control
 * characters (tab and newline allowed) and without lone surrogates.
 */
export function exactText(max: number) {
  return z
    .string()
    .min(1)
    .max(max)
    .refine((v) => !CONTROL_CHARS.test(v), { message: "Contains control characters" })
    .refine((v) => !LONE_SURROGATE.test(v), { message: "Contains invalid characters" });
}

type ImageMime = "jpeg" | "png" | "webp";

/** A base64 `data:image/...` URL of one of the given types, at most `maxChars` long. */
export function imageDataUrl(maxChars: number, mimes: readonly ImageMime[]) {
  const pattern = new RegExp(`^data:image/(${mimes.join("|")});base64,[A-Za-z0-9+/]+={0,2}$`);
  return z
    .string()
    .max(maxChars)
    .refine((v) => pattern.test(v), { message: `Must be a base64 data URL (${mimes.join(", ")})` });
}

export const LocaleSchema = z.enum(["en", "zh", "ja", "ko"]);

export const LocalizedTextSchema = z.object({
  en: text(2000, 1),
  zh: text(2000, 1),
  ja: text(2000, 1),
  ko: text(2000, 1),
});

/** A real calendar date in `YYYY-MM-DD` form. */
export const IsoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(
    (v) => {
      const d = new Date(`${v}T00:00:00Z`);
      return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
    },
    { message: "Not a real date" }
  );

/** The English label of a known breed option (what the intake client sends). */
export const BreedLabelSchema = text(80, 1).refine(
  (v) => BREED_OPTIONS.some((b) => b.label.en === v),
  { message: "Unknown breed" }
);

export const BrushFrequencySchema = z.enum(["daily", "weekly", "rarely"]);
