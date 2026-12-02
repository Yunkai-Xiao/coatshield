import { authCookies } from "@/server/auth/session";
import { authService } from "@/server/container";
import { assertSameOrigin, handle, jsonNoStore, parseBody, readJsonBody } from "@/server/http";
import type { ConfirmResponse } from "@/shared/api/dto";
import { BODY_LIMITS, ConfirmRequestSchema } from "@/shared/schemas";

// Verifies the emailed code (typed, or carried by the link) and starts a session (sets cs_session).
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handle("POST /api/v1/auth/confirm", async () => {
    assertSameOrigin(request);
    const proof = parseBody(ConfirmRequestSchema, await readJsonBody(request, BODY_LIMITS.auth));
    const { next } = await authService.confirm(authCookies(), proof);
    return jsonNoStore({ ok: true, next } satisfies ConfirmResponse);
  });
}
