import { authCookies } from "@/server/auth/session";
import { authService } from "@/server/container";
import { handle, jsonNoStore } from "@/server/http";
import type { MeResponse } from "@/shared/api/dto";

// Who is signed in (the real check behind the /dashboard redirect in src/proxy.ts). Never sends
// the user's id. `salon` stays null until Phase 4a-2.
export const dynamic = "force-dynamic";

export async function GET() {
  return handle("GET /api/v1/me", async () => {
    const user = await authService.currentUser(authCookies());
    return jsonNoStore({
      auth: authService.status(),
      user: user ? { email: user.email } : null,
      salon: null,
    } satisfies MeResponse);
  });
}
