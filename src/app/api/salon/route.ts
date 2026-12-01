import { getSalonConfig, updateSalonPolicy } from "@/lib/store";
import { getActiveProvider } from "@/lib/ai-provider";
import { BODY_LIMITS, SalonPolicyUpdateSchema } from "@/shared/schemas";
import { errorResponse, jsonNoStore, parseBody, readJsonBody } from "@/server/http";
import { ensureDemoSession, readDemoSession } from "@/server/demo-session";

// The config depends on the visitor's sandbox cookie: never prerender or cache it.
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const salon = getSalonConfig(await readDemoSession());
    return jsonNoStore({ salon, activeProvider: getActiveProvider() });
  } catch (error) {
    return errorResponse(error, "GET salon error:");
  }
}

export async function PUT(request: Request) {
  try {
    const patch = parseBody(
      SalonPolicyUpdateSchema,
      await readJsonBody(request, BODY_LIMITS.salonUpdate)
    );
    const salon = updateSalonPolicy(await ensureDemoSession(), patch);
    return jsonNoStore({ salon, activeProvider: getActiveProvider() });
  } catch (error) {
    return errorResponse(error, "PUT salon error:");
  }
}
