import { describe, expect, test } from "vitest";
import { normalizeVaccine, type VaccineClaim } from "@/shared/schemas";

const TODAY = new Date("2026-12-01T15:30:00Z");
// today + 30 days (start of day, UTC)
const THRESHOLD = "2026-12-31";

function claim(overrides: Partial<VaccineClaim> = {}): VaccineClaim {
  return {
    status: "verified",
    clinicName: "Test Clinic",
    rabiesExpiry: "2030-01-01",
    dhppExpiry: "2030-01-01",
    bordetellaExpiry: "2030-01-01",
    confidence: 0.8,
    providerUsed: "openai",
    ...overrides,
  };
}

describe("normalizeVaccine", () => {
  test("no claim is missing, with the given provider", () => {
    expect(normalizeVaccine(undefined, "gemini", TODAY)).toEqual({
      status: "missing",
      clinicName: "",
      rabiesExpiry: "",
      dhppExpiry: "",
      bordetellaExpiry: "",
      confidence: 0,
      providerUsed: "gemini",
    });
  });

  test.each([
    ["rabiesExpiry", ""],
    ["dhppExpiry", ""],
    ["bordetellaExpiry", "2026-02-30"],
    ["rabiesExpiry", "not-a-date"],
  ] as const)("%s = %j is missing", (field, value) => {
    const result = normalizeVaccine(claim({ [field]: value }), "demo", TODAY);
    expect(result.status).toBe("missing");
    expect(result.clinicName).toBe("");
  });

  test("an earliest date before today + 30 days is expiring_soon", () => {
    const result = normalizeVaccine(claim({ dhppExpiry: "2026-12-30" }), "demo", TODAY);
    expect(result.status).toBe("expiring_soon");
  });

  test("an expired date is expiring_soon (the claim's own status is ignored)", () => {
    const result = normalizeVaccine(claim({ rabiesExpiry: "2020-01-01" }), "demo", TODAY);
    expect(result.status).toBe("expiring_soon");
  });

  test("an earliest date of exactly today + 30 days is verified", () => {
    const result = normalizeVaccine(claim({ bordetellaExpiry: THRESHOLD }), "demo", TODAY);
    expect(result.status).toBe("verified");
  });

  test("the claim's status and providerUsed are ignored", () => {
    const result = normalizeVaccine(
      claim({ status: "missing", providerUsed: "anthropic" }),
      "demo",
      TODAY
    );
    expect(result).toEqual({
      status: "verified",
      clinicName: "Test Clinic",
      rabiesExpiry: "2030-01-01",
      dhppExpiry: "2030-01-01",
      bordetellaExpiry: "2030-01-01",
      confidence: 0.8,
      providerUsed: "demo",
    });
  });
});
