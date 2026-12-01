import { aiService } from "@/server/container";
import { handle, jsonNoStore, parseBody, readJsonBody } from "@/server/http";
import type { DetectBreedResponse } from "@/shared/api/dto";
import { BODY_LIMITS, DetectBreedRequestSchema } from "@/shared/schemas";

export async function POST(request: Request) {
  return handle("POST /api/v1/detect-breed", async () => {
    // Bad input is rejected (400/413/415); a provider failure is answered as "no pet found".
    const input = parseBody(
      DetectBreedRequestSchema,
      await readJsonBody(request, BODY_LIMITS.detectBreed)
    );
    const result = await aiService.detectBreed(input.imageDataUrl);
    return jsonNoStore(result satisfies DetectBreedResponse);
  });
}
