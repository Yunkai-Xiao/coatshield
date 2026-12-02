// The signed agreement, built the same way by the intake page (what the owner reads and accepts) and
// by the server (what it checks the page's copy against and stores). No zod, no React: the intake
// page imports this file. Relative imports only, so the browser tests can import it too.
//
// Any change to the output for the same input (the template wording in src/lib/waiver-template.ts,
// `intake.noShowFeeValue` in src/lib/i18n.ts, or the arguments below) must bump AGREEMENT_VERSION.
// tests/unit/shared/agreement.test.ts fails otherwise.
import { BREED_OPTIONS } from "../lib/breeds";
import { fmt, UI } from "../lib/i18n";
import type { Locale, SalonConfig } from "../lib/types";
import { generateSalonWaiverDocument } from "../lib/waiver-template";
import { seniorClauseApplies } from "./intake-rules";

export const AGREEMENT_VERSION = "gs-waiver-2026-12-02";

/** Upper bound for the agreement text a client may send (the real text is ~3–4 KB). */
export const AGREEMENT_MAX_CHARS = 12_000;

export type AgreementPolicy = Pick<
  SalonConfig,
  | "name"
  | "city"
  | "cancellationHours"
  | "noShowFeePercent"
  | "dematRatePer15Min"
  | "threeStrikeMattingRule"
>;

export interface AgreementInput {
  salon: AgreementPolicy;
  locale: Locale;
  petName: string;
  /** The breed's English catalog label (what the intake sends as `petBreed`). */
  petBreedEn: string;
  ownerName: string;
  isSenior: boolean;
  petAgeYears: number;
}

export interface BuiltAgreement {
  version: string;
  locale: Locale;
  text: string;
  /**
   * The text without the header line (pet and owner names): it changes exactly when a clause, a
   * number or the language changes, which is when consent must be given again.
   */
  clauseKey: string;
}

export function buildAgreement(input: AgreementInput): BuiltAgreement {
  const { salon, locale } = input;
  const breed = BREED_OPTIONS.find((b) => b.label.en === input.petBreedEn);
  const clauses = {
    locale,
    salonName: salon.name,
    city: salon.city,
    cancelHours: salon.cancellationHours,
    noShowFee: fmt(UI[locale].intake.noShowFeeValue, { percent: salon.noShowFeePercent }),
    dematFee: salon.dematRatePer15Min,
    threeStrike: salon.threeStrikeMattingRule,
    seniorClause: seniorClauseApplies({ isSenior: input.isSenior, petAgeYears: input.petAgeYears }),
    doubleCoat: breed?.coatGroup === "double_coat",
    latePickup: true,
  };
  const ownerName = input.ownerName.trim();
  const text = generateSalonWaiverDocument({
    ...clauses,
    petName: input.petName.trim(),
    petBreed: breed ? breed.label[locale] : input.petBreedEn,
    ownerName: ownerName || undefined,
  });
  return { version: AGREEMENT_VERSION, locale, text, clauseKey: generateSalonWaiverDocument(clauses) };
}
