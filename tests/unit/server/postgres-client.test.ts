// getSql(): one client per process on Node, one per request (ExecutionContext) on Cloudflare
// Workers. No database: postgres() connects lazily, and nothing here runs a query.
import type { Sql } from "postgres";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const context = vi.hoisted(() => ({ ctx: {} as object, env: {} as Record<string, unknown> }));
vi.mock("@opennextjs/cloudflare", () => ({
  getCloudflareContext: () => ({ env: context.env, ctx: context.ctx, cf: undefined }),
}));

import { getSql } from "@/server/repos/postgres/client";

const URL = "postgres://u:p@127.0.0.1:1/x";
const created = new Set<Sql>();
const track = (sql: Sql) => (created.add(sql), sql);
const onCloudflare = () => vi.stubGlobal("navigator", { userAgent: "Cloudflare-Workers" });

beforeEach(() => {
  vi.stubEnv("DATABASE_URL", URL);
  context.ctx = {};
  context.env = {};
});

afterEach(async () => {
  for (const sql of created) await sql.end({ timeout: 1 });
  created.clear();
  globalThis.__coatshieldSql = undefined;
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("getSql", () => {
  test("Node: one client per process, on globalThis", () => {
    const a = track(getSql());
    expect(getSql()).toBe(a);
    expect(globalThis.__coatshieldSql).toBe(a);
  });

  test("Cloudflare: one client per request context, never on globalThis", () => {
    onCloudflare();
    const first = track(getSql());
    expect(getSql()).toBe(first);
    context.ctx = {};
    const second = track(getSql());
    expect(second).not.toBe(first);
    expect(globalThis.__coatshieldSql).toBeUndefined();
  });

  test("the same pool options on both runtimes without Hyperdrive", () => {
    const node = track(getSql());
    onCloudflare();
    const worker = track(getSql());
    for (const sql of [node, worker]) {
      expect(sql.options.prepare).toBe(false);
      expect(sql.options.max).toBe(5);
    }
  });

  test("Cloudflare with a Hyperdrive binding: connects through it, no TLS options, prepared statements on", () => {
    onCloudflare();
    context.env = { HYPERDRIVE: { connectionString: "postgres://hd:pw@hyperdrive.local:5432/db" } };
    const sql = track(getSql());
    expect(sql.options.host).toEqual(["hyperdrive.local"]);
    expect(sql.options.ssl).toBe(false);
    expect(sql.options.prepare).toBe(true);
    expect(sql.options.max).toBe(5);
  });

  test("Cloudflare without a binding falls back to DATABASE_URL", () => {
    onCloudflare();
    const sql = track(getSql());
    expect(sql.options.host).toEqual(["127.0.0.1"]);
  });

  test("throws without DATABASE_URL", () => {
    vi.stubEnv("DATABASE_URL", "");
    expect(() => getSql()).toThrow("DATABASE_URL is not set");
    onCloudflare();
    expect(() => getSql()).toThrow("DATABASE_URL is not set");
  });
});
