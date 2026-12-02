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
