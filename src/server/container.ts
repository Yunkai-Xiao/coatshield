import "server-only";
// Composition root: the only file that picks implementations.
// Switch 1, DATABASE_URL: unset, the JSON demo store (exactly as before Phase 3); set, Postgres.
// There is no fallback from one to the other: if Postgres is configured and unreachable, the API
// answers 503.
// Switch 2, sign-in: on only when DATABASE_URL, SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY are all
// set (accounts need Postgres; the JSON store has none). Off, /api/v1/auth/* answer 503, except
// sign-out, which still deletes the session row whenever Postgres is configured.
// Switch 3, the test login (docs/plans/2026-12-02-test-login.md): on only when DATABASE_URL,
// AUTH_TEST_LOGIN_EMAIL and AUTH_TEST_LOGIN_PASSWORD are all set and valid; independent of switch 2.
import { liveAi } from "./ai/provider";
import { createSupabaseIdentity } from "./auth/supabase/identity";
import type { IdentityProvider } from "./auth/types";
import { serverEnv } from "./config/env";
import { errorFields, logEvent } from "./log";
import { jsonRepos } from "./repos/json";
import { pingDatabase, postgresAccounts, postgresRepos } from "./repos/postgres";
import type { Repos } from "./repos/types";
import { createAiService, newVaccineVerificationId } from "./services/ai";
import { createAuthService, parseTestLogin, type TestLogin } from "./services/auth";
import { createHealthService } from "./services/health";
import { createIntakeService, newIntakeId } from "./services/intakes";
import { createSalonService } from "./services/salon";

const usePostgres = Boolean(serverEnv.databaseUrl());
const repos: Repos = usePostgres ? postgresRepos() : jsonRepos;

export const intakeService = createIntakeService({
  repos,
  ai: liveAi,
  now: () => new Date(),
  newId: newIntakeId,
});

export const salonService = createSalonService({ repos, ai: liveAi });

export const aiService = createAiService({
  repos,
  ai: liveAi,
  now: () => new Date(),
  newVerificationId: newVaccineVerificationId,
});

export const healthService = createHealthService({
  store: usePostgres ? "postgres" : "json",
  ping: usePostgres ? pingDatabase : async () => true,
});

const supabaseUrl = serverEnv.supabaseUrl();
const supabaseKey = serverEnv.supabasePublishableKey();

/** The identity provider, or null when sign-in is off. A malformed SUPABASE_URL turns sign-in off
 *  (logged) instead of breaking every route that imports this module. */
function identityProvider(): IdentityProvider | null {
  if (!usePostgres || !supabaseUrl || !supabaseKey) return null;
  try {
    return createSupabaseIdentity({ url: supabaseUrl, key: supabaseKey });
  } catch (err) {
    logEvent("error", "auth.config_invalid", errorFields(err));
    return null;
  }
}

const identity = identityProvider();

/** The stopgap test account, or null. Needs Postgres; a bad value turns it off (logged), never throws. */
function testLogin(): TestLogin | null {
  const parsed = parseTestLogin(serverEnv.authTestLoginEmail(), serverEnv.authTestLoginPassword());
  if (parsed === null) return null;
  if (parsed === "invalid" || !usePostgres) {
    logEvent("error", "auth.test_login_config_invalid");
    return null;
  }
  return parsed;
}

export const authService = createAuthService({
  accounts: usePostgres ? postgresAccounts() : null,
  identity,
  testLogin: testLogin(),
  now: () => new Date(),
});
