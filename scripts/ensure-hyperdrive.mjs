// node scripts/ensure-hyperdrive.mjs [wrangler.jsonc]
// Used by .github/workflows/deploy-cloudflare.yml right before the deploy. Finds or creates the
// Hyperdrive config for HYPERDRIVE_ORIGIN_URL and writes its id into the checkout's wrangler.jsonc
// (the committed file holds a placeholder).
//
// One config per origin: the name is `groomshield-db-` plus a hash of host, port, database and
// user. A new origin (a database move) gets a new config, bound only to the Worker being deployed,
// so the version serving traffic keeps its own until the deploy succeeds. The same origin with a
// new password updates its config in place (a password rotation). Old configs are left for the
// owner to delete once nothing uses them.
//
// Why Hyperdrive: Workers' own TLS sockets trust only public certificate authorities and
// Supabase's poolers present a certificate from Supabase's private root, so the Worker cannot
// open the connection itself; Hyperdrive does, and pools it. The origin is Supabase's session
// pooler (the DATABASE_MIGRATION_URL secret, port 5432); a transaction pooler (6543) is refused
// because Hyperdrive does its own transaction-mode pooling. Caching is off: the app reads its own
// writes. Prints the config's id only, never the connection string.
import { createHash } from "node:crypto";
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { cloudflareApi, cloudflareList } from "./lib/cloudflare-api.mjs";

export const CONFIG_PREFIX = "groomshield-db-";
export const BINDING = "HYPERDRIVE";

/** The config name for an origin: stable across password changes, new for a new database. */
export function configName(origin) {
  const key = `${origin.host}:${origin.port}/${origin.database}?user=${origin.user}`;
  return CONFIG_PREFIX + createHash("sha256").update(key).digest("hex").slice(0, 12);
}

/**
 * The Hyperdrive origin from a postgres:// URL. Error messages never contain the URL.
 * @param {string | undefined} url
 */
export function parseOrigin(url) {
  if (!url) throw new Error("HYPERDRIVE_ORIGIN_URL is not set");
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("HYPERDRIVE_ORIGIN_URL is not a valid URL");
  }
  if (parsed.protocol !== "postgres:" && parsed.protocol !== "postgresql:") {
    throw new Error("HYPERDRIVE_ORIGIN_URL must be a postgres:// URL");
  }
  const port = parsed.port ? Number(parsed.port) : 5432;
  // Hyperdrive encrypts with `require` by default and can verify the server only with an uploaded
  // CA certificate. A URL that asks for verification is refused rather than silently weakened.
  const sslmode = parsed.searchParams.get("sslmode");
  if (sslmode === "verify-ca" || sslmode === "verify-full") {
    throw new Error(`HYPERDRIVE_ORIGIN_URL asks for sslmode=${sslmode}; Hyperdrive needs an uploaded CA certificate for that (not set up)`);
  }
  if (sslmode === "disable") {
    throw new Error("HYPERDRIVE_ORIGIN_URL asks for sslmode=disable; the production database must use TLS");
  }
  if (port === 6543) {
    throw new Error("HYPERDRIVE_ORIGIN_URL points at a transaction pooler (6543); use the session pooler (5432)");
  }
  const user = decodeURIComponent(parsed.username);
  const password = decodeURIComponent(parsed.password);
  const database = decodeURIComponent(parsed.pathname.replace(/^\//, "")) || "postgres";
  if (!parsed.hostname || !user || !password) {
    throw new Error("HYPERDRIVE_ORIGIN_URL needs a host, a user and a password");
  }
  return { scheme: "postgres", host: parsed.hostname, port, database, user, password };
}

/** The create/update request body. */
export function configBody(origin) {
  return {
    name: configName(origin),
    origin,
    caching: { disabled: true },
    // The app's own pool is 5 per request; Supabase's free tier allows few connections.
    origin_connection_limit: 5,
  };
}

/**
 * wrangler.jsonc (strict JSON) with the HYPERDRIVE binding's id set.
 * @param {string} text
 * @param {string} id
 */
export function setHyperdriveId(text, id) {
  if (!/^[0-9a-f]{32}$/.test(id)) throw new Error("unexpected Hyperdrive id format");
  const config = JSON.parse(text);
  const bindings = (config.hyperdrive ?? []).filter((b) => b.binding === BINDING);
  if (bindings.length !== 1) throw new Error(`wrangler.jsonc must have exactly one ${BINDING} binding`);
  bindings[0].id = id;
  return `${JSON.stringify(config, null, 2)}\n`;
}

async function main() {
  const file = process.argv[2] ?? "wrangler.jsonc";
  const body = configBody(parseOrigin(process.env.HYPERDRIVE_ORIGIN_URL));
  /** @type {{ id: string; name: string }[]} */
  const configs = await cloudflareList("hyperdrive/configs");
  const existing = configs.find((c) => c.name === body.name);
  /** @type {{ id: string }} */
  const result = existing
    ? await cloudflareApi(`hyperdrive/configs/${existing.id}`, { method: "PUT", body })
    : await cloudflareApi("hyperdrive/configs", { method: "POST", body });
  fs.writeFileSync(file, setHyperdriveId(fs.readFileSync(file, "utf8"), result.id));
  console.log(`Hyperdrive ${body.name} ${existing ? "updated" : "created"}: ${result.id}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : "ensure-hyperdrive failed");
    process.exit(1);
  });
}
