// Vitest global setup (vitest.config.mts): with TEST_DATABASE_URL, rebuilds schema app in the
// local test database from the migrations and seeds the demo salon, once per run. Without it,
// does nothing and the database suites skip.
import { fileURLToPath } from "node:url";
import { migrate } from "../../scripts/db/lib/migrate";
import { seedDemo } from "../../src/server/repos/postgres/seed";
import { assertTestDatabase, connectTestDb, TEST_DB } from "./env";

export default async function setup(): Promise<void> {
  if (!TEST_DB) return;
  const sql = connectTestDb({ max: 1 });
  try {
    // On the same connection as the drop: never drop schema app anywhere but the _test database.
    await assertTestDatabase(sql);
    await sql`drop schema if exists app cascade`;
    await migrate(sql, {
      dir: fileURLToPath(new URL("../../supabase/migrations", import.meta.url)),
      log: () => {},
    });
    await seedDemo(sql);
  } finally {
    await sql.end({ timeout: 5 });
  }
}
