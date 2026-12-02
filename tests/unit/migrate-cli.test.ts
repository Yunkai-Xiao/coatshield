// `npm run db:migrate` takes no option (apply) or exactly --status (report). Anything else, such
// as the typo --stats, exits before connecting, so it can never apply migrations by accident.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const TSX = fileURLToPath(new URL("../../node_modules/tsx/dist/cli.mjs", import.meta.url));

function run(args: string[]) {
  const result = spawnSync(process.execPath, [TSX, "scripts/db/migrate.ts", ...args], {
    cwd: ROOT,
    // Port 1 on loopback: nothing listens, so a run that gets past the arguments fails to connect.
    env: { ...process.env, DATABASE_MIGRATION_URL: "postgres://u:p@127.0.0.1:1/x" },
    encoding: "utf8",
    timeout: 60_000,
  });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

describe("db:migrate arguments", () => {
  test.each([["--stats"], ["--status", "--force"], ["status"], ["--status=1"]])(
    "refuses %s before connecting",
    (...args) => {
      const { status, stdout, stderr } = run(args);
      expect(status).toBe(2);
      expect(stderr).toContain("Usage");
      expect(stdout).not.toContain("target");
    }
  );

  test("no option and --status get past the arguments (then fail to connect here)", () => {
    for (const args of [[], ["--status"]]) {
      const { status, stdout } = run(args);
      expect(status).toBe(1);
      expect(stdout).toContain("target 127.0.0.1:1/x");
    }
  });
});
