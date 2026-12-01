import { intakeService } from "@/server/container";
import { visitorSession } from "@/server/demo-session";
import { toIntakeDTO } from "@/server/dto";
import { handle, jsonNoStore, notFound, parseBody, readJsonBody } from "@/server/http";
import type { IntakeUpdatedResponse, OkResponse } from "@/shared/api/dto";
import { BODY_LIMITS, IntakeIdSchema, PatchIntakeRequestSchema } from "@/shared/schemas";

type Context = { params: Promise<{ id: string }> };

/** A malformed id is answered exactly like an unknown one. */
async function intakeId(context: Context): Promise<string> {
  const { id } = await context.params;
  if (!IntakeIdSchema.safeParse(id).success) throw notFound("Intake not found");
  return id;
}

export async function PATCH(request: Request, context: Context) {
  return handle("PATCH /api/v1/intakes/[id]", async () => {
    const id = await intakeId(context);
    const patch = parseBody(
      PatchIntakeRequestSchema,
      await readJsonBody(request, BODY_LIMITS.intakePatch)
    );
    const updated = await intakeService.patch(visitorSession(), id, patch);
    return jsonNoStore({ intake: toIntakeDTO(updated) } satisfies IntakeUpdatedResponse);
  });
}

export async function DELETE(_request: Request, context: Context) {
  return handle("DELETE /api/v1/intakes/[id]", async () => {
    await intakeService.remove(visitorSession(), await intakeId(context));
    return jsonNoStore({ ok: true } satisfies OkResponse);
  });
}
