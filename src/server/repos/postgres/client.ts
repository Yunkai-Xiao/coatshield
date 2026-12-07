import "server-only";
// The app's Postgres client: one per process on Node (local, CI, tests), one per request on
// Cloudflare Workers. Nothing connects until the first query, so `next build` and cold starts
// that never touch the database pay nothing.
//
// On Workers the client goes through the Hyperdrive binding (wrangler.jsonc `hyperdrive`), not
// straight to Supabase: Workers' own TLS sockets trust only public certificate authorities, and
// Supabase's poolers present a certificate from Supabase's private root CA. Hyperdrive makes the
// TLS connection to the database itself and pools it near the database (caching is off). The
// Worker-to-Hyperdrive leg is inside Cloudflare, so the client uses no TLS options of its own.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import postgres, { type Sql } from "postgres";
import { serverEnv } from "@/server/config/env";
import { sslOptions } from "./connection-options";

// Node: held on globalThis so every route bundle in this process shares one pool.
declare global {
  var __coatshieldSql: Sql | undefined;
}

const OPTIONS = {
  // Direct connections (Node) go through Supabase's transaction pooler: few connections per
  // instance, and no prepared statements (a transaction pooler cannot keep them). Through
  // Hyperdrive, create() turns prepared statements back on.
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
} as const;

function create(url: string, viaHyperdrive = false): Sql {
  return postgres(url, {
    ...OPTIONS,
    // Local: no TLS; remote: at least `require`; a URL asking for verification keeps it.
    // Hyperdrive's connection string is already what the driver must use as is, and Hyperdrive
    // needs prepared statements: with `prepare: false` postgres.js sends extra parameter-type
    // messages that Hyperdrive's transaction pooling does not reliably support (Cloudflare's
    // postgres.js guide). Hyperdrive itself keeps prepared statements working across its pool.
    ...(viaHyperdrive ? { prepare: true } : sslOptions(url)),
    onnotice: () => {},
  });
}

interface HyperdriveBinding {
  connectionString: string;
}

/** The Hyperdrive binding's connection string, or undefined when the Worker has none. */
function hyperdriveUrl(env: unknown): string | undefined {
  const binding = (env as { HYPERDRIVE?: HyperdriveBinding } | undefined)?.HYPERDRIVE;
  return binding?.connectionString || undefined;
}

// Workers: a connection opened in one request cannot be used in another, so the client is per
// request, keyed by that request's ExecutionContext. It is not closed here: the runtime closes
// its sockets when the request ends.
const perRequest = new WeakMap<object, Sql>();

export function getSql(): Sql {
  const url = serverEnv.databaseUrl();
  if (!url) throw new Error("DATABASE_URL is not set");
  if (serverEnv.isCloudflare()) {
    const { ctx, env } = getCloudflareContext();
    const key: object = ctx;
    let sql = perRequest.get(key);
    if (!sql) {
      // DATABASE_URL stays the switch (container.ts); the connection itself uses Hyperdrive.
      const viaHyperdrive = hyperdriveUrl(env);
      sql = viaHyperdrive ? create(viaHyperdrive, true) : create(url);
      perRequest.set(key, sql);
    }
    return sql;
  }
  if (!globalThis.__coatshieldSql) globalThis.__coatshieldSql = create(url);
  return globalThis.__coatshieldSql;
}
