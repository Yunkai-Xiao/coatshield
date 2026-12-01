import { describe, expect, test } from "vitest";
import {
  CreateIntakeRequestSchema,
  IMAGE_LIMITS,
  imageDataUrl,
  IntakeIdSchema,
  IsoDateSchema,
  PatchIntakeRequestSchema,
  SalonPolicyUpdateSchema,
} from "@/shared/schemas";
import { SMALL_JPEG, validIntakeBody } from "../../helpers/fixtures";

describe("CreateIntakeRequestSchema", () => {
  test("accepts the fixture and drops the client's assessment and salonSlug", () => {
    const result = CreateIntakeRequestSchema.safeParse(validIntakeBody());
    expect(result.success).toBe(true);
    expect(result.data).not.toHaveProperty("assessment");
    expect(result.data).not.toHaveProperty("salonSlug");
  });

  test.each([
    ["an unknown breed", { petBreed: "Dragon" }],
    ["a control character in ownerName", { ownerName: "Bad\u0007Name" }],
    ["a JPEG signature", { waiver: { ...(validIntakeBody().waiver as object), signatureDataUrl: SMALL_JPEG } }],
    [
      "acceptedMattingClause: false",
      { waiver: { ...(validIntakeBody().waiver as object), acceptedMattingClause: false } },
    ],
  ])("rejects %s", (_name, overrides) => {
    expect(CreateIntakeRequestSchema.safeParse(validIntakeBody(overrides)).success).toBe(false);
  });
});

describe("PatchIntakeRequestSchema", () => {
  test("rejects {} and an ownerName-only patch", () => {
    expect(PatchIntakeRequestSchema.safeParse({}).success).toBe(false);
    expect(PatchIntakeRequestSchema.safeParse({ ownerName: "x" }).success).toBe(false);
  });

  test("accepts a status", () => {
    expect(PatchIntakeRequestSchema.safeParse({ status: "approved" }).success).toBe(true);
  });
});

describe("IntakeIdSchema", () => {
  test("accepts cs-101, rejects __proto__", () => {
    expect(IntakeIdSchema.safeParse("cs-101").success).toBe(true);
    expect(IntakeIdSchema.safeParse("__proto__").success).toBe(false);
  });
});

describe("SalonPolicyUpdateSchema", () => {
  test("rejects {} and a negative rate", () => {
    expect(SalonPolicyUpdateSchema.safeParse({}).success).toBe(false);
    expect(SalonPolicyUpdateSchema.safeParse({ dematRatePer15Min: -5 }).success).toBe(false);
  });

  test("drops slug", () => {
    const result = SalonPolicyUpdateSchema.safeParse({ dematRatePer15Min: 30, slug: "evil" });
    expect(result.success).toBe(true);
    expect(result.data).toEqual({ dematRatePer15Min: 30 });
  });
});

describe("imageDataUrl", () => {
  const schema = imageDataUrl(100, ["jpeg"]);

  test("enforces the mime type", () => {
    expect(schema.safeParse("data:image/jpeg;base64,AAAA").success).toBe(true);
    expect(schema.safeParse("data:image/png;base64,AAAA").success).toBe(false);
    expect(schema.safeParse("data:text/html;base64,AAAA").success).toBe(false);
  });

  test("enforces the length", () => {
    expect(schema.safeParse("data:image/jpeg;base64," + "A".repeat(200)).success).toBe(false);
  });

  test("the configured limits are the documented ones", () => {
    expect(IMAGE_LIMITS.signatureChars).toBe(300_000);
  });
});

describe("IsoDateSchema", () => {
  test("rejects 2026-02-30 and accepts 2028-02-29", () => {
    expect(IsoDateSchema.safeParse("2026-02-30").success).toBe(false);
    expect(IsoDateSchema.safeParse("2028-02-29").success).toBe(true);
  });
});
