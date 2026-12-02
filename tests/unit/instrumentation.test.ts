import type { Instrumentation } from "next";
import { afterEach, describe, expect, test } from "vitest";
import { onRequestError } from "@/instrumentation";
import { setLogSink, type LogEntry } from "@/server/log";

afterEach(() => setLogSink(null));

const REQUEST = {
  path: "/intake/kumo-atelier?token=SECRET123",
  method: "GET",
  headers: { cookie: "cs_demo_sid=abc", authorization: "Bearer SECRET456" },
};

const CONTEXT: Parameters<Instrumentation.onRequestError>[2] = {
  routerKind: "App Router",
  routePath: "/intake/[slug]",
  routeType: "render",
  renderSource: "react-server-components",
  revalidateReason: undefined,
};

function capture(): LogEntry[] {
  const entries: LogEntry[] = [];
  setLogSink((e) => void entries.push(e));
  return entries;
}

describe("onRequestError", () => {
  test("logs the route pattern, the method and the error class", () => {
    const entries = capture();
    onRequestError(new TypeError("owner@example.ca wrote this"), REQUEST, CONTEXT);
    expect(entries).toHaveLength(1);
    expect(Object.keys(entries[0]).sort()).toEqual(["errName", "event", "level", "method", "route", "ts"]);
    expect(entries[0]).toMatchObject({
      level: "error",
      event: "request.error",
      route: "/intake/[slug]",
      method: "GET",
      errName: "TypeError",
    });
  });

  test("never logs the query string, headers, cookie or message", () => {
    const entries = capture();
    onRequestError(new TypeError("owner@example.ca wrote this"), REQUEST, CONTEXT);
    const serialized = JSON.stringify(entries);
    for (const secret of ["SECRET", "owner@example.ca", "cs_demo_sid", "kumo-atelier", "token"]) {
      expect(serialized).not.toContain(secret);
    }
  });

  test("a thrown non-Error is NonError", () => {
    const entries = capture();
    onRequestError("boom", REQUEST, CONTEXT);
    expect(entries[0].errName).toBe("NonError");
  });

  test("a throwing sink does not make the hook throw", () => {
    setLogSink(() => {
      throw new Error("sink down");
    });
    expect(onRequestError(new Error("x"), REQUEST, CONTEXT)).toBeUndefined();
  });

  test("exports only onRequestError", async () => {
    expect(Object.keys(await import("@/instrumentation"))).toEqual(["onRequestError"]);
  });
});
