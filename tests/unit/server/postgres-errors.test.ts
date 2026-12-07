// Connection-class database errors become 503 service_unavailable (reads retry once first);
// anything else propagates unchanged.
import { afterEach, describe, expect, test } from "vitest";
import { HttpError } from "@/server/errors";
import { setLogSink, type LogEntry } from "@/server/log";
import { guard, isConnectionError } from "@/server/repos/postgres/errors";

const coded = (code: string) => Object.assign(new Error(`write ${code} db.internal:6543`), { code });

const logged: LogEntry[] = [];
setLogSink((entry) => {
  logged.push(entry);
});
afterEach(() => {
  logged.length = 0;
});

describe("isConnectionError", () => {
  test.each(["QUEUE_TIMEOUT", "QUERY_TIMEOUT", "TLS_HANDSHAKE_FAILED", "CONNECT_TIMEOUT", "CONNECTION_CLOSED", "ECONNRESET", "08006", "57P01", "53300"])(
    "%s is a connection error",
    (code) => expect(isConnectionError(coded(code))).toBe(true)
  );
  test.each(["23505", "42501", "UNDEFINED_VALUE"])("%s is not", (code) => {
    expect(isConnectionError(coded(code))).toBe(false);
  });
});

describe("guard", () => {
  test("QUEUE_TIMEOUT (no free connection) answers 503 and logs only code and class", async () => {
    let calls = 0;
    const err = await guard(async () => {
      calls += 1;
      throw coded("QUEUE_TIMEOUT");
    }, { retry: false }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(HttpError);
    expect(err).toMatchObject({ status: 503, code: "service_unavailable" });
    expect(calls).toBe(1);
    expect(logged).toHaveLength(1);
    expect(logged[0]).toMatchObject({ event: "db.unavailable", code: "QUEUE_TIMEOUT", errName: "Error" });
    expect(JSON.stringify(logged)).not.toContain("db.internal");
  });

  test("a read retries once and can succeed", async () => {
    let calls = 0;
    const value = await guard(async () => {
      calls += 1;
      if (calls === 1) throw coded("CONNECTION_CLOSED");
      return "ok";
    }, { retry: true });
    expect(value).toBe("ok");
    expect(calls).toBe(2);
    expect(logged).toHaveLength(0);
  });

  test("other errors propagate unchanged and are not retried", async () => {
    let calls = 0;
    const original = coded("23505");
    const err = await guard(async () => {
      calls += 1;
      throw original;
    }, { retry: true }).catch((e: unknown) => e);
    expect(err).toBe(original);
    expect(calls).toBe(1);
  });
});
