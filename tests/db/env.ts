// Which database the database tests may use. Only TEST_DATABASE_URL is read, from the
// environment or else from .env.test.local; never DATABASE_URL or DATABASE_MIGRATION_URL. The URL
// is checked and turned into explicit connection fields (scripts/lib/test-database.mjs), and
// every client also confirms the database it reached before use.
import { fileURLToPath } from "node:url";
import postgres, { type ISql, type Sql } from "postgres";
import {
  parseTestDatabaseUrl,
  readTestDatabaseUrl,
  testDatabaseUrlOf,
  type TestDatabaseTarget,
} from "../../scripts/lib/test-database.mjs";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));

const rawUrl = readTestDatabaseUrl(ROOT);

/** The checked target, or undefined when no test database is configured. Throws if it is unsafe. */
export const TEST_DB: TestDatabaseTarget | undefined = rawUrl ? parseTestDatabaseUrl(rawUrl) : undefined;

/** The same target as a URL with no options (for DATABASE_URL in the API test). */
export const TEST_DB_URL: string | undefined = TEST_DB ? testDatabaseUrlOf(TEST_DB) : undefined;

/** A client built from the checked fields only (a URL's query options never reach the driver). */
export function connectTestDb(options: { max?: number } = {}): Sql {
  if (!TEST_DB) throw new Error("TEST_DATABASE_URL is not set");
  return postgres({
    host: TEST_DB.host,
    port: TEST_DB.port,
    database: TEST_DB.database,
    username: TEST_DB.username,
    password: TEST_DB.password,
    max: options.max ?? 4,
    prepare: false,
    onnotice: () => {},
  });
}

/** Throws unless the connection is to the checked _test database. Run before anything destructive. */
export async function assertTestDatabase(sql: ISql): Promise<void> {
  if (!TEST_DB) throw new Error("TEST_DATABASE_URL is not set");
  const [{ db }] = await sql<{ db: string }[]>`select current_database() as db`;
  if (db !== TEST_DB.database || !db.endsWith("_test")) {
    throw new Error("Connected to a database other than the configured _test database; refusing to continue");
  }
}
