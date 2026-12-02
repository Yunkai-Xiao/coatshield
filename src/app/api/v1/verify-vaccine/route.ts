import { aiService } from "@/server/container";
import { visitorSession } from "@/server/demo-session";
import { handle, jsonNoStore, parseBody, readJsonBody } from "@/server/http";
import type { VerifyVaccineResponse } from "@/shared/api/dto";
import { BODY_LIMITS, VerifyVaccineRequestSchema } from "@/shared/schemas";

// A check that reads a record stores a verification in the visitor's sandbox (and may set its
// cookie): never prerender or cache it.
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handle("POST /api/v1/verify-vaccine", async () => {
    const input = parseBody(
      VerifyVaccineRequestSchema,
      await readJsonBody(request, BODY_LIMITS.verifyVaccine)
    );
    const { vaccine, verification } = await aiService.verifyVaccine(
      visitorSession(),
      input.imageDataUrl
    );
    return jsonNoStore({ vaccine, verification } satisfies VerifyVaccineResponse);
  });
}
