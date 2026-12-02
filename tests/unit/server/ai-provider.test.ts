// The live provider's failure logging, with a stubbed fetch (no network, no real key).
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { analyzeCoatPhoto, getActiveProvider } from "@/server/ai/provider";
import { setLogSink, type LogEntry } from "@/server/log";

const EMAIL = "jane.secret@example.ca";
const COAT = {
  breed: "Goldendoodle",
  weightLbs: 38,
  ageYears: 3,
  weeksSinceLastGroom: 10,
  brushFrequency: "rarely" as const,
};

let entries: LogEntry[];

beforeEach(() => {
  entries = [];
  setLogSink((e) => void entries.push(e));
  vi.stubEnv("AI_PROVIDER", "gemini");
  vi.stubEnv("GEMINI_API_KEY", "test-key-not-real");
});

afterEach(() => {
  setLogSink(null);
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

test("an empty key counts as no key (the e2e server blanks keys so .env.local cannot fill them)", () => {
  vi.stubEnv("GEMINI_API_KEY", "");
  expect(getActiveProvider()).toBe("demo");
});

describe("provider failure logging", () => {
  test("an HTTP failure logs the provider and the numeric status, nothing from the body", async () => {
    vi.stubGlobal("fetch", async () => new Response(`upstream error for ${EMAIL}`, { status: 503 }));
    const assessment = await analyzeCoatPhoto(COAT);
    expect(assessment.providerUsed).toBe("demo");
    expect(entries).toEqual([
      expect.objectContaining({
        level: "warn",
        event: "ai.provider_failed",
        provider: "gemini",
        status: 503,
        errName: "ProviderHttpError",
      }),
    ]);
    expect(JSON.stringify(entries)).not.toContain(EMAIL);
    expect(JSON.stringify(entries)).not.toContain("test-key-not-real");
  });

  test("a malformed response body is logged as its error class only", async () => {
    vi.stubGlobal("fetch", async () => new Response(`not json ${EMAIL}`, { status: 200 }));
    await analyzeCoatPhoto(COAT);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ provider: "gemini", errName: "SyntaxError" });
    expect(entries[0]).not.toHaveProperty("status");
    expect(JSON.stringify(entries)).not.toContain(EMAIL);
  });
});
