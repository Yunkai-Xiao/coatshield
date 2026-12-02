// Starts `next start` for a browser-test run on 127.0.0.1 and returns its stop function. Shared
// by tests/e2e (JSON store, port 3100) and tests/e2e-auth (Postgres and sign-in, port 3101).
import { spawn, type ChildProcess } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { LOCAL_HOST } from "./helpers";

export const ROOT = path.resolve(__dirname, "../..");
export const NEXT_BIN = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
const START_TIMEOUT_MS = 60_000;
const PORT_CHECK_TIMEOUT_MS = 2_000;
const STOP_TIMEOUT_MS = 10_000;

/** True if anything accepts a TCP connection on the port (any protocol, any HTTP status). */
export function portInUse(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.connect({ host: LOCAL_HOST, port });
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
function waitUntilReady(server: ChildProcess, exited: Promise<Exit>, baseUrl: string): Promise<void> {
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
      settle(new Error(`The app did not start on ${baseUrl} within ${START_TIMEOUT_MS / 1000} s`));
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

async function isUp(baseUrl: string): Promise<boolean> {
  try {
    return (await fetch(`${baseUrl}/robots.txt`)).ok;
  } catch {
    return false;
  }
}

/**
 * Starts the server with exactly `env`, waits until it answers, then runs `check` (which throws to
 * refuse the run). On any failure the server is stopped and `cleanup` runs before rethrowing.
 * The returned stop function also runs `cleanup`, once the server has exited.
 */
export async function startNextServer(opts: {
  port: number;
  env: NodeJS.ProcessEnv;
  check: () => Promise<void>;
  cleanup?: () => void | Promise<void>;
}): Promise<() => Promise<void>> {
  const baseUrl = `http://${LOCAL_HOST}:${opts.port}`;
  const server = spawn(process.execPath, [NEXT_BIN, "start", "-p", String(opts.port), "-H", LOCAL_HOST], {
    cwd: ROOT,
    env: opts.env,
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
      await opts.cleanup?.();
    }
  };

  try {
    await waitUntilReady(server, exited, baseUrl);
    if (!(await isUp(baseUrl))) throw new Error(`The app does not answer on ${baseUrl}`);
    await opts.check();
  } catch (err) {
    await stop();
    throw err;
  }
  return stop;
}
