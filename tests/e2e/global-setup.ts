// Starts the app for one browser-test run and returns its teardown.
//
// Playwright's `webServer` option is not used: it starts before global setup and takes its
// environment from the config file, so the server's data directory would have to come from an
// environment variable (which a developer could point at real data). Here the directory is
// created in this process, handed to the server, and removed by the teardown closure, which is
// the only place that knows its path. Global setup does not run for `playwright test --list`.
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import net from "node:net";
import path from "node:path";
import type { FullConfig } from "@playwright/test";
import { createRunDataDir } from "./data-dir";
import { BASE_URL, LOCAL_HOST, PORT } from "./helpers";

const ROOT = path.resolve(__dirname, "../..");
const NEXT_BIN = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
const START_TIMEOUT_MS = 60_000;
const PORT_CHECK_TIMEOUT_MS = 2_000;
const STOP_TIMEOUT_MS = 10_000;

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
    // Analytics stays off (ANALYTICS_ENABLED), even if the shell or .env.local sets VERCEL_ENV.
    VERCEL_ENV: "",
    COATSHIELD_DATA_DIR: dataDir,
    NEXT_TELEMETRY_DISABLED: "1",
  };
}

/** True if anything accepts a TCP connection on the port (any protocol, any HTTP status). */
function portInUse(): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.connect({ host: LOCAL_HOST, port: PORT });
    const done = (inUse: boolean) => {
      socket.destroy();
      resolve(inUse); // later calls are no-ops
    };
    // No answer within the bound: assume the port is taken.
    AbortSignal.timeout(PORT_CHECK_TIMEOUT_MS).addEventListener("abort", () => done(true));
    socket.once("connect", () => done(true));
    socket.once("error", (err: NodeJS.ErrnoException) => done(err.code !== "ECONNREFUSED"));
  });
}

type Exit = { code: number | null; signal: NodeJS.Signals | null; error?: string };

const describeExit = ({ code, signal, error }: Exit) =>
  error ? `failed to run (${error})` : signal ? `was killed by ${signal}` : `exited with code ${code}`;

/**
 * Resolves when `next start` prints that it is ready. Its output is passed through and kept in
 * a rolling buffer, so a "Ready in" split across two chunks is still seen.
 */
function waitUntilReady(server: ChildProcess, exited: Promise<Exit>): Promise<void> {
  return new Promise((resolve, reject) => {
    const timeout = AbortSignal.timeout(START_TIMEOUT_MS);
    let tail = "";
    let settled = false;
    const settle = (err?: Error) => {
      if (settled) return;
      settled = true;
      timeout.removeEventListener("abort", onTimeout);
      if (err) reject(err);
      else resolve();
    };
    const onTimeout = () =>
      settle(new Error(`The app did not start on ${BASE_URL} within ${START_TIMEOUT_MS / 1000} s`));
    timeout.addEventListener("abort", onTimeout);
    void exited.then((exit) => settle(new Error(`next start ${describeExit(exit)} before it was ready`)));
    server.stdout?.on("data", (chunk: Buffer) => {
      process.stdout.write(chunk);
      if (settled) return;
      tail = (tail + chunk.toString("utf8")).slice(-512);
      if (tail.includes("Ready in")) settle();
    });
  });
}

async function isUp(): Promise<boolean> {
  try {
    return (await fetch(`${BASE_URL}/robots.txt`)).ok;
  } catch {
    return false;
  }
}

/** Fails the whole run unless the server under test answers in demo mode. */
async function assertDemoMode(): Promise<void> {
  const res = await fetch(`${BASE_URL}/api/v1/salon`);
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
  if (await portInUse()) throw new Error(`Port ${PORT} is already in use; stop that server first.`);

  // CI builds in its own step. Locally build first; E2E_SKIP_BUILD=1 reuses .next.
  if (!process.env.CI && process.env.E2E_SKIP_BUILD !== "1") {
    // Analytics is decided at build time: build with VERCEL_ENV empty so it is never rendered.
    const build = spawnSync(process.execPath, [NEXT_BIN, "build"], {
      cwd: ROOT,
      stdio: "inherit",
      env: { ...process.env, VERCEL_ENV: "" },
    });
    if (build.status !== 0) throw new Error(`next build failed (exit ${build.status})`);
  }

  const data = createRunDataDir();
  const server = spawn(process.execPath, [NEXT_BIN, "start", "-p", String(PORT), "-H", LOCAL_HOST], {
    cwd: ROOT,
    env: serverEnv(data.dir),
    stdio: ["ignore", "pipe", "inherit"],
  });
  // Registered once, right away: the exit event may fire before teardown runs.
  const exited = new Promise<Exit>((resolve) => {
    server.once("exit", (code, signal) => resolve({ code, signal }));
    server.once("error", (err) =>
      resolve({ code: server.exitCode, signal: server.signalCode, error: err.name })
    );
  });

  const stop = async () => {
    try {
      if (server.exitCode === null && server.signalCode === null) {
        server.kill();
        const timedOut = AbortSignal.timeout(STOP_TIMEOUT_MS);
        const stopped = await Promise.race([
          exited.then(() => true),
          new Promise<boolean>((resolve) => timedOut.addEventListener("abort", () => resolve(false))),
        ]);
        if (!stopped) {
          server.kill("SIGKILL");
          await Promise.race([
            exited,
            new Promise((resolve) => AbortSignal.timeout(STOP_TIMEOUT_MS).addEventListener("abort", resolve)),
          ]);
        }
      }
    } finally {
      data.remove();
    }
  };

  try {
    await waitUntilReady(server, exited);
    if (!(await isUp())) throw new Error(`The app does not answer on ${BASE_URL}`);
    await assertDemoMode();
  } catch (err) {
    await stop();
    throw err;
  }
  return stop;
}
