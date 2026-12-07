// The Worker this repository deploys. The deploy token can change any Worker in the account, so
// this file is what pins the name and the one hostname (docs/plans/2026-12-07-cloudflare-workers.md).
import fs from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";

const text = fs.readFileSync(path.join(process.cwd(), "wrangler.jsonc"), "utf8");
// Strict JSON on purpose (no comments), so it parses here without a JSONC parser.
const config = JSON.parse(text);

describe("wrangler.jsonc", () => {
  test("names this app's Worker and only its own hostname", () => {
    expect(config.name).toBe("groomshield");
    expect(config.routes).toEqual([{ pattern: "groomshield.aokanalab.com", custom_domain: true }]);
    expect(config.services[0].service).toBe(config.name);
  });

  test("never targets the AokanaLab Worker, the apex or www", () => {
    expect(text).not.toMatch(/"name":\s*"aokanalab"/);
    const patterns = (config.routes as { pattern: string }[]).map((r) => r.pattern);
    expect(patterns).not.toContain("aokanalab.com");
    expect(patterns).not.toContain("www.aokanalab.com");
    expect(patterns.every((p) => !p.includes("*"))).toBe(true);
  });

  test("one public hostname: no workers.dev, no preview URLs", () => {
    expect(config.workers_dev).toBe(false);
    expect(config.preview_urls).toBe(false);
  });

  test("entry is the body guard; the database goes through one Hyperdrive binding", () => {
    expect(config.main).toBe("cloudflare/worker.mjs");
    // The committed id is a placeholder: the deploy workflow writes the real one
    // (scripts/ensure-hyperdrive.mjs), and wrangler dev uses a local connection string.
    expect(config.hyperdrive).toEqual([{ binding: "HYPERDRIVE", id: "0".repeat(32) }]);
  });

  test("Node compatibility on; no secret in plain vars", () => {
    expect(config.compatibility_flags).toContain("nodejs_compat");
    for (const key of Object.keys(config.vars ?? {})) {
      expect(key).not.toMatch(/URL|KEY|PASSWORD|SECRET|TOKEN|EMAIL/);
    }
  });
});
