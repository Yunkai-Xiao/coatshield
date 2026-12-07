// The Worker's request-body guard (cloudflare/body-guard.mjs), applied before OpenNext buffers
// the body: no declared size → 411, too large → 413, everything else passes through.
import { describe, expect, test } from "vitest";
import { MAX_BODY_BYTES, rejectOversizedBody } from "../../cloudflare/body-guard.mjs";
import { BODY_LIMITS } from "@/shared/schemas";

const URL = "https://groomshield.aokanalab.com/api/v1/intakes";

function post(headers: Record<string, string>, body: BodyInit | null = "{}") {
  return new Request(URL, { method: "POST", headers, body });
}

describe("rejectOversizedBody", () => {
  test("leaves room for the largest per-route limit", () => {
    expect(MAX_BODY_BYTES).toBeGreaterThanOrEqual(Math.max(...Object.values(BODY_LIMITS)));
  });

  test("GET, HEAD and body-less requests pass", () => {
    expect(rejectOversizedBody(new Request(URL))).toBeNull();
    expect(rejectOversizedBody(new Request(URL, { method: "HEAD" }))).toBeNull();
    expect(rejectOversizedBody(new Request(URL, { method: "DELETE" }))).toBeNull();
    expect(rejectOversizedBody(new Request(URL, { method: "OPTIONS" }))).toBeNull();
  });

  test("OPTIONS with a body is checked like any other (OpenNext buffers it too)", () => {
    const big = new Request(URL, { method: "OPTIONS", headers: { "content-length": String(MAX_BODY_BYTES + 1) }, body: "x" });
    expect(rejectOversizedBody(big)?.status).toBe(413);
    const unsized = new Request(URL, { method: "OPTIONS", body: "x" });
    expect(rejectOversizedBody(unsized)?.status).toBe(411);
  });

  test("a declared size within the limit passes", () => {
    expect(rejectOversizedBody(post({ "content-length": String(MAX_BODY_BYTES) }))).toBeNull();
  });

  test("a declared size above the limit gets 413 in the app's error shape", async () => {
    const res = rejectOversizedBody(post({ "content-length": String(MAX_BODY_BYTES + 1) }));
    expect(res?.status).toBe(413);
    expect(await res?.json()).toEqual({ error: "Request body is too large", code: "payload_too_large" });
    expect(res?.headers.get("cache-control")).toBe("no-store");
  });

  test("a body without Content-Length gets 411", () => {
    expect(rejectOversizedBody(post({}))?.status).toBe(411);
  });

  test("a malformed Content-Length gets 400", () => {
    expect(rejectOversizedBody(post({ "content-length": "abc" }))?.status).toBe(400);
  });
});
