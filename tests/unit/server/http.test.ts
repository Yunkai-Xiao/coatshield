import { describe, expect, test } from "vitest";
import { z } from "zod";
import {
  assertSameOrigin,
  errorResponse,
  HttpError,
  jsonNoStore,
  parseBody,
  readJsonBody,
} from "@/server/http";
import { setLogSink, type LogEntry } from "@/server/log";
import { streamRequest } from "../../helpers/visitor";

const URL_ = "http://test.local/api/x";

function request(body: BodyInit | null, headers: Record<string, string>): Request {
  return new Request(URL_, { method: "POST", headers, body });
}

async function thrown(promise: Promise<unknown>): Promise<HttpError> {
  try {
    await promise;
  } catch (err) {
    if (err instanceof HttpError) return err;
    throw err;
  }
  throw new Error("expected an HttpError");
}

describe("readJsonBody", () => {
  test("415 for a missing content-type", async () => {
    // A byte body: for a string body Node would add "text/plain;charset=UTF-8" itself.
    const req = request(new TextEncoder().encode('{"a":1}'), {});
    expect(req.headers.get("content-type")).toBeNull();
    const err = await thrown(readJsonBody(req, 1000));
    expect([err.status, err.code]).toEqual([415, "unsupported_media_type"]);
  });

  test.each([
    ["text/plain", { "content-type": "text/plain" }],
    ["application/jsonx", { "content-type": "application/jsonx" }],
  ])("415 for %s", async (_name, headers) => {
    const err = await thrown(readJsonBody(request('{"a":1}', headers), 1000));
    expect([err.status, err.code]).toEqual([415, "unsupported_media_type"]);
  });

  test("accepts application/json; charset=utf-8", async () => {
    const body = await readJsonBody(
      request('{"a":1}', { "content-type": "application/json; charset=utf-8" }),
      1000
    );
    expect(body).toEqual({ a: 1 });
  });

  test("413 from a declared content-length over the cap", async () => {
    const req = request('{"a":1}', {
      "content-type": "application/json",
      "content-length": "5000",
    });
    expect(req.headers.get("content-length")).toBe("5000");
    const err = await thrown(readJsonBody(req, 1000));
    expect([err.status, err.code]).toEqual([413, "payload_too_large"]);
  });

  test("413 from a streamed body over the cap with no content-length", async () => {
    const req = streamRequest("POST", "/api/x", JSON.stringify({ x: "A".repeat(5000) }));
    expect(req.headers.get("content-length")).toBeNull();
    const err = await thrown(readJsonBody(req, 1000));
    expect([err.status, err.code]).toEqual([413, "payload_too_large"]);
  });

  test.each([
    ["no body", null],
    ["malformed JSON", "{bad"],
    ["invalid UTF-8", new Uint8Array([0x22, 0xff, 0xfe, 0x22])],
  ])("400 invalid_json for %s", async (_name, body) => {
    const err = await thrown(readJsonBody(request(body, { "content-type": "application/json" }), 1000));
    expect([err.status, err.code]).toEqual([400, "invalid_json"]);
  });
});

describe("parseBody", () => {
  test("400 invalid_body with dotted issue paths", () => {
    const schema = z.object({ a: z.object({ b: z.number() }) });
    let err: unknown;
    try {
      parseBody(schema, { a: { b: "x" } });
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(HttpError);
    const httpErr = err as HttpError;
    expect([httpErr.status, httpErr.code]).toEqual([400, "invalid_body"]);
    expect(httpErr.issues?.[0].path).toBe("a.b");
  });

  test("returns the parsed data", () => {
    expect(parseBody(z.object({ a: z.number() }), { a: 1, extra: true })).toEqual({ a: 1 });
  });
});

describe("errorResponse", () => {
  test("an HttpError maps to its status, code and issues", async () => {
    const res = errorResponse(
      new HttpError(400, "invalid_body", "Invalid request body", [{ path: "a", message: "bad" }]),
      "test"
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      error: "Invalid request body",
      code: "invalid_body",
      issues: [{ path: "a", message: "bad" }],
    });
  });

  test("any other error is a 500 that does not reveal the message", async () => {
    const entries: LogEntry[] = [];
    setLogSink((e) => void entries.push(e));
    try {
      const res = errorResponse(new Error("secret detail owner@example.ca"), "test");
      expect(res.status).toBe(500);
      const text = await res.text();
      expect(JSON.parse(text)).toEqual({ error: "Server error", code: "server_error" });
      expect(text).not.toContain("secret detail");
    } finally {
      setLogSink(null);
    }
    expect(entries).toHaveLength(1);
    const allowed = ["level", "event", "ts", "route", "method", "status", "code", "provider", "durationMs", "errName"];
    for (const key of Object.keys(entries[0])) expect(allowed).toContain(key);
    expect(entries[0]).toMatchObject({ level: "error", route: "test", status: 500 });
  });

  test("a 4xx is not logged", () => {
    const entries: LogEntry[] = [];
    setLogSink((e) => void entries.push(e));
    try {
      errorResponse(new HttpError(404, "not_found", "Intake not found"), "test");
    } finally {
      setLogSink(null);
    }
    expect(entries).toEqual([]);
  });
});

describe("jsonNoStore", () => {
  test("sets Cache-Control: private, no-store", async () => {
    const res = jsonNoStore({ ok: true }, { status: 201 });
    expect(res.status).toBe(201);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(await res.json()).toEqual({ ok: true });
  });
});

describe("assertSameOrigin", () => {
  const req = (headers: Record<string, string>) =>
    new Request(URL_, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: "{}" });
  const code = (headers: Record<string, string>) => {
    try {
      assertSameOrigin(req(headers));
      return "ok";
    } catch (err) {
      if (err instanceof HttpError) return `${err.status} ${err.code}`;
      throw err;
    }
  };

  test("the same host passes", () => {
    expect(code({ origin: "http://test.local" })).toBe("ok");
    expect(code({ origin: "http://test.local", "sec-fetch-site": "same-origin" })).toBe("ok");
    expect(code({ origin: "https://app.test", host: "app.test" })).toBe("ok");
  });

  test.each([
    [{}],
    [{ origin: "null" }],
    [{ origin: "not a url" }],
    [{ origin: "https://evil.test" }],
    [{ origin: "http://test.local.evil.test" }],
    [{ origin: "http://test.local", "sec-fetch-site": "cross-site" }],
    [{ origin: "http://test.local", "sec-fetch-site": "same-site" }],
    [{ origin: "http://test.local", "sec-fetch-site": "none" }],
  ])("refuses %j with 403 bad_origin", (headers) => {
    expect(code(headers)).toBe("403 bad_origin");
  });

  test("x-forwarded-host wins over host", () => {
    expect(code({ origin: "https://public.test", host: "internal:3000", "x-forwarded-host": "public.test" })).toBe("ok");
    expect(code({ origin: "https://internal:3000", host: "internal:3000", "x-forwarded-host": "public.test" })).toBe(
      "403 bad_origin"
    );
  });
});
