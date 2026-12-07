import "server-only";
// The Postgres repos for the app: the demo salon, over the current client (per process on Node,
// per request on Cloudflare Workers; see ./client). Picked by src/server/container.ts when
// DATABASE_URL is set. The container builds these once, so every method resolves the client at
// call time instead of keeping the one that existed when the module loaded.
import type { Sql } from "postgres";
import { DEMO_SALON_ID } from "@/server/demo/seed-data";
import { errorFields, logEvent } from "@/server/log";
import type { AccountRepo, Repos } from "../types";
import { createPostgresAccounts } from "./accounts";
import { getSql } from "./client";
import { guard } from "./errors";
import { createPostgresRepos } from "./repos";

const reposBySql = new WeakMap<Sql, Repos>();
const accountsBySql = new WeakMap<Sql, AccountRepo>();

function currentRepos(): Repos {
  const sql = getSql();
  let repos = reposBySql.get(sql);
  if (!repos) {
    repos = createPostgresRepos({ sql, salonId: DEMO_SALON_ID });
    reposBySql.set(sql, repos);
  }
  return repos;
}

function currentAccounts(): AccountRepo {
  const sql = getSql();
  let accounts = accountsBySql.get(sql);
  if (!accounts) {
    accounts = createPostgresAccounts({ sql });
    accountsBySql.set(sql, accounts);
  }
  return accounts;
}

export const postgresRepos = (): Repos => ({
  intakes: {
    list: (scope) => currentRepos().intakes.list(scope),
    exists: (scope, id) => currentRepos().intakes.exists(scope, id),
    add: (scope, record, options) => currentRepos().intakes.add(scope, record, options),
    update: (scope, id, patch) => currentRepos().intakes.update(scope, id, patch),
    remove: (scope, id) => currentRepos().intakes.remove(scope, id),
  },
  salons: {
    get: (scope) => currentRepos().salons.get(scope),
    updatePolicy: (scope, patch) => currentRepos().salons.updatePolicy(scope, patch),
  },
  vaccineVerifications: {
    issue: (scope, verification) => currentRepos().vaccineVerifications.issue(scope, verification),
    find: (scope, id, now) => currentRepos().vaccineVerifications.find(scope, id, now),
  },
});

export const postgresAccounts = (): AccountRepo => ({
  signIn: (input) => currentAccounts().signIn(input),
  findSessionUser: (sessionId, now) => currentAccounts().findSessionUser(sessionId, now),
  touchSession: (sessionId, now, minIntervalMs) =>
    currentAccounts().touchSession(sessionId, now, minIntervalMs),
  deleteSession: (sessionId) => currentAccounts().deleteSession(sessionId),
  hit: (key, windowMs, now) => currentAccounts().hit(key, windowMs, now),
});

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
