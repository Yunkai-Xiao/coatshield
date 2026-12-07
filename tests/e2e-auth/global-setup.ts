// Starts the sign-in browser-test run: migrates and seeds the local test database, starts the
// stand-in identity provider, then the production build on Postgres with both sign-in methods on
// (email code and the test login, with a made-up pair). Refuses to
// run against anything but the checked local _test database, and unless the app reports sign-in
// on and demo AI. Returns the teardown.
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { FullConfig } from "@playwright/test";
import {
  parseTestDatabaseUrl,
  readTestDatabaseUrl,
  testDatabaseUrlOf,
} from "../../scripts/lib/test-database.mjs";
import { assertDemoMode } from "../e2e/global-setup";
import { portInUse, ROOT, startNextServer } from "../e2e/server";
import { startFakeGoTrue } from "../helpers/fake-gotrue";
import { AUTH_BASE_URL, AUTH_PORT, FAKE_GOTRUE_ENV, TEST_LOGIN_EMAIL_ENV, TEST_LOGIN_PASSWORD_ENV } from "./env";

const TSX = path.join(ROOT, "node_modules", "tsx", "dist", "cli.mjs");

/** Runs one database script (migrate, seed) against the test database; never prints the URL. */
function runDbScript(script: string, url: string): void {
  const run = spawnSync(process.execPath, [TSX, path.join(ROOT, "scripts", "db", script)], {
    cwd: ROOT,
    stdio: "inherit",
    env: { ...process.env, DATABASE_MIGRATION_URL: url },
  });
  if (run.status !== 0) throw new Error(`${script} failed (exit ${run.status})`);
}

export default async function globalSetup(config: FullConfig): Promise<() => Promise<void>> {
  void config;
  const raw = readTestDatabaseUrl(ROOT);
  if (!raw) throw new Error("TEST_DATABASE_URL is required for the sign-in browser tests");
  // Throws unless it is a local host and a database whose name ends in _test.
  const url = testDatabaseUrlOf(parseTestDatabaseUrl(raw));

  if (await portInUse(AUTH_PORT)) throw new Error(`Port ${AUTH_PORT} is already in use; stop that server first.`);
  if (!fs.existsSync(path.join(ROOT, ".next", "BUILD_ID"))) {
    throw new Error("No production build: run `npm run build` first");
  }

  runDbScript("migrate.ts", url);
  runDbScript("seed-demo.ts", url);

  const fake = await startFakeGoTrue();
  process.env[FAKE_GOTRUE_ENV] = fake.url;
  // Made up per run and never printed; handed to the workers like the stand-in's URL.
  const testLoginEmail = `e2e-tl-${randomUUID().slice(0, 12)}@example.test`;
  const testLoginPassword = randomUUID();
  process.env[TEST_LOGIN_EMAIL_ENV] = testLoginEmail;
  process.env[TEST_LOGIN_PASSWORD_ENV] = testLoginPassword;

  // Blank, not deleted: Next would reload a deleted variable from .env.local.
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    DATABASE_URL: url,
    SUPABASE_URL: fake.url,
    SUPABASE_PUBLISHABLE_KEY: "test-key",
    AUTH_TEST_LOGIN_EMAIL: testLoginEmail,
    AUTH_TEST_LOGIN_PASSWORD: testLoginPassword,
    AI_PROVIDER: "demo",
    GEMINI_API_KEY: "",
    OPENAI_API_KEY: "",
    ANTHROPIC_API_KEY: "",
    GEMINI_MODEL: "",
    OPENAI_MODEL: "",
    ANTHROPIC_MODEL: "",
    // The build is indexable (IS_INDEXABLE_DEPLOYMENT), even if the shell sets VERCEL_ENV.
    VERCEL_ENV: "",
    NEXT_TELEMETRY_DISABLED: "1",
  };

  try {
    return await startNextServer({
      port: AUTH_PORT,
      env,
      check: async () => {
        const res = await fetch(`${AUTH_BASE_URL}/api/v1/me`);
        const body = (await res.json().catch(() => null)) as {
          auth?: { enabled?: boolean; methods?: string[] };
        } | null;
        const methods = body?.auth?.methods ?? [];
        if (!res.ok || body?.auth?.enabled !== true || !methods.includes("email") || !methods.includes("password")) {
          throw new Error(`Refusing to run: sign-in is not on in the server under test (status ${res.status})`);
        }
        await assertDemoMode(AUTH_BASE_URL);
      },
      cleanup: () => fake.close(),
    });
  } catch (err) {
    await fake.close();
    throw err;
  }
}
