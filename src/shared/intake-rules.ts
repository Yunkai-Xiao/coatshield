// Intake rules shared by the browser and the server. No zod here: the intake page imports this file,
// and the schemas (src/shared/schemas) would pull the validator into the client bundle.

/** Age from which the senior clause is part of the agreement even if "senior" was not ticked. */
export const SENIOR_AGE_YEARS = 9;

/**
 * The one rule for the senior comfort clause (A4), shared by the intake (shows and requires the box),
 * the API (rejects a senior pet without it) and the desk (prints the clause in the signed copy).
 */
export function seniorClauseApplies(pet: { isSenior: boolean; petAgeYears: number }): boolean {
  return pet.isSenior || pet.petAgeYears >= SENIOR_AGE_YEARS;
}

export type VaccineStatus = "verified" | "expiring_soon" | "expired" | "missing";

/** A record whose earliest date falls within this many days of today is "expiring soon". */
export const VACCINE_EXPIRING_WINDOW_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

/** A real calendar date in `YYYY-MM-DD` form (the same test as `IsoDateSchema`). */
export function isIsoDate(v: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

function startOfUtcDay(today: Date): number {
  return Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
}

/** A real date before the start of `today` (UTC). A date equal to today has not passed. */
export function isPastDate(date: string, today: Date): boolean {
  return isIsoDate(date) && Date.parse(`${date}T00:00:00Z`) < startOfUtcDay(today);
}

/**
 * The one vaccine status rule (F1), used by the server when it stores a record and by the intake
 * and the desk when they show one for today's date: a missing or impossible date → `missing`; the
 * earliest date already passed → `expired`; within 30 days → `expiring_soon`; else `verified`.
 */
export function vaccineStatusOn(
  dates: { rabiesExpiry: string; dhppExpiry: string; bordetellaExpiry: string },
  today: Date
): VaccineStatus {
  const all = [dates.rabiesExpiry, dates.dhppExpiry, dates.bordetellaExpiry];
  if (all.some((d) => !d || !isIsoDate(d))) return "missing";
  const start = startOfUtcDay(today);
  const earliest = Math.min(...all.map((d) => Date.parse(`${d}T00:00:00Z`)));
  if (earliest < start) return "expired";
  if (earliest < start + VACCINE_EXPIRING_WINDOW_DAYS * DAY_MS) return "expiring_soon";
  return "verified";
}
