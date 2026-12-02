// Connection helpers for the database scripts (migrate, seed, audit). Scripts read
// DATABASE_MIGRATION_URL only, and never print a URL, a user name or a password: only
// host:port/database.
import postgres, { type Sql } from "postgres";
import { sslOptions } from "../../../src/server/repos/postgres/connection-options";

/**
 * Loads .env.local if it exists. Variables already set in the environment win (checked on
 * Node 24: process.loadEnvFile does not overwrite a variable that is set, even to "").
 */
export function loadLocalEnv(): void {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // No .env.local: the environment alone decides.
  }
}

/** `host:port/database`, never the user name or password. */
export function describeTarget(url: string): string {
  const parsed = new URL(url);
  return `${parsed.hostname}:${parsed.port || "5432"}${parsed.pathname}`;
}

/** Fails like the CLIs do: one line, exit code 1. */
export function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

/** A one-connection client for DATABASE_MIGRATION_URL; exits 1 when it is not set. */
export function openScriptDb(): { sql: Sql; target: string } {
  const url = process.env.DATABASE_MIGRATION_URL;
  if (!url) fail("DATABASE_MIGRATION_URL is not set");
  let target: string;
  try {
    target = describeTarget(url);
  } catch {
    fail("DATABASE_MIGRATION_URL is not a valid URL");
  }
  const sql = postgres(url, {
    max: 1,
    prepare: false,
    ...sslOptions(url),
    onnotice: () => {},
  });
  return { sql, target };
}

/** The error's message only (postgres.js puts the SQLSTATE in `code`, never the password). */
export function errorMessage(err: unknown): string {
  if (err instanceof Error) {
    const code = (err as { code?: unknown }).code;
    return typeof code === "string" && !err.message.includes(code) ? `${err.message} (${code})` : err.message;
  }
  return String(err);
}
