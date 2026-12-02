import { z } from "zod";
import { IdentityError, type EmailProof, type Identity, type IdentityProvider } from "../types";

// Supabase Auth (GoTrue) over plain fetch: two calls, no SDK, no Supabase session kept.
// Endpoints and fields checked against supabase/auth (internal/api/otp.go, verify.go) and
// supabase/auth-js (signInWithOtp, verifyOtp) on 2026-12-02:
//   POST /auth/v1/otp     { email, create_user }            -> 200; 429 when rate limited
//   POST /auth/v1/verify  { type: "email", email, token }    -> 200 { user: { id, email }, ... }
//                                                            -> 403 when invalid, used or expired
// The link's token_hash form is not used: Supabase derives it from the address and the 6-digit
// code, so it would be a second way to guess the same code (round-1 review).
// 401/404/405 mean our configuration is wrong (key, URL), not the address: "unavailable", never
// swallowed as a per-address refusal.
// The key goes in the `apikey` header only (Supabase: publishable keys are not JWTs and are not
// sent as `Authorization: Bearer`). The response's access and refresh tokens are ignored.

const TIMEOUT_MS = 8000;
/** Plain http is accepted only for a provider on this machine (the tests' stand-in). */
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
const CONFIG_ERRORS = new Set([401, 404, 405]);
/** Supabase error codes on a send that mean the project's settings, not the address, are wrong. */
const CONFIG_ERROR_CODES = new Set(["email_provider_disabled"]);

const VerifyResponse = z.object({
  user: z.object({ id: z.uuid(), email: z.string().min(3).max(320) }),
});

export interface SupabaseIdentityOptions {
  url: string;
  key: string;
  fetchImpl?: typeof fetch;
}

export function createSupabaseIdentity({
  url,
  key,
  fetchImpl = fetch,
}: SupabaseIdentityOptions): IdentityProvider {
  let base: URL;
  try {
    base = new URL(url);
  } catch {
    throw new Error("SUPABASE_URL is not a valid URL");
  }
  if (base.protocol !== "https:" && !(base.protocol === "http:" && LOCAL_HOSTS.has(base.hostname))) {
    throw new Error("SUPABASE_URL must use https");
  }
  const root = base.origin + base.pathname.replace(/\/+$/, "");

  async function post(path: string, body: unknown): Promise<Response> {
    try {
      return await fetchImpl(`${root}/auth/v1/${path}`, {
        method: "POST",
        headers: { apikey: key, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
        cache: "no-store",
        redirect: "error",
      });
    } catch {
      throw new IdentityError("unavailable");
    }
  }

  async function discard(res: Response): Promise<void> {
    await res.body?.cancel().catch(() => {});
  }

  /** The `error_code` of an error response, or null. Never logged: it is only compared. */
  async function errorCodeOf(res: Response): Promise<string | null> {
    try {
      const body = (await res.json()) as { error_code?: unknown };
      return typeof body?.error_code === "string" ? body.error_code : null;
    } catch {
      return null;
    }
  }

  return {
    async sendSignInEmail(email) {
      const res = await post("otp", { email, create_user: true });
      const isClientError = res.status >= 400 && res.status < 500;
      const code = !res.ok && isClientError ? await errorCodeOf(res) : null;
      await discard(res);
      if (res.ok) return;
      if (res.status === 429) throw new IdentityError("rate_limited");
      if (CONFIG_ERRORS.has(res.status)) throw new IdentityError("unavailable");
      if (code !== null && CONFIG_ERROR_CODES.has(code)) throw new IdentityError("unavailable");
      if (isClientError) throw new IdentityError("rejected");
      throw new IdentityError("unavailable");
    },

    async verifyEmail(proof: EmailProof): Promise<Identity> {
      const res = await post("verify", { type: "email", email: proof.email, token: proof.code });
      if (!res.ok) {
        await discard(res);
        if (res.status === 429) throw new IdentityError("rate_limited");
        if (CONFIG_ERRORS.has(res.status)) throw new IdentityError("unavailable");
        if (res.status >= 400 && res.status < 500) throw new IdentityError("invalid_token");
        throw new IdentityError("unavailable");
      }
      let json: unknown;
      try {
        json = await res.json();
      } catch {
        throw new IdentityError("unavailable");
      }
      const parsed = VerifyResponse.safeParse(json);
      if (!parsed.success) throw new IdentityError("unavailable");
      return { subject: parsed.data.user.id, email: parsed.data.user.email.toLowerCase() };
    },
  };
}
