import { aiService } from "@/server/container";
import { visitorSession } from "@/server/demo-session";
import { handle, jsonNoStore, parseBody, readJsonBody } from "@/server/http";
import type { AnalyzeCoatResponse } from "@/shared/api/dto";
import { AnalyzeCoatRequestSchema, BODY_LIMITS } from "@/shared/schemas";

export async function POST(request: Request) {
  return handle("POST /api/v1/analyze-coat", async () => {
    const input = parseBody(
      AnalyzeCoatRequestSchema,
      await readJsonBody(request, BODY_LIMITS.analyzeCoat)
    );
    const assessment = await aiService.analyzeCoat(visitorSession(), input);
    return jsonNoStore({ assessment } satisfies AnalyzeCoatResponse);
  });
}
