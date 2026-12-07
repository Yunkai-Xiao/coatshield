// npm run smoke:site -- --base <url> [options]
// One read-mostly check of a running GroomShield: the Worker on workerd in CI, and the live site
// after a deploy (docs/plans/2026-12-07-cloudflare-workers.md, step 9). Node only, no dependencies.
// Prints one line per check (name, pass/fail, status), never a cookie value or a response body,
// and exits 1 if any check fails.
//
// Options:
//   --base <url>             required; the site to check
//   --expect-store <s>       postgres (default) | json: what /api/v1/health must report
//   --expect-origin <url>    also check robots.txt, sitemap.xml and canonical links name this origin
//   --write                  CI only: change the demo salon policy in a fresh sandbox and read it back
//   --origin-check           live only (writes nothing): sign-out with the site's own Origin passes,
//                            a foreign Origin gets 403, and redirects stay on the site's origin
//   --wait <seconds>         retry the first health request until it answers 200 (default 60)
import { parseArgs } from "node:util";

const { values } = parseArgs({
  options: {
    base: { type: "string" },
    "expect-store": { type: "string", default: "postgres" },
    "expect-origin": { type: "string" },
    write: { type: "boolean", default: false },
    "origin-check": { type: "boolean", default: false },
    wait: { type: "string", default: "60" },
  },
});

if (!values.base) {
  console.error("smoke:site: --base <url> is required");
  process.exit(2);
}
const BASE = values.base.replace(/\/+$/, "");
const BASE_ORIGIN = new URL(BASE).origin;
const EXPECT_STORE = values["expect-store"];
const EXPECT_ORIGIN = values["expect-origin"]?.replace(/\/+$/, "");
const WAIT_S = Number(values.wait);
const TIMEOUT_MS = 15_000;

let failures = 0;
function report(name, ok, detail = "") {
  if (!ok) failures += 1;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
}

async function get(path, init = {}) {
  return fetch(`${BASE}${path}`, {
    redirect: "manual",
    signal: AbortSignal.timeout(TIMEOUT_MS),
    ...init,
  });
}

/** Runs one check; an exception (timeout, refused connection) is a failure, not a crash. */
async function check(name, fn) {
  try {
    const result = await fn();
    if (result === true || result === undefined) report(name, true);
    else report(name, false, String(result));
  } catch (err) {
    report(name, false, err instanceof Error ? `${err.name}: ${err.message}` : "error");
  }
}

const header = (res, name) => res.headers.get(name);
const locationOf = (res) => {
  const loc = header(res, "location");
  return loc ? new URL(loc, BASE) : null;
};

// 0. Wait for the server (first deploy: certificate; CI: wrangler dev startup).
async function waitForHealth() {
  const deadline = Date.now() + WAIT_S * 1000;
  let last = "no answer";
  while (Date.now() < deadline) {
    try {
      const res = await get("/api/v1/health");
      if (res.status === 200) return true;
      last = `status ${res.status}`;
    } catch (err) {
      last = err instanceof Error ? err.name : "error";
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
  report("site answers /api/v1/health within --wait", false, last);
  return false;
}

if (!(await waitForHealth())) process.exit(1);

// 1. Health
await check("health: 200, ok, store, no-store, noindex, referrer-policy", async () => {
  const res = await get("/api/v1/health");
  const body = await res.json();
  if (res.status !== 200) return `status ${res.status}`;
  if (body.ok !== true) return "ok is not true";
  if (body.store !== EXPECT_STORE) return `store is ${body.store}, expected ${EXPECT_STORE}`;
  if (!header(res, "cache-control")?.includes("no-store")) return "cache-control lacks no-store";
  if (header(res, "x-robots-tag") !== "noindex, nofollow") return `x-robots-tag ${header(res, "x-robots-tag")}`;
  if (header(res, "referrer-policy") !== "strict-origin") return `referrer-policy ${header(res, "referrer-policy")}`;
});

// 2. Many requests: a database client shared between requests fails here on Workers.
await check("health: 10 in sequence, then 10 at once, all 200", async () => {
  for (let i = 0; i < 10; i += 1) {
    const res = await get("/api/v1/health");
    if (res.status !== 200) return `sequential #${i + 1}: status ${res.status}`;
    const body = await res.json();
    if (body.ok !== true) return `sequential #${i + 1}: ok is not true`;
  }
  const all = await Promise.all(Array.from({ length: 10 }, () => get("/api/v1/health")));
  const bodies = await Promise.all(all.map((r) => r.json().catch(() => ({}))));
  const bad = all.findIndex((r, i) => r.status !== 200 || bodies[i].ok !== true);
  if (bad !== -1) return `parallel #${bad + 1}: status ${all[bad].status}`;
});

// 3. The seeded demo desk.
await check("GET /api/v1/intakes without a cookie: 3 intakes", async () => {
  const res = await get("/api/v1/intakes");
  if (res.status !== 200) return `status ${res.status}`;
  const body = await res.json();
  if (!Array.isArray(body.intakes) || body.intakes.length !== 3) return `${body.intakes?.length} intakes`;
});

// 4. Pages.
const PAGES = [
  "/",
  "/zh",
  "/ja",
  "/ko",
  "/waiver-generator",
  "/templates",
  "/zh/templates",
  "/login",
  "/demo",
  "/intake/kumo-atelier",
  "/llms.txt",
  "/robots.txt",
  "/sitemap.xml",
];
for (const path of PAGES) {
  await check(`GET ${path}: 200, referrer-policy`, async () => {
    const res = await get(path);
    await res.arrayBuffer();
    if (res.status !== 200) return `status ${res.status}`;
    if (header(res, "referrer-policy") !== "strict-origin") return `referrer-policy ${header(res, "referrer-policy")}`;
  });
}

// 5. noindex on private pages only.
for (const path of ["/login", "/demo", "/intake/kumo-atelier"]) {
  await check(`${path}: x-robots-tag noindex`, async () => {
    const res = await get(path);
    await res.arrayBuffer();
    if (header(res, "x-robots-tag") !== "noindex, nofollow") return `x-robots-tag ${header(res, "x-robots-tag")}`;
  });
}
for (const path of ["/", "/zh"]) {
  await check(`${path}: no x-robots-tag`, async () => {
    const res = await get(path);
    await res.arrayBuffer();
    if (header(res, "x-robots-tag") !== null) return `x-robots-tag ${header(res, "x-robots-tag")}`;
  });
}

// 6. Redirects. Live (--origin-check), the Location must stay on the site's own origin; under
// wrangler dev the host may differ, so only path and query are compared there.
async function expectRedirect(path, status, wantPath, wantNext) {
  const res = await get(path);
  await res.arrayBuffer();
  if (res.status !== status) return `status ${res.status}`;
  const loc = locationOf(res);
  if (!loc) return "no location";
  if (values["origin-check"] && loc.origin !== BASE_ORIGIN) return `location origin ${loc.origin}`;
  if (loc.pathname !== wantPath) return `location path ${loc.pathname}`;
  if (wantNext !== undefined && loc.searchParams.get("next") !== wantNext) return `next=${loc.searchParams.get("next")}`;
}
await check("/en: 308 to /", () => expectRedirect("/en", 308, "/"));
await check("/en/templates: 308 to /templates", () => expectRedirect("/en/templates", 308, "/templates"));
await check("/dashboard without a session: 307 to /login?next=/dashboard", () =>
  expectRedirect("/dashboard", 307, "/login", "/dashboard")
);

// 7. Legacy rewrite.
await check("GET /api/salon (legacy rewrite): 200 with a salon", async () => {
  const res = await get("/api/salon");
  if (res.status !== 200) return `status ${res.status}`;
  const body = await res.json();
  if (!body.salon || typeof body.salon !== "object") return "no salon object";
});

// 8. Branded 404.
await check("unknown URL: 404 html", async () => {
  const res = await get("/no-such-page-smoke-check");
  await res.arrayBuffer();
  if (res.status !== 404) return `status ${res.status}`;
  if (!header(res, "content-type")?.startsWith("text/html")) return `content-type ${header(res, "content-type")}`;
});

// 9 and 10 read the home page's HTML.
let homeHtml = "";
try {
  homeHtml = await (await get("/")).text();
} catch {
  // Reported by the checks below.
}

function attr(tag, name) {
  return tag.match(new RegExp(`${name}="([^"]*)"`))?.[1] ?? null;
}
const unescape = (s) => s.replace(/&amp;/g, "&");

await check("og:image: 200 image/png", async () => {
  const tag = homeHtml.match(/<meta[^>]+property="og:image"[^>]*>/)?.[0];
  const content = tag && attr(tag, "content");
  if (!content) return "no og:image";
  const u = new URL(unescape(content), BASE);
  const res = await get(u.pathname + u.search);
  await res.arrayBuffer();
  if (res.status !== 200) return `status ${res.status}`;
  if (header(res, "content-type") !== "image/png") return `content-type ${header(res, "content-type")}`;
});

await check("a /_next/static script: 200, immutable, referrer-policy", async () => {
  const src = homeHtml.match(/src="(\/_next\/static\/[^"]+\.js)"/)?.[1];
  if (!src) return "no /_next/static script in /";
  const res = await get(unescape(src));
  await res.arrayBuffer();
  if (res.status !== 200) return `status ${res.status}`;
  if (!header(res, "cache-control")?.includes("immutable")) return `cache-control ${header(res, "cache-control")}`;
  if (header(res, "referrer-policy") !== "strict-origin") return `referrer-policy ${header(res, "referrer-policy")}`;
});

// The origin the site was built for.
if (EXPECT_ORIGIN) {
  await check(`robots.txt names ${EXPECT_ORIGIN}/sitemap.xml`, async () => {
    const text = await (await get("/robots.txt")).text();
    if (!text.includes(`Sitemap: ${EXPECT_ORIGIN}/sitemap.xml`)) return "sitemap line missing";
  });
  await check("sitemap.xml lists only the expected origin", async () => {
    const text = await (await get("/sitemap.xml")).text();
    if (!text.includes(`<loc>${EXPECT_ORIGIN}</loc>`)) return "home <loc> missing";
    if (!text.includes(`<loc>${EXPECT_ORIGIN}/zh</loc>`)) return "/zh <loc> missing";
    if (text.includes("localhost") || text.includes("vercel.app")) return "names localhost or vercel.app";
  });
  for (const [path, want] of [
    ["/", EXPECT_ORIGIN],
    ["/zh", `${EXPECT_ORIGIN}/zh`],
  ]) {
    await check(`${path}: canonical ${want}`, async () => {
      const html = await (await get(path)).text();
      const tag = (html.match(/<link[^>]*>/g) ?? []).find((t) => attr(t, "rel") === "canonical");
      const href = tag && attr(tag, "href");
      if (href !== want) return `canonical ${href}`;
    });
  }
}

// CI only: a write in a fresh sandbox, read back with its cookie, invisible without it.
if (values.write) {
  await check("PUT /api/v1/salon in a new sandbox, read back; others unaffected", async () => {
    const before = (await (await get("/api/v1/salon")).json()).salon?.cancellationHours;
    if (typeof before !== "number") return "no cancellationHours";
    const next = before === 36 ? 24 : 36;
    const put = await get("/api/v1/salon", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ cancellationHours: next }),
    });
    await put.arrayBuffer();
    if (put.status !== 200) return `PUT status ${put.status}`;
    const setCookie = put.headers.getSetCookie().find((c) => c.startsWith("cs_demo_sid="));
    if (!setCookie) return "no cs_demo_sid cookie";
    if (!/;\s*httponly/i.test(setCookie)) return "cookie is not HttpOnly";
    const cookie = setCookie.split(";")[0];
    const mine = (await (await get("/api/v1/salon", { headers: { cookie } })).json()).salon?.cancellationHours;
    if (mine !== next) return `read back ${mine}, expected ${next}`;
    const others = (await (await get("/api/v1/salon")).json()).salon?.cancellationHours;
    if (others !== before) return `a visitor without the cookie sees ${others}`;
  });
}

// The request-body limit: a body over the Worker's guard (cloudflare/body-guard.mjs, 1.3 MB) is
// refused before the app reads it. Nothing is stored.
await check("POST with a 1.4 MB body: 413", async () => {
  const res = await get("/api/v1/intakes", {
    method: "POST",
    headers: { "content-type": "application/json", origin: BASE_ORIGIN },
    body: `{"pad":"${"x".repeat(1_400_000)}"}`,
  });
  await res.arrayBuffer();
  if (res.status !== 413) return `status ${res.status}`;
});

// Live only: the CSRF origin check on the real host. Writes nothing (no session to end).
if (values["origin-check"]) {
  const logout = (origin) =>
    get("/api/v1/auth/logout", {
      method: "POST",
      headers: { "content-type": "application/json", origin },
      body: "{}",
    });
  await check("sign-out with the site's own Origin: 200 ok", async () => {
    const res = await logout(BASE_ORIGIN);
    const body = await res.json().catch(() => ({}));
    if (res.status !== 200 || body.ok !== true) return `status ${res.status}`;
  });
  await check("sign-out with a foreign Origin: 403", async () => {
    const res = await logout("https://example.invalid");
    await res.arrayBuffer();
    if (res.status !== 403) return `status ${res.status}`;
  });
}

console.log(failures === 0 ? "smoke:site passed" : `smoke:site: ${failures} check(s) failed`);
process.exit(failures === 0 ? 0 : 1);
