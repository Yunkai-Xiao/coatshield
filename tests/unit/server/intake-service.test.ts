import { createHash } from "node:crypto";
import { describe, expect, test } from "vitest";
import type { IntakeRecord, MattingRisk, SalonConfig } from "@/lib/types";
import { HttpError } from "@/server/errors";
import { createMemoryRepos } from "@/server/repos/memory";
import type { Repos, VaccineVerification } from "@/server/repos/types";
import { createIntakeService, deriveIntakeStatus } from "@/server/services/intakes";
import { AGREEMENT_VERSION, buildAgreement } from "@/shared/agreement";
import { CreateIntakeRequestSchema, type CreateIntakeRequest } from "@/shared/schemas";
import { createFakeAi, fakeSession, type FakeAiOptions } from "../../helpers/fake-ai";
import {
  agreementFor,
  makeIntakeRecord,
  PNG_1X1,
  SMALL_JPEG,
  TEST_SALON,
  validIntakeBody,
} from "../../helpers/fixtures";

const NOW = new Date("2026-12-01T18:00:00.000Z");
const HOUR = 60 * 60 * 1000;

function body(overrides: Record<string, unknown> = {}, salon: SalonConfig = TEST_SALON) {
  return validIntakeBody(overrides, salon);
}

function input(overrides: Record<string, unknown> = {}, salon: SalonConfig = TEST_SALON): CreateIntakeRequest {
  return CreateIntakeRequestSchema.parse(body(overrides, salon));
}

/** A parsed body whose waiver differs from what the fixture would compute. */
function withWaiver(waiver: Record<string, unknown>, overrides: Record<string, unknown> = {}) {
  const b = body(overrides);
  b.waiver = { ...(b.waiver as object), ...waiver };
  return CreateIntakeRequestSchema.parse(b);
}

function setup(aiOptions: FakeAiOptions = {}, seedIntakes: IntakeRecord[] = []) {
  const log: string[] = [];
  const repos: Repos = createMemoryRepos({ salon: TEST_SALON, seedIntakes });
  const ai = createFakeAi({ log, ...aiOptions });
  let clock = NOW;
  let n = 0;
  const service = createIntakeService({
    repos,
    ai,
    now: () => clock,
    newId: () => `cs-fixed${++n}`,
  });
  const setClock = (d: Date) => {
    clock = d;
  };
  return { repos, ai, service, log, setClock };
}

function verification(overrides: Partial<VaccineVerification> = {}): VaccineVerification {
  return {
    id: "vv-" + "1".repeat(32),
    issuedAt: new Date(NOW.getTime() - HOUR).toISOString(),
    expiresAt: new Date(NOW.getTime() + HOUR).toISOString(),
    result: {
      clinicName: "Server Clinic",
      rabiesExpiry: "2028-06-15",
      dhppExpiry: "2027-06-15",
      bordetellaExpiry: "2027-03-22",
      confidence: 0.91,
      providerUsed: "gemini",
    },
    ...overrides,
  };
}

const TAMPERED_VACCINE = {
  status: "verified",
  clinicName: "Liar Clinic",
  rabiesExpiry: "2099-01-01",
  dhppExpiry: "2099-01-01",
  bordetellaExpiry: "2099-01-01",
  confidence: 1,
  providerUsed: "anthropic",
};

const sha256 = (text: string) => createHash("sha256").update(text, "utf8").digest("hex");

const KEYS: (keyof IntakeRecord)[] = [
  "id", "salonSlug", "createdAt", "status", "clientLocale", "ownerName", "ownerPhone",
  "ownerEmail", "preferredDate", "petName", "petBreed", "petWeightLbs", "petAgeYears",
  "weeksSinceLastGroom", "brushFrequency", "coatPhotoUrl", "assessment", "temperament",
  "styleSpec", "vaccine", "waiver",
];

describe("deriveIntakeStatus", () => {
  test.each([
    [{ isSenior: true, isAnxious: false }, "low", "quiet_slot"],
    [{ isSenior: false, isAnxious: true }, "high", "quiet_slot"],
    [{ isSenior: false, isAnxious: false }, "high", "call_needed"],
    [{ isSenior: false, isAnxious: false }, "moderate", "pending"],
    [{ isSenior: false, isAnxious: false }, "low", "pending"],
  ] as const)("%j + %s → %s", (temperament, risk, expected) => {
    expect(deriveIntakeStatus(temperament, risk as MattingRisk)).toBe(expected);
  });
});

describe("intake service: create", () => {
  test("builds the record from the request and the server's own results", async () => {
    const { service, repos } = setup({ assessment: { mattingRisk: "moderate", estimatedPriceMinCAD: 777 } });
    const record = await service.create(fakeSession(null), input());

    expect(Object.keys(record).sort()).toEqual([...KEYS].sort());
    expect(record.id).toBe("cs-fixed1");
    expect(record.salonSlug).toBe(TEST_SALON.slug);
    expect(record.assessment.estimatedPriceMinCAD).toBe(777);
    expect(record.status).toBe("pending");
    expect(record.createdAt).toBe(NOW.toISOString());
    expect(record.waiver.signedAt).toBe(NOW.toISOString());
    expect(record.preferredDate).toBe("Next Available");
    expect(record.styleSpec.translatedNotes.en).toBe("en:");
    expect(record).not.toHaveProperty("salonSlug", "evil");

    const stored = await repos.intakes.list({ sandboxId: "sandbox-new" });
    expect(stored).toEqual([record]);
  });

  test("the AI receives the scope's demat rate and an image only for a data: photo", async () => {
    const { service, repos, ai } = setup();
    await repos.salons.updatePolicy({ sandboxId: "a" }, { dematRatePer15Min: 55 });
    const terms = { ...TEST_SALON, dematRatePer15Min: 55 };
    await service.create(fakeSession("a"), input({}, terms));
    await service.create(fakeSession("a"), input({ coatPhotoUrl: SMALL_JPEG }, terms));
    const coatCalls = ai.calls.filter((c) => c.method === "analyzeCoat").map((c) => c.args[0]);
    expect(coatCalls[0]).toMatchObject({ dematRatePer15Min: 55, imageDataUrl: undefined });
    expect(coatCalls[1]).toMatchObject({ dematRatePer15Min: 55, imageDataUrl: SMALL_JPEG });
  });

  test("ensure is called once, after both AI calls", async () => {
    const { service, log } = setup();
    await service.create(fakeSession(null, log), input());
    expect(log.filter((x) => x === "session.ensure")).toHaveLength(1);
    expect(log.indexOf("session.ensure")).toBeGreaterThan(log.indexOf("ai.analyzeCoat"));
    expect(log.indexOf("session.ensure")).toBeGreaterThan(log.indexOf("ai.translateNotes"));
    expect(log[log.length - 1]).toBe("session.ensure");
  });

  test("when the AI throws, no session is created and nothing is stored", async () => {
    const { service, repos, log } = setup({ analyzeError: new Error("provider down") });
    await expect(service.create(fakeSession(null, log), input())).rejects.toThrow("provider down");
    expect(log).not.toContain("session.ensure");
    expect(await repos.intakes.list({ sandboxId: "sandbox-new" })).toEqual([]);
  });

  test("status comes from the temperament and the server's assessment", async () => {
    const { service } = setup({ assessment: { mattingRisk: "high" } });
    const senior = await service.create(
      fakeSession(null),
      input({
        temperament: { ...(validIntakeBody().temperament as object), isSenior: true },
        // A senior pet's intake carries the senior clause (the schema requires it).
        waiver: { ...(validIntakeBody().waiver as object), acceptedSeniorClause: true },
      })
    );
    expect(senior.status).toBe("quiet_slot");
    expect((await service.create(fakeSession(null), input())).status).toBe("call_needed");
  });

  test("a drawn signature and the owner fields are stored as sent", async () => {
    const { service } = setup();
    const record = await service.create(fakeSession(null), input());
    expect(record.waiver.signatureDataUrl).toBe(PNG_1X1);
    expect(record.waiver.signatureMethod).toBe("drawn");
    expect(record.ownerName).toBe("Test Visitor A");
  });
});

describe("intake service: the signed agreement (A2)", () => {
  test("U10 stores the server's rebuild, its version, locale and SHA-256", async () => {
    const { service } = setup();
    const record = await service.create(fakeSession(null), input({ clientLocale: "ja" }));
    const expected = buildAgreement({
      salon: TEST_SALON,
      locale: "ja",
      petName: "Pixel",
      petBreedEn: "Goldendoodle",
      ownerName: "Test Visitor A",
      isSenior: false,
      petAgeYears: 3,
    }).text;
    expect(record.waiver.agreementText).toBe(expected);
    expect(record.waiver.agreementVersion).toBe(AGREEMENT_VERSION);
    expect(record.waiver.agreementLocale).toBe("ja");
    expect(record.waiver.agreementSha256).toBe(sha256(expected));
  });

  test("U11 a tampered agreement text is 409 agreement_changed: no AI call, no session, nothing stored", async () => {
    const { service, repos, ai, log } = setup();
    const original = (body().waiver as { agreementText: string }).agreementText;
    expect(original).toContain("48");
    const tampered = withWaiver({ agreementText: original.replaceAll("48", "4") });
    await expect(service.create(fakeSession(null, log), tampered)).rejects.toMatchObject({
      status: 409,
      code: "agreement_changed",
    });
    expect(ai.calls).toEqual([]);
    expect(log).not.toContain("session.ensure");
    expect(await repos.intakes.list({ sandboxId: "sandbox-new" })).toEqual([]);
  });

  test("U11b one extra space is a different agreement (the text is compared exactly)", async () => {
    const { service } = setup();
    const original = (body().waiver as { agreementText: string }).agreementText;
    await expect(
      service.create(fakeSession(null), withWaiver({ agreementText: original + " " }))
    ).rejects.toMatchObject({ code: "agreement_changed" });
  });

  test("U12 an agreement built for other salon terms is 409", async () => {
    const { service, repos } = setup();
    await repos.salons.updatePolicy({ sandboxId: "a" }, { cancellationHours: 24 });
    // The page still showed the 48-hour terms.
    await expect(service.create(fakeSession("a"), input())).rejects.toMatchObject({ code: "agreement_changed" });
    // Rebuilt with the new terms it is accepted, and the stored text has the new number.
    const record = await service.create(fakeSession("a"), input({}, { ...TEST_SALON, cancellationHours: 24 }));
    expect(record.waiver.agreementText).toContain("24");
  });

  test("U13 an agreement built for another pet is 409 (text for a non-senior, body says age 10)", async () => {
    const { service } = setup();
    const b = body();
    b.petAgeYears = 10;
    b.waiver = { ...(b.waiver as object), acceptedSeniorClause: true };
    await expect(service.create(fakeSession(null), CreateIntakeRequestSchema.parse(b))).rejects.toMatchObject({
      code: "agreement_changed",
    });
  });

  test("U14 another agreement version is 409", async () => {
    const { service } = setup();
    await expect(
      service.create(fakeSession(null), withWaiver({ agreementVersion: "gs-waiver-1999-01-01" }))
    ).rejects.toMatchObject({ code: "agreement_changed" });
  });

  test("U15 signedByName is the owner name, whatever the body's waiver says", async () => {
    const { service } = setup();
    const b = body({ ownerName: "Ada Owner" });
    expect((b.waiver as { signedByName: string }).signedByName).toBe("Mallory Liar");
    const record = await service.create(fakeSession(null), CreateIntakeRequestSchema.parse(b));
    expect(record.waiver.signedByName).toBe("Ada Owner");
    expect(record.waiver.agreementText).toContain("Ada Owner");
  });

  test("a senior consent for a pet the senior clause does not cover is stored as not accepted", async () => {
    const { service } = setup();
    const b = body();
    expect(b.petAgeYears).toBe(3);
    b.waiver = { ...(b.waiver as object), acceptedSeniorClause: true };
    const record = await service.create(fakeSession(null), CreateIntakeRequestSchema.parse(b));
    expect(record.waiver.agreementText).not.toMatch(/senior/i);
    expect(record.waiver.acceptedSeniorClause).toBe(false);
  });

  test("U16 a typed signature stores the method and no image", async () => {
    const { service } = setup();
    const b = body();
    const { signatureDataUrl: _drop, ...waiver } = b.waiver as Record<string, unknown>;
    void _drop;
    b.waiver = { ...waiver, signatureMethod: "typed" };
    const record = await service.create(fakeSession(null), CreateIntakeRequestSchema.parse(b));
    expect(record.waiver.signatureMethod).toBe("typed");
    expect(record.waiver.signatureDataUrl).toBe("");
    expect(record.waiver.signedByName).toBe("Test Visitor A");
  });
});

describe("intake service: vaccine verification (F1)", () => {
  test("U17 no verification id: the vaccine is missing, even with a vaccine object in the body", async () => {
    const { service } = setup({ provider: "gemini" });
    const record = await service.create(fakeSession(null), input({ vaccine: TAMPERED_VACCINE }));
    expect(record.vaccine).toEqual({
      status: "missing",
      clinicName: "",
      rabiesExpiry: "",
      dhppExpiry: "",
      bordetellaExpiry: "",
      confidence: 0,
      providerUsed: "gemini",
    });
  });

  test("U18 with a verification: dates, confidence and provider come from the server's record", async () => {
    const { service, repos } = setup({ provider: "demo" });
    const v = verification();
    await repos.vaccineVerifications.issue({ sandboxId: "a" }, v);
    const record = await service.create(
      fakeSession("a"),
      input({ vaccineVerificationId: v.id, vaccine: TAMPERED_VACCINE })
    );
    expect(record.vaccine).toEqual({
      status: "verified",
      ...v.result,
      verifiedAt: v.issuedAt,
      verificationId: v.id,
    });
  });

  test("U19 the status is computed at submission: past → expired, within 30 days → expiring_soon", async () => {
    const { service, repos } = setup();
    const past = verification({ id: "vv-" + "2".repeat(32), result: { ...verification().result, dhppExpiry: "2026-11-30" } });
    const soon = verification({ id: "vv-" + "3".repeat(32), result: { ...verification().result, rabiesExpiry: "2026-12-20" } });
    await repos.vaccineVerifications.issue({ sandboxId: "a" }, past);
    await repos.vaccineVerifications.issue({ sandboxId: "a" }, soon);
    const expired = await service.create(fakeSession("a"), input({ vaccineVerificationId: past.id }));
    const expiring = await service.create(fakeSession("a"), input({ vaccineVerificationId: soon.id }));
    expect(expired.vaccine.status).toBe("expired");
    expect(expired.vaccine.dhppExpiry).toBe("2026-11-30");
    expect(expiring.vaccine.status).toBe("expiring_soon");
  });

  test("U20 an unknown, expired, used or foreign verification is 409: no AI call, nothing stored", async () => {
    const { service, repos, ai, setClock } = setup();
    const own = verification();
    const foreign = verification({ id: "vv-" + "4".repeat(32) });
    const used = verification({ id: "vv-" + "5".repeat(32) });
    await repos.vaccineVerifications.issue({ sandboxId: "a" }, own);
    await repos.vaccineVerifications.issue({ sandboxId: "b" }, foreign);
    await repos.vaccineVerifications.issue({ sandboxId: "a" }, used);
    await service.create(fakeSession("a"), input({ vaccineVerificationId: used.id }));
    ai.calls.length = 0;
    const before = await repos.intakes.list({ sandboxId: "a" });

    const cases: [string, Date][] = [
      ["vv-" + "f".repeat(32), NOW], // unknown
      [foreign.id, NOW], // another visitor's
      [used.id, NOW], // already used
      [own.id, new Date(Date.parse(own.expiresAt) + 1)], // expired by the server's clock
    ];
    for (const [id, at] of cases) {
      setClock(at);
      await expect(service.create(fakeSession("a"), input({ vaccineVerificationId: id }))).rejects.toMatchObject({
        status: 409,
        code: "vaccine_verification_unavailable",
      });
    }
    expect(ai.calls).toEqual([]);
    expect(await repos.intakes.list({ sandboxId: "a" })).toEqual(before);
  });

  test("U21 a verification is used once: the second submission is 409 and the first card is unchanged", async () => {
    const { service, repos } = setup();
    const v = verification();
    await repos.vaccineVerifications.issue({ sandboxId: "a" }, v);
    const first = await service.create(fakeSession("a"), input({ vaccineVerificationId: v.id }));
    await expect(service.create(fakeSession("a"), input({ vaccineVerificationId: v.id }))).rejects.toMatchObject({
      code: "vaccine_verification_unavailable",
    });
    const cards = await repos.intakes.list({ sandboxId: "a" });
    expect(cards).toEqual([first]);
  });

  test("U22 when the AI throws after the checks, the verification is still usable", async () => {
    const failing = setup({ analyzeError: new Error("provider down") });
    const v = verification();
    await failing.repos.vaccineVerifications.issue({ sandboxId: "a" }, v);
    await expect(
      failing.service.create(fakeSession("a"), input({ vaccineVerificationId: v.id }))
    ).rejects.toThrow("provider down");
    expect(await failing.repos.vaccineVerifications.find({ sandboxId: "a" }, v.id, NOW)).not.toBeNull();
  });

  test("the fixture's agreement helper matches the service for the default body", () => {
    expect(agreementFor(body(), TEST_SALON).agreementText).toBe(
      (body().waiver as { agreementText: string }).agreementText
    );
  });
});

describe("intake service: patch and remove", () => {
  const seed = makeIntakeRecord({ id: "cs-seed1" });

  test("unknown and other scopes' ids are 404 without a session", async () => {
    const { service, repos } = setup({}, [seed]);
    await repos.intakes.add({ sandboxId: "b" }, makeIntakeRecord({ id: "cs-ofb" }));
    for (const id of ["cs-zzzz", "cs-ofb"]) {
      const log: string[] = [];
      await expect(service.patch(fakeSession("a", log), id, { status: "approved" })).rejects.toMatchObject({
        status: 404,
        code: "not_found",
      });
      await expect(service.remove(fakeSession(null, log), id)).rejects.toBeInstanceOf(HttpError);
      expect(log).not.toContain("session.ensure");
    }
  });

  test("patch updates a visible card in the caller's scope only", async () => {
    const { service, repos } = setup({}, [seed]);
    const updated = await service.patch(fakeSession("a"), "cs-seed1", {
      status: "approved",
      internalGroomerNote: "Quiet room",
    });
    expect(updated).toMatchObject({ id: "cs-seed1", status: "approved", internalGroomerNote: "Quiet room" });
    expect((await repos.intakes.list({ sandboxId: "b" }))[0].status).toBe("pending");
  });

  test("remove deletes a visible card in the caller's scope only", async () => {
    const { service, repos } = setup({}, [seed]);
    await service.remove(fakeSession("a"), "cs-seed1");
    expect(await repos.intakes.exists({ sandboxId: "a" }, "cs-seed1")).toBe(false);
    expect(await repos.intakes.exists({ sandboxId: "b" }, "cs-seed1")).toBe(true);
  });

  test("list returns the caller's view", async () => {
    const { service } = setup({}, [seed]);
    expect((await service.list(fakeSession(null))).map((i) => i.id)).toEqual(["cs-seed1"]);
  });
});
