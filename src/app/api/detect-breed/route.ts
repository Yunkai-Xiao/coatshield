import { detectBreedWithLLM } from "@/lib/ai-provider";
import { BREED_OPTIONS } from "@/lib/breeds";
import { BODY_LIMITS, DetectBreedRequestSchema } from "@/shared/schemas";
import { errorResponse, jsonNoStore, parseBody, readJsonBody } from "@/server/http";

export async function POST(request: Request) {
  let input;
  try {
    input = parseBody(
      DetectBreedRequestSchema,
      await readJsonBody(request, BODY_LIMITS.detectBreed)
    );
  } catch (error) {
    // Bad input is rejected (400/413/415), not answered as "no pet found".
    return errorResponse(error, "detect-breed error:");
  }

  try {
    const result = await detectBreedWithLLM(
      input.imageDataUrl,
      BREED_OPTIONS.map((b) => b.id)
    );
    return jsonNoStore(result);
  } catch (error) {
    // A provider failure falls back to the in-browser result, as before.
    console.error("detect-breed error:", error instanceof Error ? error.message : "unknown error");
    return jsonNoStore({ providerUsed: "demo", petFound: false });
  }
}
