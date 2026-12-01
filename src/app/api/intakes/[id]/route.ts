import { deleteIntake, isKnownIntakeId, updateIntake } from "@/lib/store";
import { BODY_LIMITS, IntakeIdSchema, PatchIntakeRequestSchema } from "@/shared/schemas";
import { errorResponse, HttpError, jsonNoStore, parseBody, readJsonBody } from "@/server/http";
import { ensureDemoSession, readDemoSession } from "@/server/demo-session";

const notFound = () => new HttpError(404, "not_found", "Intake not found");

/**
 * Resolves the visitor's sandbox for an intake they can see. The same 404 is returned
 * whether the id is in another visitor's sandbox or nowhere, and no session is created
 * for an id the visitor cannot see.
 */
async function sandboxForVisibleIntake(id: string): Promise<string> {
  if (!IntakeIdSchema.safeParse(id).success) throw notFound();
  if (!isKnownIntakeId(await readDemoSession(), id)) throw notFound();
  return ensureDemoSession();
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    if (!IntakeIdSchema.safeParse(id).success) throw notFound();
    const patch = parseBody(
      PatchIntakeRequestSchema,
      await readJsonBody(request, BODY_LIMITS.intakePatch)
    );
    const sid = await sandboxForVisibleIntake(id);
    const updated = updateIntake(sid, id, {
      status: patch.status,
      internalGroomerNote: patch.internalGroomerNote,
    });
    if (!updated) throw notFound();
    return jsonNoStore({ intake: updated });
  } catch (error) {
    return errorResponse(error, "PATCH intake error:");
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const sid = await sandboxForVisibleIntake(id);
    if (!deleteIntake(sid, id)) throw notFound();
    return jsonNoStore({ ok: true });
  } catch (error) {
    return errorResponse(error, "DELETE intake error:");
  }
}
