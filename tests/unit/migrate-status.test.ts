// The migration runner's checks that need no database, with a recording stand-in for the driver:
// `--status` on an untouched database creates nothing, and the applied history must be a prefix
// of the files in name order.
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, expect, test } from "vitest";
import { migrate } from "../../scripts/db/lib/migrate";

const MIGRATIONS = fileURLToPath(new URL("../../supabase/migrations", import.meta.url));
const FIRST = "20261201000100_init_app_schema.sql";

interface AppliedRow {
  version: string;
  name: string;
  checksum: string;
}

function recordingSql(history: AppliedRow[] | null) {
  const statements: string[] = [];
  let released = false;
  const conn = Object.assign(
    async (strings: TemplateStringsArray) => {
      const text = strings.join("$").replace(/\s+/g, " ").trim();
      statements.push(text);
      if (text.includes("to_regclass")) return [{ exists: history !== null }];
      if (text.startsWith("select version, name, checksum from app.schema_migrations")) return history ?? [];
      return [];
    },
    {
      unsafe: async (text: string) => {
        statements.push(`UNSAFE ${text}`);
        return [];
      },
      release: () => {
        released = true;
      },
    }
  );
  const sql = { reserve: async () => conn } as unknown as Parameters<typeof migrate>[0];
  return { sql, statements, released: () => released };
}

const temps: string[] = [];
afterEach(() => {
  for (const dir of temps.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

test("--status on an empty database changes nothing", async () => {
  const { sql, statements, released } = recordingSql(null);
  const result = await migrate(sql, { dir: MIGRATIONS, log: () => {}, statusOnly: true });
  expect(result.applied).toEqual([]);
  expect(result.pending).toContain(FIRST);
  for (const statement of statements) {
    expect(statement).not.toMatch(/\b(create|insert|alter|drop|begin)\b/i);
  }
  expect(statements.some((s) => s.includes("pg_advisory_unlock"))).toBe(true);
  expect(released()).toBe(true);
});

test("an unapplied file that sorts before an applied one is refused by status and migrate", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "coatshield-migrations-"));
  temps.push(dir);
  fs.copyFileSync(path.join(MIGRATIONS, FIRST), path.join(dir, FIRST));
  fs.writeFileSync(path.join(dir, "20000101000000_late_branch.sql"), "select 1;\n");
  const text = fs.readFileSync(path.join(MIGRATIONS, FIRST), "utf8").replace(/\r\n/g, "\n");
  const history = [
    {
      version: "20261201000100",
      name: "init_app_schema",
      checksum: createHash("sha256").update(text, "utf8").digest("hex"),
    },
  ];
  const message = "Migration 20000101000000_late_branch.sql sorts before the already applied " + FIRST;
  for (const statusOnly of [true, false]) {
    const { sql, statements } = recordingSql(history);
    await expect(migrate(sql, { dir, log: () => {}, statusOnly })).rejects.toThrow(message);
    expect(statements.some((s) => s.startsWith("UNSAFE") || s === "begin")).toBe(false);
  }
});
