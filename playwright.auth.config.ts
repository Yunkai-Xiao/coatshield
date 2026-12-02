import { defineConfig, devices } from "@playwright/test";
import { AUTH_BASE_URL } from "./tests/e2e-auth/env";

// The sign-in browser tests: the production build on Postgres (the local test database) with a
// stand-in for Supabase Auth on 127.0.0.1. `npm run build && npm run test:e2e:auth`.
const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: "tests/e2e-auth",
  globalSetup: "./tests/e2e-auth/global-setup.ts",
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  // One worker: the tests share one database and one stand-in outbox.
  workers: 1,
  timeout: 30_000,
  expect: { timeout: 10_000 },
  reporter: isCI ? [["github"], ["html", { open: "never", outputFolder: "playwright-report-auth" }]] : [["list"]],
  use: {
    baseURL: AUTH_BASE_URL,
    trace: "on-first-retry",
    launchOptions: {
      // Loopback only, as in playwright.config.ts.
      args: ["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"],
    },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
