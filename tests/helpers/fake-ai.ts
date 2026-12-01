// Test doubles for the services: an AiPort with configurable results and a call log, and a
// VisitorSession that records `read` / `ensure`.
import type { AiPort, AnalyzeCoatInput } from "@/server/ai/types";
import type { VisitorSession } from "@/server/services/types";
import type {
  AIProviderMode,
  CoatAssessment,
  LocalizedText,
  VaccineRecord,
} from "@/lib/types";
import type { DetectBreedResponse } from "@/shared/api/dto";
import { makeIntakeRecord } from "./fixtures";

export interface FakeAiOptions {
  provider?: AIProviderMode;
  assessment?: Partial<CoatAssessment>;
  translated?: LocalizedText;
  vaccine?: VaccineRecord;
  detect?: DetectBreedResponse | (() => Promise<DetectBreedResponse>);
  analyzeError?: Error;
  /** Shared with a fake session to check the order of calls. */
  log?: string[];
}

export interface FakeAi extends AiPort {
  calls: { method: string; args: unknown[] }[];
  provider: AIProviderMode;
}

export function createFakeAi(options: FakeAiOptions = {}): FakeAi {
  const log = options.log ?? [];
  const record = (fake: FakeAi, method: string, args: unknown[]) => {
    fake.calls.push({ method, args });
    log.push(`ai.${method}`);
  };
  const fake: FakeAi = {
    calls: [],
    provider: options.provider ?? "demo",
    activeProvider() {
      return fake.provider;
    },
    async analyzeCoat(input: AnalyzeCoatInput) {
      record(fake, "analyzeCoat", [input]);
      if (options.analyzeError) throw options.analyzeError;
      return { ...makeIntakeRecord().assessment, providerUsed: fake.provider, ...options.assessment };
    },
    async verifyVaccine(imageDataUrl?: string) {
      record(fake, "verifyVaccine", [imageDataUrl]);
      return options.vaccine ?? makeIntakeRecord().vaccine;
    },
    async translateNotes(text, sourceLocale) {
      record(fake, "translateNotes", [text, sourceLocale]);
      return options.translated ?? { en: "en:" + text, zh: "zh:" + text, ja: "ja:" + text, ko: "ko:" + text };
    },
    async detectBreed(imageDataUrl, allowedBreedIds) {
      record(fake, "detectBreed", [imageDataUrl, allowedBreedIds]);
      const detect = options.detect;
      if (typeof detect === "function") return detect();
      return detect ?? { providerUsed: "demo", petFound: false };
    },
  };
  return fake;
}

export interface FakeSession extends VisitorSession {
  log: string[];
}

/** A session for `sandboxId` (null = no session yet; `ensure` then returns `newSandboxId`). */
export function fakeSession(
  sandboxId: string | null,
  log: string[] = [],
  newSandboxId = "sandbox-new"
): FakeSession {
  let current = sandboxId;
  return {
    log,
    async read() {
      log.push("session.read");
      return { sandboxId: current };
    },
    async ensure() {
      log.push("session.ensure");
      current = current ?? newSandboxId;
      return { sandboxId: current };
    },
  };
}
