import { afterEach, describe, expect, test, vi } from "vitest";
import { serverEnv } from "@/server/config/env";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("serverEnv", () => {
  test("isCloudflare follows the Workers user agent", () => {
    expect(serverEnv.isCloudflare()).toBe(false);
    vi.stubGlobal("navigator", { userAgent: "Cloudflare-Workers" });
    expect(serverEnv.isCloudflare()).toBe(true);
    vi.stubGlobal("navigator", { userAgent: "Node.js/24" });
    expect(serverEnv.isCloudflare()).toBe(false);
  });

  test("aiProvider defaults to demo and is lower-cased", () => {
    vi.stubEnv("AI_PROVIDER", "");
    expect(serverEnv.aiProvider()).toBe("demo");
    vi.stubEnv("AI_PROVIDER", "Gemini");
    expect(serverEnv.aiProvider()).toBe("gemini");
  });

  test("isServerless follows VERCEL and AWS_LAMBDA_FUNCTION_NAME", () => {
    expect(serverEnv.isServerless()).toBe(false);
    vi.stubEnv("VERCEL", "1");
    expect(serverEnv.isServerless()).toBe(true);
    expect(serverEnv.isVercel()).toBe(true);
    vi.unstubAllEnvs();
    vi.stubEnv("AWS_LAMBDA_FUNCTION_NAME", "fn");
    expect(serverEnv.isServerless()).toBe(true);
    expect(serverEnv.isVercel()).toBe(false);
  });

  test("model defaults and overrides", () => {
    for (const name of ["GEMINI_MODEL", "OPENAI_MODEL", "ANTHROPIC_MODEL"]) vi.stubEnv(name, undefined);
    expect(serverEnv.aiModel("gemini")).toBe("gemini-2.5-flash");
    expect(serverEnv.aiModel("openai")).toBe("gpt-4.1-mini");
    expect(serverEnv.aiModel("anthropic")).toBe("claude-haiku-4-5");
    vi.stubEnv("OPENAI_MODEL", "gpt-x");
    expect(serverEnv.aiModel("openai")).toBe("gpt-x");
  });

  test("databaseUrl is undefined when unset or empty, and read at call time", () => {
    expect(serverEnv.databaseUrl()).toBeUndefined();
    vi.stubEnv("DATABASE_URL", "");
    expect(serverEnv.databaseUrl()).toBeUndefined();
    vi.stubEnv("DATABASE_URL", "postgres://u:p@127.0.0.1:1/x");
    expect(serverEnv.databaseUrl()).toBe("postgres://u:p@127.0.0.1:1/x");
  });

  test("supabase values are undefined when unset or empty, and read at call time", () => {
    expect(serverEnv.supabaseUrl()).toBeUndefined();
    expect(serverEnv.supabasePublishableKey()).toBeUndefined();
    vi.stubEnv("SUPABASE_URL", "");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "");
    expect(serverEnv.supabaseUrl()).toBeUndefined();
    expect(serverEnv.supabasePublishableKey()).toBeUndefined();
    vi.stubEnv("SUPABASE_URL", "https://ref.supabase.co");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
    expect(serverEnv.supabaseUrl()).toBe("https://ref.supabase.co");
    expect(serverEnv.supabasePublishableKey()).toBe("sb_publishable_test");
  });

  test("test-login values are undefined when unset or empty, and read at call time", () => {
    expect(serverEnv.authTestLoginEmail()).toBeUndefined();
    expect(serverEnv.authTestLoginPassword()).toBeUndefined();
    vi.stubEnv("AUTH_TEST_LOGIN_EMAIL", "");
    vi.stubEnv("AUTH_TEST_LOGIN_PASSWORD", "");
    expect(serverEnv.authTestLoginEmail()).toBeUndefined();
    expect(serverEnv.authTestLoginPassword()).toBeUndefined();
    vi.stubEnv("AUTH_TEST_LOGIN_EMAIL", "tl@example.test");
    vi.stubEnv("AUTH_TEST_LOGIN_PASSWORD", "  spaced pw  ");
    expect(serverEnv.authTestLoginEmail()).toBe("tl@example.test");
    expect(serverEnv.authTestLoginPassword()).toBe("  spaced pw  ");
  });

  test("keys are read at call time", () => {
    expect(serverEnv.aiKey("anthropic")).toBeUndefined();
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    expect(serverEnv.aiKey("anthropic")).toBe("test-key");
  });
});
