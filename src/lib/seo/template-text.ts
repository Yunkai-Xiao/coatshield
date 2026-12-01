// Build-time text for the template pages, produced by the same generator the intake uses.
import type { Locale } from "@/lib/types";
import { generateSalonWaiverDocument } from "@/lib/waiver-template";

export type ClauseKey = "matting" | "cancellation" | "senior" | "doubleCoat";

/** Bracketed placeholders shown in the public templates (never real salon data). */
export const PLACEHOLDERS: Record<Locale, { salonName: string; city: string; noShowFee: string }> = {
  en: { salonName: "[Your Salon Name]", city: "[City]", noShowFee: "50% of the booked service price" },
  zh: { salonName: "【您的店名】", city: "【城市】", noShowFee: "预约服务价格的50%" },
  ja: { salonName: "【サロン名】", city: "【所在地】", noShowFee: "ご予約料金の50%" },
  ko: { salonName: "[매장명]", city: "[지역]", noShowFee: "예약 서비스 금액의 50%" },
};

const FIXED = { cancelHours: 48, dematFee: 15 } as const;

function generate(locale: Locale, includeSignatureFooter: boolean): string {
  const p = PLACEHOLDERS[locale];
  return generateSalonWaiverDocument({
    locale,
    salonName: p.salonName,
    city: p.city,
    cancelHours: FIXED.cancelHours,
    noShowFee: p.noShowFee,
    dematFee: FIXED.dematFee,
    threeStrike: true,
    seniorClause: true,
    doubleCoat: true,
    latePickup: true,
    includeSignatureFooter,
  });
}

/** The complete agreement with every clause and a signature line. */
export function fullAgreement(locale: Locale): string {
  return generate(locale, true);
}

const CLAUSE_BY_NUMBER: Record<string, ClauseKey> = {
  "1": "matting",
  "2": "cancellation",
  "3": "senior",
  "4": "doubleCoat",
};

/**
 * One numbered clause of the agreement. Throws (failing the build) if the generator's
 * structure changes, so a wording change can never publish the wrong clause.
 */
export function clause(locale: Locale, key: ClauseKey): { heading: string; body: string } {
  const chunks = generate(locale, false).split(/\n\n(?=\d\. )/).slice(1);
  const numbers = chunks.map((c) => c.slice(0, 1));
  if (numbers.join(",") !== "1,2,3,4") {
    throw new Error(
      `waiver-template structure changed for "${locale}": expected clauses 1..4, got [${numbers.join(",")}]`
    );
  }
  const found = chunks.find((c) => CLAUSE_BY_NUMBER[c.slice(0, 1)] === key);
  if (!found) throw new Error(`Clause "${key}" not found for "${locale}"`);
  const [first, ...rest] = found.split("\n");
  return { heading: first.replace(/^\d\.\s+/, ""), body: rest.join("\n").trim() };
}
