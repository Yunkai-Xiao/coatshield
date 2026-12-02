import { authCookies } from "@/server/auth/session";
import { authService } from "@/server/container";
import { assertSameOrigin, handle, jsonNoStore, parseBody, readJsonBody } from "@/server/http";
import { BODY_LIMITS, SignInEmailRequestSchema } from "@/shared/schemas";

// Sends a sign-in email (link and 6-digit code). Same answer for any well-formed address.
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handle("POST /api/v1/auth/email", async () => {
    assertSameOrigin(request);
    const input = parseBody(SignInEmailRequestSchema, await readJsonBody(request, BODY_LIMITS.auth));
    await authService.requestEmail(authCookies(), input);
    return jsonNoStore({ ok: true });
  });
}
