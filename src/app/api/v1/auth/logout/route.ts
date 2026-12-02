import { authCookies } from "@/server/auth/session";
import { authService } from "@/server/container";
import { assertSameOrigin, handle, jsonNoStore, readJsonBody } from "@/server/http";
import { BODY_LIMITS } from "@/shared/schemas";

// Ends this browser's session. Idempotent; works with sign-in off (clears the cookie).
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handle("POST /api/v1/auth/logout", async () => {
    assertSameOrigin(request);
    await readJsonBody(request, BODY_LIMITS.auth);
    await authService.signOut(authCookies());
    return jsonNoStore({ ok: true });
  });
}
