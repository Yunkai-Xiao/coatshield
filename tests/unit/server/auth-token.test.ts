import { describe, expect, test } from "vitest";
import { limitKey, newSessionToken, sessionIdOf } from "@/server/auth/token";

describe("session tokens", () => {
  test("format: v1. plus 43 base64url characters, all different", () => {
    const tokens = new Set(Array.from({ length: 50 }, () => newSessionToken()));
    expect(tokens.size).toBe(50);
    for (const t of tokens) expect(t).toMatch(/^v1\.[A-Za-z0-9_-]{43}$/);
  });

  test("sessionIdOf is the hex SHA-256, never the token", () => {
    const token = newSessionToken();
    const id = sessionIdOf(token);
    expect(id).toMatch(/^[0-9a-f]{64}$/);
    expect(id).not.toContain(token.slice(3));
    expect(sessionIdOf(token)).toBe(id);
  });

  test.each([
    null,
    undefined,
    "",
    "v2.aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    "v1.aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    "v1.aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    "v1.aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa+=",
    " v1.aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  ])("sessionIdOf(%j) is null", (value) => {
    expect(sessionIdOf(value)).toBeNull();
  });
});

describe("limitKey", () => {
  test("stable, kind-prefixed, and never the value", () => {
    const key = limitKey("email", "groomer@example.test");
    expect(key).toBe(limitKey("email", "groomer@example.test"));
    expect(key).toMatch(/^email:[0-9a-f]{40}$/);
    expect(key).not.toContain("@");
    expect(limitKey("ip", "203.0.113.9")).not.toContain("203.0.113");
  });
});
