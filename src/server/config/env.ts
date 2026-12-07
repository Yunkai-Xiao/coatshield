import "server-only";

// The only file in src/server that reads process.env or detects the runtime (lint enforces the
// process.env part). Values are read at call time, so tests and serverless instances see the
// current environment.

export type AiKeyProvider = "gemini" | "openai" | "anthropic";

const MODEL_DEFAULTS: Record<AiKeyProvider, string> = {
  gemini: "gemini-2.5-flash",
  openai: "gpt-4.1-mini",
  anthropic: "claude-haiku-4-5",
};

export const serverEnv = {
  /** The configured provider name, lower-cased ("demo" when unset). Not checked against keys. */
  aiProvider(): string {
    return (process.env.AI_PROVIDER || "demo").toLowerCase();
  },
  aiKey(provider: AiKeyProvider): string | undefined {
    switch (provider) {
      case "gemini":
        return process.env.GEMINI_API_KEY;
      case "openai":
        return process.env.OPENAI_API_KEY;
      case "anthropic":
        return process.env.ANTHROPIC_API_KEY;
    }
  },
  aiModel(provider: AiKeyProvider): string {
    const override =
      provider === "gemini"
        ? process.env.GEMINI_MODEL
        : provider === "openai"
          ? process.env.OPENAI_MODEL
          : process.env.ANTHROPIC_MODEL;
    return override || MODEL_DEFAULTS[provider];
  },
  isVercel(): boolean {
    return Boolean(process.env.VERCEL);
  },
  isServerless(): boolean {
    return Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
  },
  /** True inside the Cloudflare Workers runtime (workerd), deployed or under `wrangler dev`. */
  isCloudflare(): boolean {
    return typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";
  },
  /**
   * The runtime Postgres connection string (the pooled one). Unset or empty: the JSON demo store.
   * A secret: never log it, never put it in an error message.
   */
  databaseUrl(): string | undefined {
    return process.env.DATABASE_URL || undefined;
  },
  /**
   * The Supabase project URL (`https://<ref>.supabase.co`). Sign-in is on only when this,
   * supabasePublishableKey() and databaseUrl() are all set. Not a secret, but never sent to the browser.
   */
  supabaseUrl(): string | undefined {
    return process.env.SUPABASE_URL || undefined;
  },
  /**
   * The Supabase publishable (or legacy anon) key. Public by design; entered by the owner in the
   * host (the GitHub Environment `production` for the Worker).
   */
  supabasePublishableKey(): string | undefined {
    return process.env.SUPABASE_PUBLISHABLE_KEY || undefined;
  },
  /**
   * Stopgap test account (docs/plans/2026-12-02-test-login.md): its email address. On only when
   * this, authTestLoginPassword() and databaseUrl() are all set. Treat as a secret: never log it.
   */
  authTestLoginEmail(): string | undefined {
    return process.env.AUTH_TEST_LOGIN_EMAIL || undefined;
  },
  /** Stopgap test account: its password (8 to 128 characters, used as set). A secret: never log it. */
  authTestLoginPassword(): string | undefined {
    return process.env.AUTH_TEST_LOGIN_PASSWORD || undefined;
  },
  /** Tests only: redirects the demo store. Must stay unset in production. */
  dataDirOverride(): string | undefined {
    return process.env.COATSHIELD_DATA_DIR || undefined;
  },
};
