// Runs before every test file (vitest.config.mts `setupFiles`), in each file's own process.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeEach } from "vitest";
import { resetFakeHeaders } from "./helpers/fake-next-headers";

// The demo store writes here, never to ./data. AI stays in demo mode: no key, no network, and no
// model overrides inherited from the developer's shell.
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "coatshield-test-"));
process.env.COATSHIELD_DATA_DIR = dataDir;
process.env.AI_PROVIDER = "demo";
for (const name of [
  "VERCEL",
  "AWS_LAMBDA_FUNCTION_NAME",
  "GEMINI_API_KEY",
  "OPENAI_API_KEY",
  "ANTHROPIC_API_KEY",
  "GEMINI_MODEL",
  "OPENAI_MODEL",
  "ANTHROPIC_MODEL",
]) {
  delete process.env[name];
}

beforeEach(() => {
  for (const entry of fs.readdirSync(dataDir)) {
    fs.rmSync(path.join(dataDir, entry), { recursive: true, force: true });
  }
  globalThis.__coatshieldStore = undefined;
  globalThis.__coatshieldLegacyRemoved = undefined;
  globalThis.__coatshieldWriteFailed = undefined;
  resetFakeHeaders();
});

afterAll(() => {
  fs.rmSync(dataDir, { recursive: true, force: true });
});
