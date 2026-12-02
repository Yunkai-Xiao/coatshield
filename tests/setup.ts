// Runs before every test file (vitest.config.mts `setupFiles`), in each file's own process.
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeEach } from "vitest";
import { resetFakeHeaders } from "./helpers/fake-next-headers";

// The demo store writes here, never to ./data. AI stays in demo mode: no key, no network, and no
// model overrides inherited from the developer's shell.
// Created by the first beforeEach, not here: a file whose tests are all skipped (the database
// suites without TEST_DATABASE_URL) runs no afterAll, so a directory made here would be left behind.
const dataDir = path.join(os.tmpdir(), `coatshield-test-${randomUUID()}`);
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
  // No test talks to a database through the app's own variables: tests/db uses TEST_DATABASE_URL.
  "DATABASE_URL",
  "DATABASE_MIGRATION_URL",
  // Sign-in stays off unless a test turns it on with vi.stubEnv.
  "SUPABASE_URL",
  "SUPABASE_PUBLISHABLE_KEY",
  // The test login too.
  "AUTH_TEST_LOGIN_EMAIL",
  "AUTH_TEST_LOGIN_PASSWORD",
]) {
  delete process.env[name];
}

beforeEach(() => {
  fs.mkdirSync(dataDir, { recursive: true });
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
