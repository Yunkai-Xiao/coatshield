import { describe, expect, test } from "vitest";
import { DEMO_TTL_MS, newDemoSid, parseDemoSid } from "@/server/demo-sid";

const NOW = Date.parse("2026-12-01T12:00:00Z");

describe("demo sid", () => {
  test("round trip", () => {
    const sid = newDemoSid(NOW);
    expect(parseDemoSid(sid, NOW)).toEqual({ sid, issuedAt: NOW, expiresAt: NOW + DEMO_TTL_MS });
  });

  test.each([undefined, "", "__proto__", "not-a-sid", "1234.abc", `${crypto.randomUUID()}.XYZ`])(
    "%j is null",
    (value) => {
      expect(parseDemoSid(value, NOW)).toBeNull();
    }
  );

  test("any base-36 issue time parses, including one with an 's' (regression)", () => {
    const issuedAt = Date.parse("2026-12-01T12:00:00.028Z");
    const sid = newDemoSid(issuedAt);
    expect(sid.split(".")[1]).toContain("s");
    expect(parseDemoSid(sid, issuedAt)?.sid).toBe(sid);
  });

  test("expires at exactly issuedAt + DEMO_TTL_MS", () => {
    const sid = newDemoSid(NOW);
    expect(parseDemoSid(sid, NOW + DEMO_TTL_MS - 1)).not.toBeNull();
    expect(parseDemoSid(sid, NOW + DEMO_TTL_MS)).toBeNull();
  });

  test("an id issued 61 s in the future is refused, 59 s is accepted", () => {
    expect(parseDemoSid(newDemoSid(NOW + 61_000), NOW)).toBeNull();
    expect(parseDemoSid(newDemoSid(NOW + 59_000), NOW)).not.toBeNull();
  });
});
