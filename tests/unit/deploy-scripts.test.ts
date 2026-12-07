// The deploy workflow's helper scripts (docs/plans/2026-12-07-cloudflare-workers.md): the
// Hyperdrive config from the migration URL, the wrangler.jsonc patch, and which Worker secrets
// are pruned. No network: the Cloudflare client is tested with a stand-in fetch.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { configBody, configName, parseOrigin, setHyperdriveId } from "../../scripts/ensure-hyperdrive.mjs";
import { secretsToPrune } from "../../scripts/prune-worker-secrets.mjs";
import { cloudflareApi, cloudflareList } from "../../scripts/lib/cloudflare-api.mjs";
import { collectWorkerSecrets, WORKER_SECRET_NAMES } from "../../scripts/lib/worker-secrets.mjs";

const SESSION = "postgres://postgres.abcd:p%40ss@aws-1-us-west-2.pooler.supabase.com:5432/postgres";

describe("ensure-hyperdrive", () => {
  test("parses the session pooler URL into an origin", () => {
    expect(parseOrigin(SESSION)).toEqual({
      scheme: "postgres",
      host: "aws-1-us-west-2.pooler.supabase.com",
      port: 5432,
      database: "postgres",
      user: "postgres.abcd",
      password: "p@ss",
    });
  });

  test("refuses the transaction pooler, a missing password and non-postgres URLs, without echoing the URL", () => {
    for (const url of [
      SESSION.replace(":5432", ":6543"),
      `${SESSION}?sslmode=verify-full`,
      `${SESSION}?sslmode=disable`,
      "postgres://user@host:5432/db",
      "mysql://u:secretpw@host/db",
      "not a url secretpw",
      undefined,
    ]) {
      let message = "";
      try {
        parseOrigin(url);
      } catch (error) {
        message = (error as Error).message;
      }
      expect(message).not.toBe("");
      expect(message).not.toContain("secretpw");
      expect(message).not.toContain("p@ss");
    }
  });

  test("caching off, a small connection limit", () => {
    const body = configBody(parseOrigin(SESSION));
    expect(body.name).toMatch(/^groomshield-db-[0-9a-f]{12}$/);
    expect(body.caching).toEqual({ disabled: true });
    expect(body.origin_connection_limit).toBe(5);
  });

  test("one config per origin: a new password keeps the name, a new host or user does not", () => {
    const name = configName(parseOrigin(SESSION));
    expect(configName(parseOrigin(SESSION.replace("p%40ss", "other")))).toBe(name);
    expect(configName(parseOrigin(SESSION.replace("aws-1", "aws-0")))).not.toBe(name);
    expect(configName(parseOrigin(SESSION.replace("postgres.abcd", "postgres.efgh")))).not.toBe(name);
    expect(name).not.toContain("p@ss");
    expect(parseOrigin(`${SESSION}?sslmode=require`).host).toBe("aws-1-us-west-2.pooler.supabase.com");
  });

  test("patches the binding's id in the real wrangler.jsonc and nothing else", () => {
    const text = fs.readFileSync(path.join(process.cwd(), "wrangler.jsonc"), "utf8");
    const id = "0123456789abcdef0123456789abcdef";
    const patched = JSON.parse(setHyperdriveId(text, id));
    expect(patched.hyperdrive).toEqual([{ binding: "HYPERDRIVE", id }]);
    expect({ ...patched, hyperdrive: undefined }).toEqual({ ...JSON.parse(text), hyperdrive: undefined });
    expect(() => setHyperdriveId(text, "not-an-id")).toThrow();
  });
});

describe("worker secrets", () => {
  test("splits managed names into set and missing", () => {
    const { secrets, missing } = collectWorkerSecrets({ DATABASE_URL: "x", GEMINI_API_KEY: "" });
    expect(secrets).toEqual({ DATABASE_URL: "x" });
    expect(missing).toHaveLength(WORKER_SECRET_NAMES.length - 1);
  });

  test("prunes only managed names that are empty here and set on the Worker", () => {
    const onWorker = ["DATABASE_URL", "GEMINI_API_KEY", "OPENAI_API_KEY", "SOMETHING_ELSE"];
    expect(secretsToPrune(onWorker, { DATABASE_URL: "x", OPENAI_API_KEY: "k" })).toEqual(["GEMINI_API_KEY"]);
    // DATABASE_URL is never pruned, even if it were empty (the deploy refuses that case anyway).
    expect(secretsToPrune(onWorker, {})).not.toContain("DATABASE_URL");
  });
});

describe("cloudflareApi", () => {
  const env = { CLOUDFLARE_API_TOKEN: "t", CLOUDFLARE_ACCOUNT_ID: "acc" };

  test("returns result; reports Cloudflare's errors without the request body", async () => {
    const ok = (async () => Response.json({ success: true, result: [1] })) as typeof fetch;
    await expect(cloudflareApi("hyperdrive/configs", { env, fetchImpl: ok })).resolves.toEqual([1]);
    const bad = (async () =>
      Response.json({ success: false, errors: [{ code: 2017, message: "bad origin" }] }, { status: 400 })) as typeof fetch;
    const call = cloudflareApi("hyperdrive/configs", { env, fetchImpl: bad, method: "POST", body: { password: "secretpw" } });
    await expect(call).rejects.toThrow(/2017: bad origin/);
    await expect(call).rejects.not.toThrow(/secretpw/);
  });

  test("cloudflareList follows pages until the last one", async () => {
    const seen: string[] = [];
    const paged = (async (url: string | URL | Request) => {
      const page = Number(new URL(String(url)).searchParams.get("page"));
      seen.push(String(page));
      return Response.json({ success: true, result: [`item${page}`], result_info: { page, total_pages: 3 } });
    }) as typeof fetch;
    await expect(cloudflareList("hyperdrive/configs", { env, fetchImpl: paged })).resolves.toEqual(["item1", "item2", "item3"]);
    expect(seen).toEqual(["1", "2", "3"]);
  });

  test("allow404 returns undefined; missing credentials throw", async () => {
    const notFound = (async () => new Response("", { status: 404 })) as typeof fetch;
    await expect(cloudflareApi("x", { env, fetchImpl: notFound, allow404: true })).resolves.toBeUndefined();
    await expect(cloudflareApi("x", { env: {} })).rejects.toThrow("CLOUDFLARE_API_TOKEN");
  });
});
