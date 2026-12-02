import { authCookies } from "@/server/auth/session";
import { authService } from "@/server/container";
import { assertSameOrigin, handle, jsonNoStore, parseBody, readJsonBody } from "@/server/http";
import type { ConfirmResponse } from "@/shared/api/dto";
import { BODY_LIMITS, PasswordSignInRequestSchema } from "@/shared/schemas";

// The temporary test account's sign-in (docs/plans/2026-12-02-test-login.md): checks the address
// and password set in the environment and starts a session (sets cs_session). 503 when it is off.
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handle("POST /api/v1/auth/password", async () => {
    assertSameOrigin(request);
    const input = parseBody(PasswordSignInRequestSchema, await readJsonBody(request, BODY_LIMITS.auth));
    const { next } = await authService.passwordSignIn(authCookies(), input);
    return jsonNoStore({ ok: true, next } satisfies ConfirmResponse);
  });
}
