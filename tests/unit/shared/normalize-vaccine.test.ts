import { describe, expect, test } from "vitest";
import { isIsoDate, isPastDate, vaccineStatusOn } from "@/shared/intake-rules";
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

  test("an expired date is expired (the claim's own status is ignored)", () => {
    const result = normalizeVaccine(claim({ rabiesExpiry: "2020-01-01" }), "demo", TODAY);
    expect(result.status).toBe("expired");
    expect(result.rabiesExpiry).toBe("2020-01-01");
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

describe("vaccineStatusOn (F1: one rule for the server, the intake and the desk)", () => {
  const dates = (earliest: string) => ({
    rabiesExpiry: "2030-01-01",
    dhppExpiry: earliest,
    bordetellaExpiry: "2030-01-01",
  });

  test.each([
    ["U1 yesterday", "2026-11-30", "expired"],
    ["U2 today", "2026-12-01", "expiring_soon"],
    ["U3 today + 29 days", "2026-12-30", "expiring_soon"],
    ["U4 today + 30 days", "2026-12-31", "verified"],
    ["long ago", "2019-05-05", "expired"],
  ] as const)("%s (%s) is %s", (_label, date, expected) => {
    expect(vaccineStatusOn(dates(date), TODAY)).toBe(expected);
  });

  test("U5 one empty date is missing; U6 an impossible date is missing", () => {
    expect(vaccineStatusOn(dates(""), TODAY)).toBe("missing");
    expect(vaccineStatusOn(dates("2026-02-30"), TODAY)).toBe("missing");
    expect(vaccineStatusOn(dates("26-1-1"), TODAY)).toBe("missing");
  });

  test("U7 isPastDate turns at the UTC day boundary", () => {
    expect(isPastDate("2026-11-30", new Date("2026-11-30T23:59:59.999Z"))).toBe(false);
    expect(isPastDate("2026-11-30", new Date("2026-12-01T00:00:00.000Z"))).toBe(true);
    expect(isPastDate("not-a-date", new Date("2030-01-01T00:00:00Z"))).toBe(false);
    expect(isIsoDate("2024-02-29")).toBe(true);
    expect(isIsoDate("2025-02-29")).toBe(false);
  });
});
