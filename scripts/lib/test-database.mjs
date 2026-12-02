// The local test database, for tests/db and scripts/smoke-db.mjs. Those drop and rebuild schema
// app, so the target is checked strictly and clients are built from the checked fields only:
// postgres.js lets URL query options (host, dbname, options, …) override the host and the
// database in the URL, so a URL with any query string is refused. Error messages never contain
// the URL.
import fs from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]", "postgres"]);

/**
 * TEST_DATABASE_URL from the environment (set, even to "", wins), else from
 * `<root>/.env.test.local`. Only that one variable is read from the file.
 * @param {string} root
 * @returns {string | undefined}
 */
export function readTestDatabaseUrl(root) {
  if (process.env.TEST_DATABASE_URL !== undefined) return process.env.TEST_DATABASE_URL || undefined;
  try {
    const text = fs.readFileSync(path.join(root, ".env.test.local"), "utf8");
    return parseEnv(text).TEST_DATABASE_URL || undefined;
  } catch {
    return undefined; // no file
  }
}

/**
 * @typedef {{ host: string; port: number; database: string; username: string; password: string | undefined }} TestDatabaseTarget
 */

/**
 * The checked connection fields of a test database URL; throws unless it is a plain
 * postgres:// URL with one local host, no query string or fragment, and a database whose name
 * ends in _test.
 * @param {string} url
 * @returns {TestDatabaseTarget}
 */
export function parseTestDatabaseUrl(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("TEST_DATABASE_URL is not a valid URL");
  }
  if (parsed.protocol !== "postgres:" && parsed.protocol !== "postgresql:") {
    throw new Error("TEST_DATABASE_URL must be a postgres:// URL");
  }
  if (parsed.search !== "" || parsed.hash !== "" || url.includes("?")) {
    throw new Error("TEST_DATABASE_URL must not have query options (they can change the host or database)");
  }
  if (url.slice(0, url.indexOf("/", url.indexOf("//") + 2)).includes(",")) {
    throw new Error("TEST_DATABASE_URL must name one host");
  }
  if (!LOCAL_HOSTS.has(parsed.hostname)) {
    throw new Error("TEST_DATABASE_URL must point at a local database (localhost, 127.0.0.1, ::1 or postgres)");
  }
  const database = decodeURIComponent(parsed.pathname.replace(/^\//, ""));
  if (!/^[A-Za-z0-9_]+_test$/.test(database)) {
    throw new Error("TEST_DATABASE_URL must name a database whose name ends in _test");
  }
  const port = parsed.port ? Number(parsed.port) : 5432;
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("TEST_DATABASE_URL has an invalid port");
  return {
    host: parsed.hostname.replace(/^\[(.*)\]$/, "$1"),
    port,
    database,
    username: decodeURIComponent(parsed.username) || "postgres",
    password: parsed.password ? decodeURIComponent(parsed.password) : undefined,
  };
}

/**
 * The same target as a URL without any options, for a process that takes a URL (the app server
 * started by smoke:db, the API test's DATABASE_URL).
 * @param {TestDatabaseTarget} target
 * @returns {string}
 */
export function testDatabaseUrlOf(target) {
  const host = target.host.includes(":") ? `[${target.host}]` : target.host;
  const auth = encodeURIComponent(target.username) + (target.password === undefined ? "" : `:${encodeURIComponent(target.password)}`);
  return `postgres://${auth}@${host}:${target.port}/${encodeURIComponent(target.database)}`;
}
