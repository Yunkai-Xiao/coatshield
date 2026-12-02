import { healthService } from "@/server/container";
import { handle, jsonNoStore } from "@/server/http";
import type { HealthResponse } from "@/shared/api/dto";

// Checks the store on every request: never prerender or cache it. Reads nothing from the request.
export const dynamic = "force-dynamic";

export async function GET() {
  return handle("GET /api/v1/health", async () =>
    jsonNoStore((await healthService.check()) satisfies HealthResponse)
  );
}
