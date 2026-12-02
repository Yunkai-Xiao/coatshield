// The migration runner against the test database (global setup has already migrated it).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, expect, test } from "vitest";
import { migrate } from "../../scripts/db/lib/migrate";
import { connectTestDb } from "./env";
import { describeDb, useTestSql } from "./helpers";

const MIGRATIONS = fileURLToPath(new URL("../../supabase/migrations", import.meta.url));
const temps: string[] = [];

function copyMigrations(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "coatshield-migrations-"));
  temps.push(dir);
  for (const file of fs.readdirSync(MIGRATIONS)) {
    fs.copyFileSync(path.join(MIGRATIONS, file), path.join(dir, file));
  }
  return dir;
}

afterEach(() => {
  for (const dir of temps.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

describeDb("migration runner", () => {
  const db = useTestSql({ max: 1 });
  const log = () => {};

  test("a second run applies nothing", async () => {
    expect(await migrate(db(), { dir: MIGRATIONS, log })).toEqual({ applied: [], pending: [] });
  });

  test("an applied file that changed is refused", async () => {
    const dir = copyMigrations();
    const [first] = fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
    const file = path.join(dir, first);
    const text = fs.readFileSync(file, "utf8");
    fs.writeFileSync(file, text.replace("Forward-only", "Forward-onlY"));
    await expect(migrate(db(), { dir, log })).rejects.toThrow("was changed after it was applied");
  });

  test("line endings do not change the checksum", async () => {
    const dir = copyMigrations();
    for (const file of fs.readdirSync(dir)) {
      const text = fs.readFileSync(path.join(dir, file), "utf8").replace(/\r?\n/g, "\r\n");
      fs.writeFileSync(path.join(dir, file), text);
    }
    expect(await migrate(db(), { dir, log, statusOnly: true })).toEqual({ applied: [], pending: [] });
  });

  test("--status lists a new file and applies nothing", async () => {
    const dir = copyMigrations();
    fs.writeFileSync(path.join(dir, "29991231000000_extra.sql"), "create table app.should_not_exist (x int);\n");
    const before = await db()`select version, checksum from app.schema_migrations order by version`;
    const result = await migrate(db(), { dir, log, statusOnly: true });
    expect(result).toEqual({ applied: [], pending: ["29991231000000_extra.sql"] });
    expect(await db()`select version, checksum from app.schema_migrations order by version`).toEqual(before);
    expect(await db()`select 1 from pg_tables where schemaname = 'app' and tablename = 'should_not_exist'`).toHaveLength(0);
  });

  test("an applied version whose file is missing is refused, also by --status", async () => {
    const dir = copyMigrations();
    const [first] = fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
    fs.rmSync(path.join(dir, first));
    await expect(migrate(db(), { dir, log, statusOnly: true })).rejects.toThrow("its file is missing");
    await expect(migrate(db(), { dir, log })).rejects.toThrow("its file is missing");
  });

  test("a file that sorts before an applied one is refused, naming it, also by --status", async () => {
    const dir = copyMigrations();
    fs.writeFileSync(path.join(dir, "20000101000000_late_branch.sql"), "select 1;\n");
    const message = /20000101000000_late_branch\.sql sorts before the already applied/;
    await expect(migrate(db(), { dir, log, statusOnly: true })).rejects.toThrow(message);
    await expect(migrate(db(), { dir, log })).rejects.toThrow(message);
    const rows = await db()`select 1 from app.schema_migrations where version = '20000101000000'`;
    expect(rows).toHaveLength(0);
  });

  test("two runners at once: the file is applied exactly once", async () => {
    const dir = copyMigrations();
    const version = "29991231000001";
    const table = `zz_runner_probe_${Date.now()}`;
    // RLS on in the same file: security.test.ts may audit schema app while this table exists.
    fs.writeFileSync(
      path.join(dir, `${version}_probe.sql`),
      `create table app.${table} (x int);\nalter table app.${table} enable row level security;\n`
    );
    const other = connectTestDb({ max: 1 });
    try {
      const results = await Promise.all([migrate(db(), { dir, log }), migrate(other, { dir, log })]);
      expect(results.flatMap((r) => r.applied)).toEqual([`${version}_probe.sql`]);
      const rows = await db()`select 1 from app.schema_migrations where version = ${version}`;
      expect(rows).toHaveLength(1);
    } finally {
      // Leave the history as the real directory expects it.
      await db()`delete from app.schema_migrations where version = ${version}`;
      await db().unsafe(`drop table if exists app.${table}`);
      await other.end({ timeout: 5 });
    }
  });
});
