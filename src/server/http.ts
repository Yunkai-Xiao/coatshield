import "server-only";
import { NextResponse } from "next/server";
import type { z } from "zod";
import { badOrigin, HttpError } from "./errors";
import { errorFields, logEvent } from "./log";

// Re-exported so existing imports from "@/server/http" keep working.
export { HttpError, notFound, type IssueSummary } from "./errors";

/**
 * Reads a JSON request body, refusing anything that is not `application/json`
 * or that exceeds `maxBytes`. The size is checked against Content-Length first
 * and then counted while streaming, so a chunked body cannot bypass the cap.
 */
export async function readJsonBody(request: Request, maxBytes: number): Promise<unknown> {
  // The media type before any parameters (e.g. "; charset=utf-8") must be exactly application/json.
  const mediaType = (request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (mediaType !== "application/json") {
    throw new HttpError(415, "unsupported_media_type", "Content-Type must be application/json");
  }

  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw new HttpError(413, "payload_too_large", "Request body is too large");
  }

  if (!request.body) throw new HttpError(400, "invalid_json", "Request body is missing");

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      throw new HttpError(413, "payload_too_large", "Request body is too large");
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    throw new HttpError(400, "invalid_json", "Request body is not valid JSON");
  }
}

/** Validates `data` against `schema`, throwing a 400 HttpError that lists the failing fields. */
export function parseBody<S extends z.ZodType>(schema: S, data: unknown): z.infer<S> {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new HttpError(
      400,
      "invalid_body",
      "Invalid request body",
      result.error.issues.map((i) => ({ path: i.path.map(String).join("."), message: i.message }))
    );
  }
  return result.data;
}

/**
 * CSRF guard for cookie-authenticated mutations: the Origin header must name this host (the
 * comparison Next applies to Server Actions), and a Sec-Fetch-Site header, if sent, must say
 * same-origin. Together with the application/json requirement and SameSite=Lax cookies.
 */
export function assertSameOrigin(request: Request): void {
  const origin = request.headers.get("origin");
  if (!origin || origin === "null") throw badOrigin();
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw badOrigin();
  }
  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? new URL(request.url).host;
  if (!originHost || originHost !== host) throw badOrigin();
  const site = request.headers.get("sec-fetch-site");
  if (site !== null && site !== "same-origin") throw badOrigin();
}

/** JSON response that no shared cache may store (responses depend on the visitor's cookie). */
export function jsonNoStore(data: unknown, init?: { status?: number }) {
  return NextResponse.json(data, {
    status: init?.status ?? 200,
    headers: { "Cache-Control": "private, no-store" },
  });
}

/**
 * Converts any thrown value into a JSON error response. 4xx responses are not logged; a 500 is
 * logged with the route and the error's class name only (never its message or the request).
 */
export function errorResponse(err: unknown, route: string) {
  if (err instanceof HttpError) {
    return jsonNoStore(
      { error: err.message, code: err.code, ...(err.issues ? { issues: err.issues } : {}) },
      { status: err.status }
    );
  }
  logEvent("error", "api.error", { route, status: 500, code: "server_error", ...errorFields(err) });
  return jsonNoStore({ error: "Server error", code: "server_error" }, { status: 500 });
}

/** Runs a route handler body, turning anything it throws into a JSON error response. */
export async function handle(route: string, fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (err) {
    return errorResponse(err, route);
  }
}
