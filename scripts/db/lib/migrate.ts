// The migration runner: applies supabase/migrations/*.sql in name order, each in its own
// transaction, and records it with a checksum in app.schema_migrations. Used locally, in CI, by
// the test global setup and by the production workflow (.github/workflows/db-migrate.yml).
//
// Rules: forward-only; an applied file is never changed or deleted (the runner refuses to
// continue if one was); every migration must work with the code that is deployed when it runs
// (migrate, then deploy).
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { ReservedSql, Sql } from "postgres";

/** Any constant shared by every runner; serialises concurrent runs against one database. */
const LOCK_KEY = 727274001;

export interface MigrateOptions {
  dir: string;
  log: (line: string) => void;
  /** Only compare the files with the database: apply nothing, create nothing. */
  statusOnly?: boolean;
}

export interface MigrateResult {
  applied: string[];
  pending: string[];
}

interface MigrationFile {
  file: string;
  version: string;
  name: string;
  text: string;
  checksum: string;
}

interface AppliedRow {
  version: string;
  name: string;
  checksum: string;
}

function readMigrations(dir: string): MigrationFile[] {
  const files = fs
    .readdirSync(dir)
    .filter((file) => file.endsWith(".sql"))
    .sort()
    .map((file) => {
      const match = /^(\d+)_(.+)\.sql$/.exec(file);
      if (!match) throw new Error(`Migration file name must be <digits>_<name>.sql: ${file}`);
      // Line endings are normalised first, so a Windows checkout (CRLF) and CI (LF) agree.
      const text = fs.readFileSync(path.join(dir, file), "utf8").replace(/\r\n/g, "\n");
      const checksum = createHash("sha256").update(text, "utf8").digest("hex");
      return { file, version: match[1], name: match[2], text, checksum };
    });
  const versions = new Set<string>();
  for (const m of files) {
    if (versions.has(m.version)) throw new Error(`Two migration files share version ${m.version}`);
    versions.add(m.version);
  }
  return files;
}

/**
 * Every applied version must still be on disk, unchanged, and the applied versions must be the
 * first files in name order: a file that sorts before an applied one would run in a different
 * order here than on a fresh database. Returns the files not yet applied.
 */
function compare(files: MigrationFile[], applied: AppliedRow[]): MigrationFile[] {
  const onDisk = new Map(files.map((m) => [m.version, m]));
  for (const row of applied) {
    const file = onDisk.get(row.version);
    if (!file) {
      throw new Error(`Migration ${row.version}_${row.name}.sql was applied but its file is missing`);
    }
    if (file.checksum !== row.checksum) {
      throw new Error(`Migration ${file.file} was changed after it was applied`);
    }
  }
  const appliedVersions = new Set(applied.map((row) => row.version));
  let firstPending: MigrationFile | undefined;
  for (const m of files) {
    if (!appliedVersions.has(m.version)) firstPending ??= m;
    else if (firstPending) {
      throw new Error(
        `Migration ${firstPending.file} sorts before the already applied ${m.file}: ` +
          "give it a version later than every applied migration"
      );
    }
  }
  return files.filter((m) => !appliedVersions.has(m.version));
}

async function historyExists(conn: ReservedSql): Promise<boolean> {
  const [{ exists }] = await conn<{ exists: boolean }[]>`
    select to_regclass('app.schema_migrations') is not null as exists
  `;
  return exists;
}

const readHistory = (conn: ReservedSql) =>
  conn<AppliedRow[]>`select version, name, checksum from app.schema_migrations order by version`;

/**
 * Runs on one reserved connection: the session-level advisory lock and every migration
 * transaction share it, so the lock cannot be lost between files without the runner noticing
 * (a lost connection rejects every later query on a reserved connection). Each file's
 * transaction also re-checks the lock and the history before applying.
 */
export async function migrate(sql: Sql, opts: MigrateOptions): Promise<MigrateResult> {
  const files = readMigrations(opts.dir);
  const conn = await sql.reserve();
  try {
    await conn`select pg_advisory_lock(${LOCK_KEY})`;
    try {
      if (opts.statusOnly) {
        // Report only: an untouched database stays untouched (no schema, no history table).
        const applied = (await historyExists(conn)) ? await readHistory(conn) : [];
        const pending = compare(files, applied);
        for (const m of pending) opts.log(`pending ${m.file}`);
        return { applied: [], pending: pending.map((m) => m.file) };
      }

      await conn`create schema if not exists app`;
      await conn`
        create table if not exists app.schema_migrations (
          version text primary key,
          name text not null,
          checksum text not null,
          applied_at timestamptz not null default now()
        )
      `;
      const pending = compare(files, await readHistory(conn));

      const applied: string[] = [];
      for (const m of pending) {
        await conn`begin`;
        try {
          const [{ held }] = await conn<{ held: boolean }[]>`
            select exists (
              select 1 from pg_locks
              where locktype = 'advisory' and pid = pg_backend_pid() and granted
                and classid = 0 and objid = ${LOCK_KEY} and objsubid = 1
            ) as held
          `;
          if (!held) throw new Error("Lost the migration lock; stopping");
          const again = await conn<AppliedRow[]>`
            select version, name, checksum from app.schema_migrations where version = ${m.version}
          `;
          if (again.length > 0) {
            // Another runner applied it meanwhile (only possible if a lock was lost somewhere).
            if (again[0].checksum !== m.checksum) {
              throw new Error(`Migration ${m.file} was changed after it was applied`);
            }
            await conn`rollback`;
            opts.log(`skipped ${m.file} (already applied)`);
            continue;
          }
          // Files from this repository only: the one place raw SQL text is executed.
          await conn.unsafe(m.text);
          await conn`
            insert into app.schema_migrations (version, name, checksum)
            values (${m.version}, ${m.name}, ${m.checksum})
          `;
          await conn`commit`;
        } catch (err) {
          await conn`rollback`.catch(() => {});
          throw err;
        }
        opts.log(`applied ${m.file}`);
        applied.push(m.file);
      }
      return { applied, pending: [] };
    } finally {
      // Never hides the error that got us here; the lock also ends with the session.
      await conn`select pg_advisory_unlock(${LOCK_KEY})`.catch(() => {});
    }
  } finally {
    conn.release();
  }
}
