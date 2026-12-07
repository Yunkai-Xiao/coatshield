// The Worker's runtime secrets: the names the deploy workflow manages (GitHub Environment
// `production` → Worker secrets). Shared by write-worker-secrets.mjs and prune-worker-secrets.mjs.

export const WORKER_SECRET_NAMES = [
  "DATABASE_URL",
  "AUTH_TEST_LOGIN_EMAIL",
  "AUTH_TEST_LOGIN_PASSWORD",
  "GOOGLE_SITE_VERIFICATION",
  "BING_SITE_VERIFICATION",
  "SUPABASE_URL",
  "SUPABASE_PUBLISHABLE_KEY",
  "GEMINI_API_KEY",
  "OPENAI_API_KEY",
  "ANTHROPIC_API_KEY",
];

/**
 * Splits the managed names into the ones with a value (to upload) and the ones without (to
 * remove from the Worker, since `wrangler deploy --secrets-file` keeps secrets it is not given).
 * @param {Record<string, string | undefined>} env
 */
export function collectWorkerSecrets(env) {
  /** @type {Record<string, string>} */
  const secrets = {};
  /** @type {string[]} */
  const missing = [];
  for (const name of WORKER_SECRET_NAMES) {
    const value = env[name];
    if (value) secrets[name] = value;
    else missing.push(name);
  }
  return { secrets, missing };
}
