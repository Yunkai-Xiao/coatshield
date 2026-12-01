import { aiService } from "@/server/container";
import { handle, jsonNoStore, parseBody, readJsonBody } from "@/server/http";
import type { VerifyVaccineResponse } from "@/shared/api/dto";
import { BODY_LIMITS, VerifyVaccineRequestSchema } from "@/shared/schemas";

export async function POST(request: Request) {
  return handle("POST /api/v1/verify-vaccine", async () => {
    const input = parseBody(
      VerifyVaccineRequestSchema,
      await readJsonBody(request, BODY_LIMITS.verifyVaccine)
    );
    const vaccine = await aiService.verifyVaccine(input.imageDataUrl);
    return jsonNoStore({ vaccine } satisfies VerifyVaccineResponse);
  });
}
