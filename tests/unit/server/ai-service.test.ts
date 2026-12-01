import { afterEach, describe, expect, test } from "vitest";
import { BREED_OPTIONS } from "@/lib/breeds";
import { setLogSink, type LogEntry } from "@/server/log";
import { createMemoryRepos } from "@/server/repos/memory";
import { createAiService } from "@/server/services/ai";
import { createFakeAi, fakeSession } from "../../helpers/fake-ai";
import { SMALL_JPEG, TEST_SALON } from "../../helpers/fixtures";

afterEach(() => setLogSink(null));

describe("ai service", () => {
  test("a failing detectBreed falls back to 'no pet found' and logs no image data", async () => {
    const entries: LogEntry[] = [];
    setLogSink((e) => void entries.push(e));
    const ai = createFakeAi({
      detect: async () => {
        throw new Error("Gemini HTTP 500");
      },
    });
    const service = createAiService({ repos: createMemoryRepos({ salon: TEST_SALON }), ai });
    expect(await service.detectBreed(SMALL_JPEG)).toEqual({ providerUsed: "demo", petFound: false });
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ level: "error", event: "ai.detect_breed_failed", errName: "Error" });
    expect(entries[0]).not.toHaveProperty("errMessage");
    expect(JSON.stringify(entries)).not.toContain("base64");
  });

  test("detectBreed passes every breed id", async () => {
    const ai = createFakeAi({ detect: { providerUsed: "gemini", petFound: true, primaryBreedId: "goldendoodle" } });
    const service = createAiService({ repos: createMemoryRepos({ salon: TEST_SALON }), ai });
    expect((await service.detectBreed(SMALL_JPEG)).primaryBreedId).toBe("goldendoodle");
    expect(ai.calls[0].args[1]).toEqual(BREED_OPTIONS.map((b) => b.id));
  });

  test("analyzeCoat uses the scope's demat rate", async () => {
    const repos = createMemoryRepos({ salon: TEST_SALON });
    await repos.salons.updatePolicy({ sandboxId: "a" }, { dematRatePer15Min: 99 });
    const ai = createFakeAi();
    const service = createAiService({ repos, ai });
    const coat = {
      breed: "Goldendoodle",
      weightLbs: 38,
      ageYears: 3,
      weeksSinceLastGroom: 10,
      brushFrequency: "rarely" as const,
    };
    await service.analyzeCoat(fakeSession("a"), coat);
    await service.analyzeCoat(fakeSession("b"), coat);
    expect(ai.calls.map((c) => (c.args[0] as { dematRatePer15Min: number }).dematRatePer15Min)).toEqual([99, 20]);
  });

  test("verifyVaccine forwards the document", async () => {
    const ai = createFakeAi();
    const service = createAiService({ repos: createMemoryRepos({ salon: TEST_SALON }), ai });
    await service.verifyVaccine(SMALL_JPEG);
    await service.verifyVaccine();
    expect(ai.calls.map((c) => c.args[0])).toEqual([SMALL_JPEG, undefined]);
  });
});
