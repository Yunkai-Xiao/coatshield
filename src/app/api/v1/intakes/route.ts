import { intakeService } from "@/server/container";
import { visitorSession } from "@/server/demo-session";
import { toIntakeCreatedDTO, toIntakeDTO } from "@/server/dto";
import { handle, jsonNoStore, parseBody, readJsonBody } from "@/server/http";
import type { IntakeCreatedResponse, IntakeListResponse } from "@/shared/api/dto";
import { BODY_LIMITS, CreateIntakeRequestSchema } from "@/shared/schemas";

// The list depends on the visitor's sandbox cookie: never prerender or cache it.
export const dynamic = "force-dynamic";

export async function GET() {
  return handle("GET /api/v1/intakes", async () => {
    const intakes = await intakeService.list(visitorSession());
    return jsonNoStore({ intakes: intakes.map(toIntakeDTO) } satisfies IntakeListResponse);
  });
}

export async function POST(request: Request) {
  return handle("POST /api/v1/intakes", async () => {
    const input = parseBody(
      CreateIntakeRequestSchema,
      await readJsonBody(request, BODY_LIMITS.intakeCreate)
    );
    const record = await intakeService.create(visitorSession(), input);
    return jsonNoStore({ intake: toIntakeCreatedDTO(record) } satisfies IntakeCreatedResponse, {
      status: 201,
    });
  });
}
