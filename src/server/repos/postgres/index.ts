import "server-only";
// The Postgres repos for the app: the demo salon, over the process-wide client. Picked by
// src/server/container.ts when DATABASE_URL is set.
import { DEMO_SALON_ID } from "@/server/demo/seed-data";
import { errorFields, logEvent } from "@/server/log";
import type { AccountRepo, Repos } from "../types";
import { createPostgresAccounts } from "./accounts";
import { getSql } from "./client";
import { guard } from "./errors";
import { createPostgresRepos } from "./repos";

export const postgresRepos = (): Repos => createPostgresRepos({ sql: getSql(), salonId: DEMO_SALON_ID });

export const postgresAccounts = (): AccountRepo => createPostgresAccounts({ sql: getSql() });

/**
 * True when the database answers and the demo salon is seeded. Never throws. Retried once on a
 * connection error, like every read: an instance waking from a freeze can hold a dead socket.
 */
export async function pingDatabase(): Promise<boolean> {
  try {
    const sql = getSql();
    const rows = await guard(() => sql`select 1 from app.salons where id = ${DEMO_SALON_ID}`, {
      retry: true,
    });
    return rows.length === 1;
  } catch (err) {
    logEvent("error", "db.ping_failed", errorFields(err));
    return false;
  }
}
