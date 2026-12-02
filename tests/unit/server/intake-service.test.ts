import { describe, expect, test } from "vitest";
import type { IntakeRecord, MattingRisk } from "@/lib/types";
import { HttpError } from "@/server/errors";
import { createMemoryRepos } from "@/server/repos/memory";
import type { Repos } from "@/server/repos/types";
import { createIntakeService, deriveIntakeStatus } from "@/server/services/intakes";
import { CreateIntakeRequestSchema, type CreateIntakeRequest } from "@/shared/schemas";
import { createFakeAi, fakeSession, type FakeAiOptions } from "../../helpers/fake-ai";
import { makeIntakeRecord, PNG_1X1, SMALL_JPEG, TEST_SALON, validIntakeBody } from "../../helpers/fixtures";

const NOW = new Date("2026-12-01T18:00:00.000Z");

function input(overrides: Record<string, unknown> = {}): CreateIntakeRequest {
  return CreateIntakeRequestSchema.parse(validIntakeBody(overrides));
}

function setup(aiOptions: FakeAiOptions = {}, seedIntakes: IntakeRecord[] = []) {
  const log: string[] = [];
  const repos: Repos = createMemoryRepos({ salon: TEST_SALON, seedIntakes });
  const ai = createFakeAi({ log, ...aiOptions });
  let n = 0;
  const service = createIntakeService({
    repos,
    ai,
    now: () => NOW,
    newId: () => `cs-fixed${++n}`,
  });
  return { repos, ai, service, log };
}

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
    await service.create(fakeSession("a"), input());
    await service.create(fakeSession("a"), input({ coatPhotoUrl: SMALL_JPEG }));
    const coatCalls = ai.calls.filter((c) => c.method === "analyzeCoat").map((c) => c.args[0]);
    expect(coatCalls[0]).toMatchObject({ dematRatePer15Min: 55, imageDataUrl: undefined });
    expect(coatCalls[1]).toMatchObject({ dematRatePer15Min: 55, imageDataUrl: SMALL_JPEG });
  });

  test("vaccine: no claim is missing; a demo claim stays demo; otherwise the active provider", async () => {
    const { service, ai } = setup({ provider: "gemini" });
    const none = await service.create(fakeSession(null), input({ vaccine: undefined }));
    expect(none.vaccine.status).toBe("missing");
    expect(none.vaccine.providerUsed).toBe("gemini");

    const demoClaim = (validIntakeBody().vaccine as Record<string, unknown>);
    const demo = await service.create(
      fakeSession(null),
      input({ vaccine: { ...demoClaim, providerUsed: "demo", rabiesExpiry: "2030-01-01" } })
    );
    expect(demo.vaccine.providerUsed).toBe("demo");
    expect(demo.vaccine.status).toBe("verified");

    const other = await service.create(fakeSession(null), input());
    expect(other.vaccine.providerUsed).toBe("gemini");
    expect(other.vaccine.status).toBe("expiring_soon");
    expect(ai.provider).toBe("gemini");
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

  test("the signature and owner fields are stored as sent", async () => {
    const { service } = setup();
    const record = await service.create(fakeSession(null), input());
    expect(record.waiver.signatureDataUrl).toBe(PNG_1X1);
    expect(record.ownerName).toBe("Test Visitor A");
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
