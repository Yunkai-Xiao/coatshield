import { salonService } from "@/server/container";
import { visitorSession } from "@/server/demo-session";
import { toSalonDTO } from "@/server/dto";
import { handle, jsonNoStore, parseBody, readJsonBody } from "@/server/http";
import type { SalonResponse } from "@/shared/api/dto";
import { BODY_LIMITS, SalonPolicyUpdateSchema } from "@/shared/schemas";

// The config depends on the visitor's sandbox cookie: never prerender or cache it.
export const dynamic = "force-dynamic";

export async function GET() {
  return handle("GET /api/v1/salon", async () => {
    const { salon, activeProvider, agreementVersion } = await salonService.get(visitorSession());
    return jsonNoStore({
      salon: toSalonDTO(salon),
      activeProvider,
      agreementVersion,
    } satisfies SalonResponse);
  });
}

export async function PUT(request: Request) {
  return handle("PUT /api/v1/salon", async () => {
    const patch = parseBody(
      SalonPolicyUpdateSchema,
      await readJsonBody(request, BODY_LIMITS.salonUpdate)
    );
    const { salon, activeProvider, agreementVersion } = await salonService.updatePolicy(
      visitorSession(),
      patch
    );
    return jsonNoStore({
      salon: toSalonDTO(salon),
      activeProvider,
      agreementVersion,
    } satisfies SalonResponse);
  });
}
