// npm run db:migrate [-- --status]
// Applies pending migrations from supabase/migrations to DATABASE_MIGRATION_URL (from the
// environment, else .env.local). --status only reports. Prints host:port/database, never the URL.
import path from "node:path";
import { errorMessage, loadLocalEnv, openScriptDb } from "./lib/connect";
import { migrate } from "./lib/migrate";

/** `[]` applies, `["--status"]` reports; anything else (a typo such as --stats) is refused. */
function parseMigrateArgs(args: readonly string[]): { statusOnly: boolean } | null {
  if (args.length === 0) return { statusOnly: false };
  if (args.length === 1 && args[0] === "--status") return { statusOnly: true };
  return null;
}

async function main(): Promise<number> {
  // Checked before anything else: an unknown option must never fall through to applying.
  const parsed = parseMigrateArgs(process.argv.slice(2));
  if (!parsed) {
    console.error("Usage: npm run db:migrate            (apply pending migrations)");
    console.error("       npm run db:migrate -- --status (report only)");
    return 2;
  }
  const { statusOnly } = parsed;
  loadLocalEnv();
  const { sql, target } = openScriptDb();
  console.log(`target ${target}`);
  try {
    const { pending } = await migrate(sql, {
      dir: path.join(process.cwd(), "supabase", "migrations"),
      log: (line) => console.log(line),
      statusOnly,
    });
    // --status leaves an untouched database without a history table.
    const [{ exists }] = await sql<{ exists: boolean }[]>`
      select to_regclass('app.schema_migrations') is not null as exists
    `;
    const n = exists
      ? (await sql<{ n: number }[]>`select count(*)::int as n from app.schema_migrations`)[0].n
      : 0;
    const state = pending.length === 0 ? "up to date" : "not up to date";
    console.log(`${state} (${n} applied, ${pending.length} pending)`);
    return 0;
  } catch (err) {
    console.error(errorMessage(err));
    return 1;
  } finally {
    await sql.end({ timeout: 5 });
  }
}

main().then((code) => process.exit(code));
