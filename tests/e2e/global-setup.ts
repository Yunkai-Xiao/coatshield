// Starts the app for one browser-test run and returns its teardown.
//
// Playwright's `webServer` option is not used: it starts before global setup and takes its
// environment from the config file, so the server's data directory would have to come from an
// environment variable (which a developer could point at real data). Here the directory is
// created in this process, handed to the server, and removed by the teardown closure, which is
// the only place that knows its path. Global setup does not run for `playwright test --list`.
import { spawnSync } from "node:child_process";
import type { FullConfig } from "@playwright/test";
import { createRunDataDir } from "./data-dir";
import { BASE_URL, PORT } from "./helpers";
import { NEXT_BIN, portInUse, ROOT, startNextServer } from "./server";

/**
 * The server's environment: the runner's, with the data directory, AI mode and JSON store
 * forced. Provider keys, models and DATABASE_URL are set to "" rather than deleted: Next loads .env files only for variables
 * that are undefined, so a deleted key could come back from .env.local. "" counts as unset.
 */
function serverEnv(dataDir: string): NodeJS.ProcessEnv {
  return {
    ...process.env,
    AI_PROVIDER: "demo",
    GEMINI_API_KEY: "",
    OPENAI_API_KEY: "",
    ANTHROPIC_API_KEY: "",
    GEMINI_MODEL: "",
    OPENAI_MODEL: "",
    ANTHROPIC_MODEL: "",
    // The browser suite runs on the JSON demo store, even if .env.local sets a database.
    DATABASE_URL: "",
    // Sign-in stays off here (tests/e2e-auth turns it on), even if .env.local sets Supabase values.
    SUPABASE_URL: "",
    SUPABASE_PUBLISHABLE_KEY: "",
    AUTH_TEST_LOGIN_EMAIL: "",
    AUTH_TEST_LOGIN_PASSWORD: "",
    // Analytics stays off (ANALYTICS_ENABLED), even if the shell or .env.local sets VERCEL_ENV.
    VERCEL_ENV: "",
    COATSHIELD_DATA_DIR: dataDir,
    NEXT_TELEMETRY_DISABLED: "1",
  };
}

/** Fails the whole run unless the server under test answers in demo mode. */
export async function assertDemoMode(baseUrl: string = BASE_URL): Promise<void> {
  const res = await fetch(`${baseUrl}/api/v1/salon`);
  const body = (await res.json().catch(() => null)) as { activeProvider?: string } | null;
  if (!res.ok || body?.activeProvider !== "demo") {
    throw new Error(
      `Refusing to run: the server under test is not in demo mode (status ${res.status}, activeProvider ${String(body?.activeProvider)})`
    );
  }
}

export default async function globalSetup(config: FullConfig): Promise<() => Promise<void>> {
  void config;
  // Never reuse a server, and never rebuild under one: whatever is on this port has an unknown
  // build and data directory (and may be serving this checkout's .next).
  if (await portInUse(PORT)) throw new Error(`Port ${PORT} is already in use; stop that server first.`);

  // CI builds in its own step. Locally build first; E2E_SKIP_BUILD=1 reuses .next.
  if (!process.env.CI && process.env.E2E_SKIP_BUILD !== "1") {
    // Analytics and the navbar's Sign-in link are decided at build time: build with both off.
    const build = spawnSync(process.execPath, [NEXT_BIN, "build"], {
      cwd: ROOT,
      stdio: "inherit",
      env: { ...process.env, VERCEL_ENV: "", NEXT_PUBLIC_SIGN_IN_ENABLED: "" },
    });
    if (build.status !== 0) throw new Error(`next build failed (exit ${build.status})`);
  }

  const data = createRunDataDir();
  return startNextServer({
    port: PORT,
    env: serverEnv(data.dir),
    check: () => assertDemoMode(),
    cleanup: () => void data.remove(),
  });
}
