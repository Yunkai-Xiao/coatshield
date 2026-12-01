import { analyzeCoatPhoto } from "@/lib/ai-provider";
import { getSalonConfig } from "@/lib/store";
import { AnalyzeCoatRequestSchema, BODY_LIMITS } from "@/shared/schemas";
import { errorResponse, jsonNoStore, parseBody, readJsonBody } from "@/server/http";
import { readDemoSession } from "@/server/demo-session";

export async function POST(request: Request) {
  try {
    const input = parseBody(
      AnalyzeCoatRequestSchema,
      await readJsonBody(request, BODY_LIMITS.analyzeCoat)
    );
    const salon = getSalonConfig(await readDemoSession());
    const assessment = await analyzeCoatPhoto({
      breed: input.breed,
      weightLbs: input.weightLbs,
      ageYears: input.ageYears,
      weeksSinceLastGroom: input.weeksSinceLastGroom,
      brushFrequency: input.brushFrequency,
      imageDataUrl: input.imageDataUrl,
      dematRatePer15Min: salon.dematRatePer15Min,
    });
    return jsonNoStore({ assessment });
  } catch (error) {
    return errorResponse(error, "analyze-coat error:");
  }
}
