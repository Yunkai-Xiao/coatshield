import { defineConfig, devices } from "@playwright/test";
import { BASE_URL } from "./tests/e2e/helpers";

const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: "tests/e2e",
  // Builds (unless CI or E2E_SKIP_BUILD=1), starts the app in demo mode with a fresh data
  // directory, refuses to run unless the app reports demo mode, and returns the teardown.
  globalSetup: "./tests/e2e/global-setup.ts",
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  workers: isCI ? 2 : undefined,
  timeout: 30_000,
  expect: { timeout: 10_000 },
  reporter: isCI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
    launchOptions: {
      // Loopback only, at the network layer: every host name except 127.0.0.1 fails to resolve,
      // including redirect targets the request router never sees.
      args: ["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"],
    },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
