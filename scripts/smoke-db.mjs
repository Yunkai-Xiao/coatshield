// npm run smoke:db (after `npm run build`, with the local test database migrated and seeded):
// starts the production server on Postgres and checks the health check and the intake list.
// The only check that the database driver works inside Next's production server build.
//
// Uses TEST_DATABASE_URL (environment, else .env.test.local), checked exactly as the database
// tests check it (scripts/lib/test-database.mjs): one local host, a database ending in _test, no
// query options. The server gets the checked target as a URL without options. Never prints the URL.
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { parseTestDatabaseUrl, readTestDatabaseUrl, testDatabaseUrlOf } from "./lib/test-database.mjs";

const ROOT = process.cwd();
const NEXT_BIN = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
const HOST = "127.0.0.1";
const PORT = 3100;
const BASE = `http://${HOST}:${PORT}`;
const START_TIMEOUT_MS = 30_000;
const STOP_TIMEOUT_MS = 10_000;
const REQUEST_TIMEOUT_MS = 10_000;

function fail(message) {
  console.error(`smoke:db failed: ${message}`);
  process.exit(1);
}

const rawUrl = readTestDatabaseUrl(ROOT);
if (!rawUrl) fail("TEST_DATABASE_URL is not set");
let url;
try {
  url = testDatabaseUrlOf(parseTestDatabaseUrl(rawUrl));
} catch (err) {
  fail(err instanceof Error ? err.message : "TEST_DATABASE_URL is not usable");
}
if (!fs.existsSync(path.join(ROOT, ".next", "BUILD_ID"))) fail("no production build: run `npm run build` first");

const portInUse = () =>
  new Promise((resolve) => {
    const socket = net.connect({ host: HOST, port: PORT });
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
  });
if (await portInUse()) fail(`port ${PORT} is already in use`);

// Provider keys are blanked, not deleted: Next would reload a deleted one from .env.local.
const server = spawn(process.execPath, [NEXT_BIN, "start", "-p", String(PORT), "-H", HOST], {
  cwd: ROOT,
  env: {
    ...process.env,
    DATABASE_URL: url,
    AI_PROVIDER: "demo",
    GEMINI_API_KEY: "",
    OPENAI_API_KEY: "",
    ANTHROPIC_API_KEY: "",
    SUPABASE_URL: "",
    SUPABASE_PUBLISHABLE_KEY: "",
    AUTH_TEST_LOGIN_EMAIL: "",
    AUTH_TEST_LOGIN_PASSWORD: "",
    NEXT_TELEMETRY_DISABLED: "1",
  },
  stdio: ["ignore", "ignore", "inherit"],
});
const exited = new Promise((resolve) => server.once("exit", resolve));

/** GET and parse JSON; the whole exchange, body included, is aborted by `signal`. */
async function getJson(pathname, signal) {
  const res = await fetch(BASE + pathname, { signal });
  let body = null;
  try {
    body = await res.json();
  } catch (err) {
    if (signal.aborted) throw err;
  }
  return { status: res.status, body };
}

async function run() {
  // Every health request is bounded by what is left of the startup time, so a server that
  // accepts the connection and then stalls cannot hold the script past the deadline.
  const deadline = Date.now() + START_TIMEOUT_MS;
  let health = null;
  for (let left = START_TIMEOUT_MS; left > 0; left = deadline - Date.now()) {
    try {
      health = await getJson("/api/v1/health", AbortSignal.timeout(left));
      if (health.status === 200) break;
    } catch {
      // Not listening yet, or no answer in time.
    }
    await new Promise((resolve) => setTimeout(resolve, Math.min(500, Math.max(0, deadline - Date.now()))));
  }
  if (!health || health.status !== 200) {
    throw new Error(`health check did not answer 200 within ${START_TIMEOUT_MS / 1000} s (last: ${health?.status})`);
  }
  if (health.body?.ok !== true || health.body?.store !== "postgres") {
    throw new Error(`health check answered ${JSON.stringify(health.body)}, expected store "postgres"`);
  }
  console.log("health: ok, store postgres");

  const intakes = await getJson("/api/v1/intakes", AbortSignal.timeout(REQUEST_TIMEOUT_MS)).catch((err) => {
    throw new Error(`GET /api/v1/intakes did not answer within ${REQUEST_TIMEOUT_MS / 1000} s (${err?.name})`);
  });
  const count = Array.isArray(intakes.body?.intakes) ? intakes.body.intakes.length : -1;
  if (intakes.status !== 200 || count !== 3) {
    throw new Error(`GET /api/v1/intakes answered ${intakes.status} with ${count} intakes, expected 200 with 3`);
  }
  console.log("intakes: 3 sample cards");
}

let code = 0;
try {
  await run();
  console.log("smoke:db passed");
} catch (err) {
  console.error(`smoke:db failed: ${err instanceof Error ? err.message : String(err)}`);
  code = 1;
} finally {
  if (server.exitCode === null && server.signalCode === null) {
    server.kill();
    // Wait for the exit, but never longer than STOP_TIMEOUT_MS; the timer must not keep the
    // process alive once the server is gone.
    let timer;
    const timedOut = await Promise.race([
      exited.then(() => false),
      new Promise((resolve) => {
        timer = setTimeout(() => resolve(true), STOP_TIMEOUT_MS);
      }),
    ]);
    clearTimeout(timer);
    if (timedOut) server.kill("SIGKILL");
  }
}
// exitCode, not exit(): exiting while fetch sockets close trips a libuv assertion on Windows.
process.exitCode = code;
