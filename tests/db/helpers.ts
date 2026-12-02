// Shared helpers for the database suites. Each file creates its own salon (random id), so files
// run in parallel without truncating anything.
import { randomUUID } from "node:crypto";
import type { Sql } from "postgres";
import { afterAll, beforeAll, describe } from "vitest";
import type { IntakeRecord } from "@/lib/types";
import { seedDemo } from "@/server/repos/postgres/seed";
import { TEST_SALON } from "../helpers/fixtures";
import { assertTestDatabase, connectTestDb, TEST_DB } from "./env";

/** `describe` with a test database, `describe.skip` without. */
export const describeDb = TEST_DB ? describe : describe.skip;

/**
 * A client for the enclosing suite: opened in beforeAll, closed in afterAll (so a skipped suite
 * never connects). Call the returned function inside tests and hooks.
 */
export function useTestSql(options: { max?: number } = {}): () => Sql {
  let sql: Sql | undefined;
  beforeAll(async () => {
    sql = connectTestDb(options);
    await assertTestDatabase(sql);
  });
  afterAll(async () => {
    await sql?.end({ timeout: 5 });
  });
  return () => {
    if (!sql) throw new Error("The test database client is not open");
    return sql;
  };
}

/** A new salon (TEST_SALON under a random id and slug) with these shared seed cards. */
export async function createTestSalon(
  sql: Sql,
  seeds: IntakeRecord[] = []
): Promise<{ salonId: string; slug: string }> {
  const salonId = randomUUID();
  const slug = `test-${salonId.slice(0, 8)}`;
  await seedDemo(sql, {
    salonId,
    salon: { ...TEST_SALON, slug },
    intakes: seeds.map((seed) => ({ ...seed, salonSlug: slug })),
  });
  return { salonId, slug };
}
