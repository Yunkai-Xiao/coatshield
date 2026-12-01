import { z } from "zod";
import { text } from "./common";

/**
 * The salon policy fields a visitor may change (stored as that visitor's overrides only).
 * Everything else on SalonConfig (slug, currency, languages, address, phone) is server-owned.
 */
export const SalonPolicyUpdateSchema = z
  .object({
    name: text(80, 1).optional(),
    city: text(120, 1).optional(),
    dematRatePer15Min: z.number().min(0).max(200).optional(),
    cancellationHours: z.number().min(0).max(168).optional(),
    noShowFeePercent: z.number().min(0).max(100).optional(),
    seniorSurcharge: z.number().min(0).max(200).optional(),
    threeStrikeMattingRule: z.boolean().optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), {
    message: "Provide at least one policy field",
  });

export type SalonPolicyUpdate = z.infer<typeof SalonPolicyUpdateSchema>;

/** The only salon fields a visitor's policy update may store. */
export const SALON_POLICY_FIELDS = [
  "name",
  "city",
  "dematRatePer15Min",
  "cancellationHours",
  "noShowFeePercent",
  "seniorSurcharge",
  "threeStrikeMattingRule",
] as const satisfies readonly (keyof SalonPolicyUpdate)[];

/**
 * The defined policy fields of `patch`, and nothing else. Storage and services use this instead
 * of spreading the object, so a SalonConfig-shaped value can never overwrite `slug` or `currency`.
 */
export function pickPolicyFields(patch: SalonPolicyUpdate): SalonPolicyUpdate {
  const picked: Record<string, unknown> = {};
  for (const key of SALON_POLICY_FIELDS) {
    if (patch[key] !== undefined) picked[key] = patch[key];
  }
  return picked as SalonPolicyUpdate;
}
