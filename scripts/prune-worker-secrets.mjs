// node scripts/prune-worker-secrets.mjs
// Used by .github/workflows/deploy-cloudflare.yml after the deploy. `wrangler deploy
// --secrets-file` keeps every Worker secret the file does not name, so a secret removed from the
// GitHub Environment (an AI key, the test login) would otherwise live on in the Worker. This
// deletes the managed names (lib/worker-secrets.mjs) that are empty in the environment and still
// set on the Worker. It never touches a name it does not manage, and prints names only.
import { pathToFileURL } from "node:url";
import { cloudflareApi } from "./lib/cloudflare-api.mjs";
import { collectWorkerSecrets } from "./lib/worker-secrets.mjs";

export const WORKER = "groomshield";

/**
 * @param {string[]} onWorker secret names the Worker has now
 * @param {Record<string, string | undefined>} env
 * @returns {string[]} the managed names to delete
 */
export function secretsToPrune(onWorker, env) {
  const { missing } = collectWorkerSecrets(env);
  return missing.filter((name) => onWorker.includes(name) && name !== "DATABASE_URL");
}

async function main() {
  const base = `workers/scripts/${WORKER}/secrets`;
  /** @type {{ name: string }[] | undefined} */
  const current = await cloudflareApi(base, { allow404: true });
  const names = (current ?? []).map((s) => s.name);
  const prune = secretsToPrune(names, process.env);
  for (const name of prune) {
    await cloudflareApi(`${base}/${encodeURIComponent(name)}`, { method: "DELETE" });
  }
  console.log(prune.length ? `Worker secrets removed: ${prune.join(", ")}` : "No Worker secret to remove");
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : "prune failed");
    process.exit(1);
  });
}
