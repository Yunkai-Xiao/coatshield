// A minimal Cloudflare REST API client for the deploy workflow's scripts. The token and account
// come from CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID. Errors carry Cloudflare's own error
// codes and messages, never a request body (bodies can hold a database password).

const API = "https://api.cloudflare.com/client/v4";

/**
 * @param {Record<string, string | undefined>} [env]
 * @returns {{ token: string; accountId: string }}
 */
export function cloudflareCredentials(env = process.env) {
  const token = env.CLOUDFLARE_API_TOKEN;
  const accountId = env.CLOUDFLARE_ACCOUNT_ID;
  if (!token || !accountId) {
    throw new Error("CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID must both be set");
  }
  return { token, accountId };
}

/**
 * Calls `/accounts/<account>/<path>` and returns the response's `result` (with `full`, the whole
 * payload, including `result_info`). With `allow404`, a 404 returns undefined instead of throwing.
 * @param {string} path
 * @param {{ method?: string; body?: unknown; allow404?: boolean; full?: boolean; fetchImpl?: typeof fetch; env?: Record<string, string | undefined> }} [options]
 * @returns {Promise<any>}
 */
export async function cloudflareApi(path, options = {}) {
  const { method = "GET", body, allow404 = false, full = false, fetchImpl = fetch, env = process.env } = options;
  const { token, accountId } = cloudflareCredentials(env);
  const response = await fetchImpl(`${API}/accounts/${accountId}/${path}`, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (allow404 && response.status === 404) return undefined;
  /** @type {{ success?: boolean; result?: unknown; result_info?: { page?: number; total_pages?: number }; errors?: { code: number; message: string }[] }} */
  let payload = {};
  try {
    payload = await response.json();
  } catch {
    // not JSON: reported below by status only
  }
  if (!response.ok || payload.success === false) {
    const reasons = (payload.errors ?? []).map((e) => `${e.code}: ${e.message}`).join("; ");
    throw new Error(`Cloudflare API ${method} ${path.split("/")[0]}/… failed (${response.status})${reasons ? `: ${reasons}` : ""}`);
  }
  return full ? payload : payload.result;
}

/**
 * Every item of a paginated list endpoint (`?page=&per_page=`).
 * @param {string} path
 * @param {Parameters<typeof cloudflareApi>[1]} [options]
 */
export async function cloudflareList(path, options = {}) {
  const perPage = 50;
  /** @type {any[]} */
  const items = [];
  for (let page = 1; page <= 100; page += 1) {
    const sep = path.includes("?") ? "&" : "?";
    const payload = await cloudflareApi(`${path}${sep}page=${page}&per_page=${perPage}`, { ...options, full: true });
    const batch = Array.isArray(payload?.result) ? payload.result : [];
    items.push(...batch);
    const totalPages = payload?.result_info?.total_pages;
    if (batch.length === 0 || (totalPages ? page >= totalPages : batch.length < perPage)) return items;
  }
  throw new Error(`Cloudflare API list ${path.split("/")[0]}/… has more than 100 pages`);
}
