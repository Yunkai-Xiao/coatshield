// TLS settings for database URLs, checked against what the installed driver actually resolves.
// No database: postgres() connects lazily, and nothing here runs a query.
import postgres from "postgres";
import { afterEach, describe, expect, test, vi } from "vitest";
import { getSql } from "@/server/repos/postgres/client";
import { isLocalHost, sslOption, sslOptions } from "@/server/repos/postgres/connection-options";
import { openScriptDb } from "../../../scripts/db/lib/connect";

const REMOTE = "postgres://u:p@db.example.com:6543/postgres";

/** What postgres.js ends up with for this URL and these options. */
function resolved(url: string, options: object): unknown {
  const sql = postgres(url, options);
  const ssl = sql.options.ssl;
  void sql.end();
  return ssl;
}

afterEach(async () => {
  vi.unstubAllEnvs();
  await globalThis.__coatshieldSql?.end();
  globalThis.__coatshieldSql = undefined;
});

describe("sslOption", () => {
  test.each([
    [REMOTE, "require"],
    [`${REMOTE}?sslmode=disable`, "require"],
    [`${REMOTE}?sslmode=prefer`, "require"],
    [`${REMOTE}?sslmode=require`, "require"],
    [`${REMOTE}?sslmode=verify-full`, undefined],
    [`${REMOTE}?sslmode=verify-ca`, undefined],
    [`${REMOTE}?sslrootcert=system`, undefined],
    ["postgres://postgres:postgres@127.0.0.1:54329/coatshield", false],
    ["postgres://postgres:postgres@localhost:54329/coatshield?sslmode=require", undefined],
  ])("%s → %s", (url, expected) => {
    expect(sslOption(url)).toBe(expected);
  });

  test("the driver keeps an explicit verify mode and never goes below require remotely", () => {
    const verifyFull = `${REMOTE}?sslmode=verify-full`;
    // Driver alone and driver with our options agree when the URL asks for verification.
    expect(resolved(verifyFull, sslOptions(verifyFull))).toBe(resolved(verifyFull, {}));
    expect(resolved(verifyFull, sslOptions(verifyFull))).toBe("verify-full");
    const rootCert = `${REMOTE}?sslrootcert=system`;
    expect(resolved(rootCert, sslOptions(rootCert))).toEqual(resolved(rootCert, {}));
    expect(resolved(`${REMOTE}?sslmode=disable`, sslOptions(`${REMOTE}?sslmode=disable`))).toBe("require");
    expect(resolved(REMOTE, sslOptions(REMOTE))).toBe("require");
  });

  test("isLocalHost", () => {
    expect(isLocalHost("postgres://x@[::1]:5432/d")).toBe(true);
    expect(isLocalHost(REMOTE)).toBe(false);
    expect(isLocalHost("not a url")).toBe(false);
  });
});

describe("both clients use it", () => {
  test("the app client (DATABASE_URL)", () => {
    vi.stubEnv("DATABASE_URL", `${REMOTE}?sslmode=verify-full`);
    expect(getSql().options.ssl).toBe("verify-full");
  });

  test("the app client defaults to require for a remote URL", () => {
    vi.stubEnv("DATABASE_URL", REMOTE);
    expect(getSql().options.ssl).toBe("require");
  });

  test("the scripts' client (DATABASE_MIGRATION_URL)", async () => {
    vi.stubEnv("DATABASE_MIGRATION_URL", `${REMOTE}?sslmode=verify-full`);
    const { sql, target } = openScriptDb();
    expect(sql.options.ssl).toBe("verify-full");
    expect(target).toBe("db.example.com:6543/postgres");
    await sql.end();
  });
});
