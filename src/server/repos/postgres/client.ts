import "server-only";
// The app's one Postgres client per process. Nothing connects until the first query, so
// `next build` and cold starts that never touch the database pay nothing.
import postgres, { type Sql } from "postgres";
import { serverEnv } from "@/server/config/env";
import { sslOptions } from "./connection-options";

// Held on globalThis so every route bundle in this process shares one pool.
declare global {
  var __coatshieldSql: Sql | undefined;
}

export function getSql(): Sql {
  if (globalThis.__coatshieldSql) return globalThis.__coatshieldSql;
  const url = serverEnv.databaseUrl();
  if (!url) throw new Error("DATABASE_URL is not set");
  const sql = postgres(url, {
    // Production goes through Supabase's transaction pooler: few connections per instance, and
    // no prepared statements (a transaction pooler cannot keep them).
    max: 5,
    idle_timeout: 20,
    max_lifetime: 300,
    connect_timeout: 10,
    prepare: false,
    // One query at a time per connection: postgres.js warns that Supavisor before 2.10 hangs on
    // pipelined queries in transaction mode. The bounds below keep a stuck pooler, or a pool whose
    // five connections are all busy, from hanging a request: waiting for a connection (also for
    // sql.begin) gives QUEUE_TIMEOUT, a query that runs too long QUERY_TIMEOUT; both answer 503.
    max_pipeline: 1,
    queue_timeout: 5,
    query_timeout: 15,
    // Local: no TLS; remote: at least `require`; a URL asking for verification keeps it.
    ...sslOptions(url),
    onnotice: () => {},
  });
  globalThis.__coatshieldSql = sql;
  return sql;
}
