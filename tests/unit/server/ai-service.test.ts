import { afterEach, describe, expect, test } from "vitest";
import { BREED_OPTIONS } from "@/lib/breeds";
import { setLogSink, type LogEntry } from "@/server/log";
import { createMemoryRepos } from "@/server/repos/memory";
import type { Repos } from "@/server/repos/types";
import { createAiService, newVaccineVerificationId } from "@/server/services/ai";
import { createFakeAi, fakeSession, type FakeAi } from "../../helpers/fake-ai";
import { makeIntakeRecord, SMALL_JPEG, TEST_SALON } from "../../helpers/fixtures";

afterEach(() => setLogSink(null));

const NOW = new Date("2026-12-01T18:00:00.000Z");

function makeService(ai: FakeAi, repos: Repos = createMemoryRepos({ salon: TEST_SALON })) {
  return createAiService({ repos, ai, now: () => NOW, newVerificationId: () => "vv-" + "9".repeat(32) });
}

describe("ai service", () => {
  test("a failing detectBreed falls back to 'no pet found' and logs no image data", async () => {
    const entries: LogEntry[] = [];
    setLogSink((e) => void entries.push(e));
    const ai = createFakeAi({
      detect: async () => {
        throw new Error("Gemini HTTP 500");
      },
    });
    const service = makeService(ai);
    expect(await service.detectBreed(SMALL_JPEG)).toEqual({ providerUsed: "demo", petFound: false });
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ level: "error", event: "ai.detect_breed_failed", errName: "Error" });
    expect(entries[0]).not.toHaveProperty("errMessage");
    expect(JSON.stringify(entries)).not.toContain("base64");
  });

  test("detectBreed passes every breed id", async () => {
    const ai = createFakeAi({ detect: { providerUsed: "gemini", petFound: true, primaryBreedId: "goldendoodle" } });
    const service = makeService(ai);
    expect((await service.detectBreed(SMALL_JPEG)).primaryBreedId).toBe("goldendoodle");
    expect(ai.calls[0].args[1]).toEqual(BREED_OPTIONS.map((b) => b.id));
  });

  test("analyzeCoat uses the scope's demat rate", async () => {
    const repos = createMemoryRepos({ salon: TEST_SALON });
    await repos.salons.updatePolicy({ sandboxId: "a" }, { dematRatePer15Min: 99 });
    const ai = createFakeAi();
    const svc = makeService(ai, repos);
    const coat = {
      breed: "Goldendoodle",
      weightLbs: 38,
      ageYears: 3,
      weeksSinceLastGroom: 10,
      brushFrequency: "rarely" as const,
    };
    await svc.analyzeCoat(fakeSession("a"), coat);
    await svc.analyzeCoat(fakeSession("b"), coat);
    expect(ai.calls.map((c) => (c.args[0] as { dematRatePer15Min: number }).dematRatePer15Min)).toEqual([99, 20]);
  });

  test("verifyVaccine forwards the document", async () => {
    const ai = createFakeAi();
    const svc = makeService(ai);
    await svc.verifyVaccine(fakeSession(null), SMALL_JPEG);
    await svc.verifyVaccine(fakeSession(null));
    expect(ai.calls.map((c) => c.args[0])).toEqual([SMALL_JPEG, undefined]);
  });

  test("U23 verifyVaccine issues a verification that expires after the TTL; the session comes after the AI call", async () => {
    const log: string[] = [];
    const ai = createFakeAi({ log });
    const repos = createMemoryRepos({ salon: TEST_SALON });
    const result = await makeService(ai, repos).verifyVaccine(fakeSession(null, log), SMALL_JPEG);
    expect(log).toEqual(["ai.verifyVaccine", "session.ensure"]);
    expect(result.verification).toEqual({
      id: "vv-" + "9".repeat(32),
      expiresAt: new Date(NOW.getTime() + 2 * 60 * 60 * 1000).toISOString(),
    });
    const sample = makeIntakeRecord().vaccine;
    expect(result.vaccine).toEqual({ ...sample, status: "verified", verifiedAt: NOW.toISOString() });
    const stored = await repos.vaccineVerifications.find({ sandboxId: "sandbox-new" }, result.verification!.id, NOW);
    expect(stored?.result).toEqual({
      clinicName: sample.clinicName,
      rabiesExpiry: sample.rabiesExpiry,
      dhppExpiry: sample.dhppExpiry,
      bordetellaExpiry: sample.bordetellaExpiry,
      confidence: sample.confidence,
      providerUsed: sample.providerUsed,
    });
    // Usable by the same visitor only, and not after it expires.
    expect(await repos.vaccineVerifications.find({ sandboxId: "other" }, result.verification!.id, NOW)).toBeNull();
    expect(
      await repos.vaccineVerifications.find(
        { sandboxId: "sandbox-new" },
        result.verification!.id,
        new Date(result.verification!.expiresAt)
      )
    ).toBeNull();
  });

  test("U24 an unreadable document (missing) issues nothing and creates no session", async () => {
    const log: string[] = [];
    const missing = { ...makeIntakeRecord().vaccine, status: "missing" as const, providerUsed: "gemini" as const };
    const result = await makeService(createFakeAi({ log, vaccine: missing })).verifyVaccine(fakeSession(null, log), SMALL_JPEG);
    expect(result.verification).toBeNull();
    expect(log).not.toContain("session.ensure");
  });

  test("U24b a past date reads expired, and a demo-mode sample is issued with provider demo", async () => {
    const past = { ...makeIntakeRecord().vaccine, rabiesExpiry: "2026-01-01", providerUsed: "demo" as const };
    const repos = createMemoryRepos({ salon: TEST_SALON });
    const result = await makeService(createFakeAi({ vaccine: past }), repos).verifyVaccine(fakeSession("a"));
    expect(result.vaccine.status).toBe("expired");
    const stored = await repos.vaccineVerifications.find({ sandboxId: "a" }, result.verification!.id, NOW);
    expect(stored?.result.providerUsed).toBe("demo");
  });

  test("verification ids are vv- and 32 lower-case hex characters", () => {
    expect(newVaccineVerificationId()).toMatch(/^vv-[0-9a-f]{32}$/);
    expect(newVaccineVerificationId()).not.toBe(newVaccineVerificationId());
  });
});
