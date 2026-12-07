// node scripts/write-worker-secrets.mjs <output path>
// Used by .github/workflows/deploy-cloudflare.yml: collects the Worker's runtime secrets from the
// environment (GitHub Environment `production`) into a JSON file for `wrangler deploy
// --secrets-file`. Writes only the non-empty ones, with file mode 0600, and prints their names,
// never a value. DATABASE_URL is required: production must run on Postgres. The managed names
// left empty are removed from the Worker after the deploy (prune-worker-secrets.mjs).
import fs from "node:fs";
import { collectWorkerSecrets } from "./lib/worker-secrets.mjs";

const out = process.argv[2];
if (!out) {
  console.error("usage: node scripts/write-worker-secrets.mjs <output path>");
  process.exit(2);
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is empty: refusing to deploy a Worker without its database");
  process.exit(1);
}

const { secrets } = collectWorkerSecrets(process.env);
fs.writeFileSync(out, JSON.stringify(secrets), { mode: 0o600 });
console.log(`Worker secrets written: ${Object.keys(secrets).join(", ")}`);
