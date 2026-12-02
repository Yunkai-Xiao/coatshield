// The health check behind GET /api/v1/health: which store answers, and whether it is reachable.
// Used by an uptime monitor (which also keeps a free database from pausing).
import type { HealthResponse } from "@/shared/api/dto";
import { serviceUnavailable } from "../errors";

export interface HealthServiceDeps {
  store: HealthResponse["store"];
  /** True when the store answers (Postgres: reachable and seeded). Must not throw. */
  ping: () => Promise<boolean>;
}

export function createHealthService({ store, ping }: HealthServiceDeps) {
  return {
    async check(): Promise<HealthResponse> {
      if (!(await ping())) throw serviceUnavailable();
      return { ok: true, store };
    },
  };
}
