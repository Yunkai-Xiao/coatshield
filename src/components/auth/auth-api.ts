// Browser calls to the sign-in API (same origin, JSON). No React, no server code.
import type { ApiErrorCode, MeResponse } from "@/shared/api/dto";
import { apiPaths } from "@/shared/api/paths";

export type PostResult<T> = { ok: true; body: T } | { ok: false; code: ApiErrorCode | "network" };

export async function postJson<T>(path: string, body: unknown): Promise<PostResult<T>> {
  try {
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      credentials: "same-origin",
      cache: "no-store",
    });
    const json = (await res.json().catch(() => null)) as (T & { code?: ApiErrorCode }) | null;
    if (res.ok && json) return { ok: true, body: json };
    return { ok: false, code: json?.code ?? "server_error" };
  } catch {
    return { ok: false, code: "network" };
  }
}

/** GET /api/v1/me; null when the request failed. */
export async function fetchMe(): Promise<MeResponse | null> {
  try {
    const res = await fetch(apiPaths.me, { credentials: "same-origin", cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as MeResponse;
  } catch {
    return null;
  }
}
