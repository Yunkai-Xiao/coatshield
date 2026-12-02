import { describe, expect, test } from "vitest";
import {
  ConfirmRequestSchema,
  CreateIntakeRequestSchema,
  IMAGE_LIMITS,
  imageDataUrl,
  IntakeIdSchema,
  IsoDateSchema,
  PasswordSignInRequestSchema,
  PatchIntakeRequestSchema,
  SalonPolicyUpdateSchema,
  SignInEmailRequestSchema,
} from "@/shared/schemas";
import { AGREEMENT_MAX_CHARS } from "@/shared/agreement";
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
    // Half of a surrogate pair (Postgres cannot store it): nested, leading, and a reversed pair.
    [
      "a lone high surrogate in a nested field",
      { temperament: { ...(validIntakeBody().temperament as object), medicalNotes: "Paw \uD83D" } },
    ],
    ["a lone low surrogate in ownerName", { ownerName: "\uDC36 Owner" }],
    [
      "a reversed surrogate pair in a style note",
      { styleSpec: { ...(validIntakeBody().styleSpec as object), customNotes: "x\uDC36\uD83Dy" } },
    ],
    ["a JPEG signature", { waiver: { ...(validIntakeBody().waiver as object), signatureDataUrl: SMALL_JPEG } }],
    [
      "acceptedMattingClause: false",
      { waiver: { ...(validIntakeBody().waiver as object), acceptedMattingClause: false } },
    ],
    // The senior clause (A4): a pet marked senior, or 9+, cannot be sent without it.
    ["a 9-year-old without the senior clause", { petAgeYears: 9 }],
    [
      "a young pet marked senior without the senior clause",
      { temperament: { ...(validIntakeBody().temperament as object), isSenior: true } },
    ],
  ])("rejects %s", (_name, overrides) => {
    expect(CreateIntakeRequestSchema.safeParse(validIntakeBody(overrides)).success).toBe(false);
  });

  // U9: the waiver union, the exact agreement text and the dropped client fields (A2, F1).
  const waiverWith = (changes: Record<string, unknown>, drop: string[] = []) => {
    const body = validIntakeBody();
    const waiver = { ...(body.waiver as Record<string, unknown>), ...changes };
    for (const key of drop) delete waiver[key];
    return { ...body, waiver };
  };
  const text = () => (validIntakeBody().waiver as { agreementText: string }).agreementText;

  test.each([
    ["a typed signature with a PNG", waiverWith({ signatureMethod: "typed" })],
    ["a drawn signature without an image", waiverWith({}, ["signatureDataUrl"])],
    ["no signatureMethod", waiverWith({}, ["signatureMethod"])],
    ["an unknown signatureMethod", waiverWith({ signatureMethod: "stamped" })],
    ["no agreementText", waiverWith({}, ["agreementText"])],
    ["an empty agreementText", waiverWith({ agreementText: "" })],
    ["an agreementText over the limit", waiverWith({ agreementText: "x".repeat(AGREEMENT_MAX_CHARS + 1) })],
    ["an agreementText with a lone surrogate", waiverWith({ agreementText: "Terms \uD83D" })],
    ["an agreementText with a control character", waiverWith({ agreementText: "Terms\u0007" })],
    ["no agreementVersion", waiverWith({}, ["agreementVersion"])],
  ])("rejects %s", (_name, body) => {
    const result = CreateIntakeRequestSchema.safeParse(body);
    expect(result.success).toBe(false);
    expect(result.error?.issues.some((i) => i.path[0] === "waiver")).toBe(true);
  });

  test("a typed signature needs no image; the agreement text is kept exactly as sent", () => {
    const typed = CreateIntakeRequestSchema.parse(waiverWith({ signatureMethod: "typed" }, ["signatureDataUrl"]));
    expect(typed.waiver.signatureMethod).toBe("typed");
    const padded = "  " + text() + "\n ";
    const parsed = CreateIntakeRequestSchema.parse(waiverWith({ agreementText: padded }));
    expect(parsed.waiver.agreementText).toBe(padded);
  });

  test("a parsed body has no vaccine and no waiver.signedByName, even when they were sent", () => {
    const body = validIntakeBody();
    expect(body).toHaveProperty("vaccine");
    expect(body.waiver).toHaveProperty("signedByName");
    const parsed = CreateIntakeRequestSchema.parse(body);
    expect(parsed).not.toHaveProperty("vaccine");
    expect(parsed.waiver).not.toHaveProperty("signedByName");
  });

  test.each([
    ["vv-" + "0123456789abcdef".repeat(2), true],
    ["vv-123", false],
    ["vv-" + "0123456789ABCDEF".repeat(2), false],
    ["__proto__", false],
    ["vv-" + "a".repeat(33), false],
  ])("vaccineVerificationId %j accepted: %s", (id, ok) => {
    expect(CreateIntakeRequestSchema.safeParse(validIntakeBody({ vaccineVerificationId: id })).success).toBe(ok);
  });

  test("accepts a 10-year-old with the senior clause, and a young pet without it", () => {
    const waiver = { ...(validIntakeBody().waiver as object), acceptedSeniorClause: true };
    expect(CreateIntakeRequestSchema.safeParse(validIntakeBody({ petAgeYears: 10, waiver })).success).toBe(true);
    expect(CreateIntakeRequestSchema.safeParse(validIntakeBody({ petAgeYears: 8 })).success).toBe(true);
  });
});

test("well-formed emoji and CJK text are accepted", () => {
  const temperament = { ...(validIntakeBody().temperament as object), medicalNotes: "🐾 ok" };
  const body = validIntakeBody({ ownerName: "小林 🐶", temperament });
  expect(CreateIntakeRequestSchema.safeParse(body).success).toBe(true);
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

describe("auth schemas", () => {
  test("email is trimmed and lower-cased", () => {
    expect(SignInEmailRequestSchema.parse({ email: "  Groomer@Example.TEST " })).toEqual({
      email: "groomer@example.test",
    });
  });

  test.each([
    [{ email: "not-an-email" }],
    [{ email: "a@b" }],
    [{ email: `${"a".repeat(250)}@example.test` }],
    [{ email: "a@example.test", extra: 1 }],
    [{ email: "a@example.test", next: "x".repeat(1025) }],
    [{}],
  ])("sign-in email refuses %j", (body) => {
    expect(SignInEmailRequestSchema.safeParse(body).success).toBe(false);
  });

  test("sign-in email accepts a long next (safeNextPath decides)", () => {
    expect(SignInEmailRequestSchema.safeParse({ email: "a@example.test", next: "/dashboard?" + "x".repeat(300) }).success).toBe(true);
  });

  test("confirm takes an email and a 6-digit code", () => {
    expect(ConfirmRequestSchema.safeParse({ email: "a@example.test", code: "012345" }).success).toBe(true);
  });

  test.each([
    [{ tokenHash: "ab".repeat(28) }],
    [{ email: "a@example.test", code: "123456", tokenHash: "ab".repeat(28) }],
    [{ email: "a@example.test", code: "12345" }],
    [{ email: "a@example.test", code: "1234567" }],
    [{ email: "a@example.test", code: "12a456" }],
    [{ code: "123456" }],
  ])("confirm refuses %j", (body) => {
    expect(ConfirmRequestSchema.safeParse(body).success).toBe(false);
  });

  test("password sign-in takes an email and a password; the email is trimmed and lower-cased", () => {
    const parsed = PasswordSignInRequestSchema.safeParse({ email: "  TL@Example.Test ", password: " pw " });
    expect(parsed.success && parsed.data).toEqual({ email: "tl@example.test", password: " pw " });
    expect(PasswordSignInRequestSchema.safeParse({ email: "a@example.test", password: "x", next: "/dashboard" }).success).toBe(true);
  });

  test.each([
    [{ email: "a@example.test" }],
    [{ email: "a@example.test", password: "" }],
    [{ email: "a@example.test", password: "x".repeat(257) }],
    [{ email: "not-an-email", password: "x" }],
    [{ email: "a@example.test", password: "x", extra: 1 }],
  ])("password sign-in refuses %j", (body) => {
    expect(PasswordSignInRequestSchema.safeParse(body).success).toBe(false);
  });
});
