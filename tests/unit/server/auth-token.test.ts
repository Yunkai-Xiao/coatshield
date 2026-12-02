import { describe, expect, test } from "vitest";
import { randomUUID } from "node:crypto";
import {
  limitKey,
  newSessionToken,
  secretsEqual,
  sessionIdOf,
  testUserId,
  uuidV5,
} from "@/server/auth/token";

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

describe("test-login helpers", () => {
  test("uuidV5 matches the standard DNS-namespace vector", () => {
    expect(uuidV5("6ba7b810-9dad-11d1-80b4-00c04fd430c8", "python.org")).toBe(
      "886313e1-3b8a-5372-9b90-0c9aee199e5d",
    );
    expect(() => uuidV5("not-a-uuid", "x")).toThrow();
  });

  test("testUserId is a stable version-5 id per address", () => {
    const a = `tl-${randomUUID().slice(0, 8)}@example.test`;
    const b = `tl-${randomUUID().slice(0, 8)}@example.test`;
    expect(testUserId(a)).toBe(testUserId(a));
    expect(testUserId(a)).not.toBe(testUserId(b));
    expect(testUserId(a)).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  test("secretsEqual compares any two strings", () => {
    const secret = randomUUID();
    expect(secretsEqual(secret, secret)).toBe(true);
    expect(secretsEqual(secret, secret.slice(0, -1) + (secret.endsWith("0") ? "1" : "0"))).toBe(false);
    expect(secretsEqual(secret, secret + "x")).toBe(false);
    expect(secretsEqual("", secret)).toBe(false);
    expect(secretsEqual("", "")).toBe(true);
  });

  test("password limit keys hide the address and the IP", () => {
    expect(limitKey("password", "tl@example.test")).toMatch(/^password:[0-9a-f]{40}$/);
    expect(limitKey("password", "tl@example.test")).not.toContain("@");
    expect(limitKey("password-ip", "203.0.113.9")).toMatch(/^password-ip:[0-9a-f]{40}$/);
  });
});
