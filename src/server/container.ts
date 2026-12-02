import "server-only";
// Composition root: the only file that picks implementations. DATABASE_URL is the switch: unset,
// the JSON demo store (exactly as before Phase 3); set, Postgres. There is no fallback from one
// to the other: if Postgres is configured and unreachable, the API answers 503.
import { liveAi } from "./ai/provider";
import { serverEnv } from "./config/env";
import { jsonRepos } from "./repos/json";
import { pingDatabase, postgresRepos } from "./repos/postgres";
import type { Repos } from "./repos/types";
import { createAiService } from "./services/ai";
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

export const aiService = createAiService({ repos, ai: liveAi });

export const healthService = createHealthService({
  store: usePostgres ? "postgres" : "json",
  ping: usePostgres ? pingDatabase : async () => true,
});
