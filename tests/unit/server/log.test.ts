import { afterEach, describe, expect, test, vi } from "vitest";
import { errorFields, logEvent, setLogSink, type LogEntry, type LogFields } from "@/server/log";

function capture(): LogEntry[] {
  const entries: LogEntry[] = [];
  setLogSink((e) => void entries.push(e));
  return entries;
}

afterEach(() => {
  setLogSink(null);
  vi.restoreAllMocks();
});

describe("logEvent", () => {
  test("only the allowed scalar fields reach the sink", () => {
    const entries = capture();
    const smuggled = {
      route: "POST /api/v1/intakes",
      status: 500,
      body: '{"ownerName":"Test"}',
      ownerName: "Test Owner",
      signatureDataUrl: "data:image/png;base64,AAAA",
      code: { nested: true },
    } as unknown as LogFields;
    logEvent("error", "api.error", smuggled);
    expect(entries).toHaveLength(1);
    const entry = entries[0];
    expect(Object.keys(entry).sort()).toEqual(["event", "level", "route", "status", "ts"]);
    expect(JSON.stringify(entry)).not.toContain("Test Owner");
    expect(entry.ts).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  test("long strings are truncated to 300 characters and control characters removed", () => {
    const entries = capture();
    logEvent("warn", "x", { route: "A".repeat(5000), code: "a\nb\u0000c" });
    expect(entries[0].route).toHaveLength(300);
    expect(entries[0].code).toBe("a b c");
  });

  test("setLogSink(null) restores the console sink", () => {
    const spy = vi.spyOn(console, "info").mockImplementation(() => {});
    capture();
    setLogSink(null);
    logEvent("info", "hello", { route: "r" });
    expect(spy).toHaveBeenCalledTimes(1);
    const line = JSON.parse(spy.mock.calls[0][0] as string);
    expect(line).toMatchObject({ level: "info", event: "hello", route: "r" });
  });

  test("a throwing sink does not make logEvent throw", () => {
    setLogSink(() => {
      throw new Error("sink down");
    });
    expect(() => logEvent("error", "x")).not.toThrow();
  });

  test("a rejecting async sink never causes an unhandled rejection", async () => {
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown) => unhandled.push(reason);
    process.on("unhandledRejection", onUnhandled);
    try {
      let called = 0;
      setLogSink(async () => {
        called += 1;
        await Promise.resolve();
        throw new Error("vendor down");
      });
      expect(() => logEvent("error", "x")).not.toThrow();
      expect(logEvent("error", "y")).toBeUndefined(); // returns at once, nothing to await
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(called).toBe(2);
      expect(unhandled).toEqual([]);
    } finally {
      process.off("unhandledRejection", onUnhandled);
    }
  });
});

describe("errorFields", () => {
  test("the class name only; NonError otherwise", () => {
    expect(errorFields(new TypeError("boom"))).toEqual({ errName: "TypeError" });
    expect(errorFields("a string")).toEqual({ errName: "NonError" });
    const odd = new Error("x");
    odd.name = "jane@example.ca said hi";
    expect(errorFields(odd)).toEqual({ errName: "Error" });
  });

  test("regression: secrets in an exception message never reach the log", async () => {
    const entries = capture();
    const EMAIL = "jane.secret@example.ca";
    const TOKEN = "Bearer sk-test-SECRET123";
    logEvent("error", "api.error", {
      route: "r",
      ...errorFields(new Error(`failed for ${EMAIL} with ${TOKEN}`)),
    });
    // Real-world shapes: a JSON parse error quoting the provider's body, a header validation error.
    try {
      await new Response(`not json ${EMAIL}`).json();
    } catch (err) {
      logEvent("warn", "ai.provider_failed", { provider: "gemini", ...errorFields(err) });
    }
    try {
      new Headers({ authorization: `${TOKEN}\u0000` });
    } catch (err) {
      logEvent("warn", "ai.provider_failed", { provider: "openai", ...errorFields(err) });
    }
    expect(entries).toHaveLength(3);
    const serialized = JSON.stringify(entries);
    expect(serialized).not.toContain(EMAIL);
    expect(serialized).not.toContain("sk-test-SECRET123");
    expect(serialized).not.toContain("errMessage");
  });
});
