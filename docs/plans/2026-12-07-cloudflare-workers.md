# Move production hosting to Cloudflare Workers at groomshield.aokanalab.com

- Status: implemented (Part A; the Part B rollout waits for the owner)
- Date: 2026-12-07
- Task: Move GroomShield production from Vercel to Cloudflare Workers, served at `https://groomshield.aokanalab.com`. That host becomes the main URL (`NEXT_PUBLIC_SITE_URL`, canonical, sitemap) and `coatshield.vercel.app` permanently redirects to it. The apex and `www` of `aokanalab.com` belong to another Worker (`aokanalab`) and must not be touched.

## Goal

- A salon owner, groomer or pet parent opens `https://groomshield.aokanalab.com` and gets the same product as today: marketing pages in four languages, `/demo`, `/login`, `/dashboard`, `/intake/<slug>`, the API, on the same Postgres data.
- Every old link (`https://coatshield.vercel.app/<path>?<query>`) answers `308` to the same path and query on the new host.
- Search engines see one site: canonical URLs, hreflang, `robots.txt`, `sitemap.xml`, JSON-LD and `/llms.txt` all name the new origin.
- The owner can deploy, roll back the Worker, and point traffic back to Vercel with documented commands. No secret value is in the repository, a commit, a log or a chat.

## Context

What exists today:

- Hosting: Vercel, deployed by hand with `npx vercel --prod` (`README.md:164`). `vercel.json` sets `framework: nextjs`, region `pdx1`. The repository uses Git's SHA-256 object format, which Vercel's Git integration cannot clone (`docs/06-product-architecture-integration-and-deployment.md:80-86`); GitHub Actions can (CI already runs there).
- Next.js 16.4.6, App Router, three root layouts, `experimental.globalNotFound`, `serverExternalPackages: ["postgres"]`, and `redirects()` / `rewrites()` / `headers()` in `next.config.ts:18-54`. `src/proxy.ts` redirects `/dashboard` without a session cookie. `src/instrumentation.ts` logs request errors. No route uses `revalidate`, `"use cache"`, `after()` or the edge runtime; `images.unoptimized` is true.
- Database: `src/server/repos/postgres/client.ts:13-38` creates one postgres.js client per process on `globalThis` (max 5, `prepare: false`, `max_pipeline: 1`, timeouts) for Supabase's transaction pooler in us-west-2. `src/server/repos/postgres/index.ts:12-14` builds the repos once, at module load of `src/server/container.ts:25-26`, and they keep that client forever.
- Only route handlers reach the database: the lint layers (`eslint.config.mjs`, blocks 1 and 6) keep pages and components off `src/server/**`.
- Demo store: `src/server/repos/json/store.ts:50-51` writes to `/tmp` when `serverEnv.isServerless()` (`VERCEL` or `AWS_LAMBDA_FUNCTION_NAME`). It is used only when `DATABASE_URL` is unset (`src/server/container.ts:25-26`); production sets `DATABASE_URL`, so production never uses it. The module is still imported by the container on every start.
- Vercel-specific code: cookie `secure` uses `serverEnv.isVercel()` (`src/server/auth/session.ts:26`, `src/server/demo-session.ts:27`); the rate-limit address is the first `x-forwarded-for` entry (`src/server/auth/session.ts:60-64`); `src/lib/seo/site.ts:6-29` reads `VERCEL_ENV` and `VERCEL_PROJECT_PRODUCTION_URL`; `src/components/VercelInsights.tsx` renders Vercel Web Analytics and Speed Insights in all three root layouts.
- Production env in Vercel: `DATABASE_URL`, `NEXT_PUBLIC_SITE_URL`, `GOOGLE_SITE_VERIFICATION`, `AUTH_TEST_LOGIN_EMAIL`, `AUTH_TEST_LOGIN_PASSWORD`, `NEXT_PUBLIC_SIGN_IN_ENABLED=1`, `AI_PROVIDER`. `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY` are not set, so email sign-in is off and only the test login is on.
- `DATABASE_MIGRATION_URL` is a secret of the GitHub Environment `production`, which allows deployments from `main` only (`.github/workflows/db-migrate.yml:10-14`). Migration scripts run in Node and do not change.

Facts checked for this plan (2026-12-07):

- `@opennextjs/cloudflare@1.20.20` has peer `next: ">=15.5.29 <16 || >=16.4.5"` and `wrangler: "^4.148.0"`; latest `wrangler` is 4.171.1 (needs Node 22.12+; CI uses Node 24). Its docs list App Router, route handlers, SSG, Turbopack builds, and `proxy.ts` ("Node Middleware", experimental since 1.20.3). `vinext@1.4.8` needs Vite 8 and `react ^19.3.1` (the repo has 19.3.0).
- OpenNext's docs say Windows is not fully supported and recommend building in CI on Linux. The build also copies the build machine's Next `.env*` files into the Worker bundle (`init.ts`, `populateProcessEnv`). The implementer's machine is Windows and may hold `.env.local`.
- OpenNext copies every string binding (vars and secrets) into `process.env` on the first request, before it imports the Next server, so module-level reads such as `src/server/container.ts:25` see `DATABASE_URL`.
- OpenNext and Cloudflare both state that a database client created in one request cannot be used in another on Workers (`Cannot perform I/O on behalf of a different request`).
- The installed `postgres@4.2.0` has a `workerd` export (`node_modules/postgres/package.json`, `src/cf.js`, over `cloudflare:sockets` with STARTTLS). OpenNext uses the `workerd` build for packages in `serverExternalPackages`, and names `postgres`.
- Cloudflare limits page: Workers Free has 10 ms CPU per request and 100,000 requests a day; Paid has 30 s CPU by default. Worker size is 64 MiB uncompressed on both plans (the 3 MiB / 10 MiB compressed limit in the task brief and in OpenNext's docs is no longer on Cloudflare's limits page; the deploy output is the final word). Six simultaneous outgoing connections per request on both plans.
- Hyperdrive is included in Workers Free (100,000 queries a day). Its docs say: use Supabase's direct connection, not a pooled one; do not use `prepare: false` with postgres.js; query caching is on by default.
- Placement: `"placement": { "region": "aws:us-west-2" }` runs the Worker's fetch handler in the Cloudflare location nearest that cloud region, on all plans. Static assets are still served nearest the visitor.
- Custom Domains: `routes: [{ "pattern": "<host>", "custom_domain": true }]` creates the DNS record and certificate. It only affects that hostname.
- Cloudflare request headers: `CF-Connecting-IP` is set by Cloudflare. If the client sends its own `X-Forwarded-For`, Cloudflare appends to it, so its first entry is client-controlled.
- `wrangler deploy --secrets-file <file>` uploads secrets with the deploy, additively. `opennextjs-cloudflare deploy -- <wrangler options>` passes options through.

Next.js 16 guides consulted: `node_modules/next/dist/docs/01-app/01-getting-started/17-deploying.md` (Adapters: Cloudflare has its own integration, not a verified adapter yet), `01-app/02-guides/deploying-to-platforms.md`, `01-app/02-guides/self-hosting.md`, `01-app/02-guides/environment-variables.md` (`NEXT_PUBLIC_*` is inlined at build time), `01-app/03-api-reference/03-file-conventions/proxy.md` (Proxy runs on the Node.js runtime), `01-app/03-api-reference/05-config/01-next-config-js/serverExternalPackages.md`.

Cloudflare / OpenNext pages consulted: opennext.js.org/cloudflare (index, get-started, howtos/db, howtos/env-vars, howtos/workerd, howtos/dev-deploy, caching, cli, bindings, troubleshooting); developers.cloudflare.com: workers/platform/limits, workers/configuration/placement, workers/configuration/routing/custom-domains, workers/configuration/secrets, workers/wrangler/commands, hyperdrive (pricing, limits, supabase, postgres-js), fundamentals/reference/http-headers.

The repository is public. The Cloudflare account id and zone id are in the task brief; this plan and the code refer to them as the GitHub variable `CLOUDFLARE_ACCOUNT_ID` and "the zone `aokanalab.com`" and never print them.

## Approach

**Adapter: OpenNext (`@opennextjs/cloudflare`).** It runs the real Next.js server build on Workers with `nodejs_compat`, so the app code, the three root layouts, `proxy.ts`, `next.config.ts` redirects/rewrites/headers and the existing test suites stay as they are. `npm run build` stays plain `next build`; the adapter is a second step used only by the Workers build. Rejected: vinext. It reimplements the Next API on Vite; this app depends on Next-specific behaviour (global-not-found, three root layouts, metadata routes, `next/og`), its peer range does not match the installed React, and a rewrite of the build is not justified for an existing production app.

**Build and deploy in GitHub Actions, not on the implementer's machine.** Reasons: OpenNext does not support Windows well; a local build would bake local `.env*` files into the Worker; the repository's SHA-256 format rules out Cloudflare's and Vercel's Git integrations but not Actions; the GitHub Environment `production` already restricts secrets to `main`. Deploys stay manual (a `workflow_dispatch` with a typed confirmation), like today's manual `vercel --prod` and the DB migrate workflow. Rejected: local `wrangler deploy` (the reasons above), Workers Builds (cannot clone a SHA-256 repository; unverified, so not relied on).

**Database: a postgres.js client per request, straight to Supabase's transaction pooler, with a placement hint.** _(Superseded in review: the Worker cannot verify Supabase's private CA, so it connects through Hyperdrive; see Deviation 8.)_ `getSql()` keeps the process-wide pool on Node (local, CI, tests, a Vercel rollback) and, on Workers, returns one client per request, keyed by the request's `ExecutionContext` from `getCloudflareContext()`. Driver options are identical on both runtimes. The repos are no longer built once: `postgresRepos()` and `postgresAccounts()` return thin objects that resolve the current client on each call. `DATABASE_URL` stays the one switch and the one secret. The placement hint `aws:us-west-2` puts the Worker next to the database, so the per-request connect (TCP, TLS, auth: about five round trips) costs a few milliseconds each. Rejected for now: Hyperdrive. It would need Supabase's direct connection (IPv6-only on the free tier, unverified from Hyperdrive) or the session pooler (15-connection pool), `prepare: true` on Workers but `false` elsewhere, caching turned off by hand (the desk reads its own writes), a second copy of the database credential, and a binding that `next start` and the tests do not have. It becomes worth it if connection time shows up in request duration; see Out of scope.

**No filesystem on Workers.** `serverEnv.isCloudflare()` (the documented `navigator.userAgent === "Cloudflare-Workers"` check) turns the JSON demo store into memory-only, so a Worker without `DATABASE_URL` (a preview) still works and nothing calls `fs`. Production must report `store: "postgres"`; the deploy workflow fails if it does not.

**Client address and cookies.** On Workers the rate-limit address is `CF-Connecting-IP` (the first `X-Forwarded-For` entry is client-controlled behind Cloudflare). Cookies are `Secure` on Workers.

**Analytics: removed in this change.** Vercel Web Analytics and Speed Insights cannot work off Vercel. Their component, packages, flag and privacy filter are deleted. Cloudflare Web Analytics is not added here: its beacon cannot run the existing `beforeSend` filter (private pages report nothing, query strings stripped), so it needs its own privacy design. Cloudflare's server-side request metrics for the Worker need no script and are available at once. See Open questions.

**Caching.** No route revalidates, so the incremental cache is OpenNext's read-only Workers Static Assets cache: no R2, KV, D1 or Durable Objects, nothing billable. Cache interception is on, so prerendered pages are served without loading the Next server (less CPU).

**The old host.** A separate, tiny Vercel deployment (`deploy/vercel-redirect/`: a `vercel.json` with one catch-all permanent redirect) is promoted to production on the existing Vercel project. The app's own `vercel.json` stays in the root, unchanged, so a Vercel rollback of the app still builds. Rejected: a redirect in `next.config.ts` keyed on host (keeps the whole app deployed on Vercel only to redirect) and the dashboard's domain redirect (works only between domains of the same project).

**Order, so the site is never down.** The new hostname has no traffic today. (1) Merge the code; production on Vercel is unaffected. (2) Deploy the Worker on `groomshield.aokanalab.com` and verify it there while Vercel keeps serving the old host. (3) Only after every live check passes, promote the redirect on Vercel. (4) Search Console and the other owner follow-ups.

## Design

No UI change. No page, component layout, CSS or copy changes; the only difference in the HTML is that the Vercel analytics scripts are no longer injected on Vercel builds. `npm run ui:snapshots` is not required; the browser suites (`npm run test:e2e`, `npm run test:e2e:auth`) must pass unchanged.

## Steps

Part A is one pull request. It is safe to merge while production is still on Vercel. Part B is the rollout after the merge.

### Part A: code

0. **Install**
   - Run `npm ci` if `node_modules` is missing.
   - Run `npm install @opennextjs/cloudflare@^1.20.20` and `npm install --save-dev wrangler@^4.171.1`.
   - Run `npm uninstall @vercel/analytics @vercel/speed-insights` (their only importer is removed in step 7; do steps 0 and 7 in the same commit so the build never breaks).
   - Done when: `package.json` lists `@opennextjs/cloudflare` under `dependencies` and `wrangler` under `devDependencies`; neither `@vercel/*` package is in `package.json` or `package-lock.json`; `package-lock.json` contains `@cloudflare/workerd-linux-64` (CI runs `npm ci` on Linux).

1. **Ignore build output**
   - Files: `.gitignore`, `eslint.config.mjs`, `tsconfig.json`.
   - Change: `.gitignore`: add `/.open-next/`, `/.wrangler/`, `.dev.vars*`. `eslint.config.mjs` `globalIgnores`: add `".open-next/**"`, `".wrangler/**"`. `tsconfig.json` `exclude`: `["node_modules", ".open-next", ".wrangler"]`.
   - Done when: `git status` shows none of these directories after a Workers build; `npm run lint` and `npm run typecheck` do not read them.

2. **`serverEnv.isCloudflare()`**
   - Files: `src/server/config/env.ts`, `tests/unit/server/env.test.ts`.
   - Change: add
     ```ts
     /** True inside the Cloudflare Workers runtime (workerd), deployed or under `wrangler dev`. */
     isCloudflare(): boolean {
       return typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";
     },
     ```
     Update the file's header comment: it is the only file in `src/server` that reads the environment or detects the runtime. Replace "Vercel" with "the host (GitHub Environment `production` for the Worker)" in the comments on `supabasePublishableKey` and `dataDirOverride`.
   - Test: `isCloudflare()` is false by default; true with `vi.stubGlobal("navigator", { userAgent: "Cloudflare-Workers" })`; false with `{ userAgent: "Node.js/24" }`. Call `vi.unstubAllGlobals()` in `afterEach`.
   - Done when: the new tests pass.

3. **Cookies and client address on Workers**
   - Files: `src/server/auth/session.ts`, `src/server/demo-session.ts`, `tests/api/intakes.test.ts` (the existing `secure` cases), a new `tests/unit/server/auth-session.test.ts`.
   - Change, both files: `secure = serverEnv.isVercel() || serverEnv.isCloudflare() || x-forwarded-proto === "https"`.
   - Change, `clientIp()` in `session.ts`:
     ```ts
     async clientIp() {
       const h = await headers();
       const raw = serverEnv.isCloudflare()
         ? h.get("cf-connecting-ip")
         : h.get("x-forwarded-for")?.split(",")[0];
       const ip = raw?.trim();
       return ip ? ip.slice(0, 100) : "unknown";
     },
     ```
     Update the interface comment: "the client's address for rate limits: `CF-Connecting-IP` on Cloudflare (there the first `x-forwarded-for` entry is client-supplied), else the first `x-forwarded-for` entry, else `unknown`".
   - Tests (use `tests/helpers/fake-next-headers.ts`): off Cloudflare, `x-forwarded-for: "1.2.3.4, 9.9.9.9"` gives `1.2.3.4` and a `cf-connecting-ip` header is ignored; on Cloudflare (navigator stub), `cf-connecting-ip: 5.6.7.8` wins over a spoofed `x-forwarded-for: 1.1.1.1`, and with no `cf-connecting-ip` the result is `unknown`; on Cloudflare the session cookie and the demo cookie are set with `secure: true` without `x-forwarded-proto`.
   - Done when: the new tests pass and `tests/api`, `tests/db/auth-api.test.ts`, `tests/db/test-login-api.test.ts` pass unchanged.

4. **A database client per request on Workers**
   - Files: `src/server/repos/postgres/client.ts`, `tests/unit/server/postgres-client.test.ts` (new).
   - Change: move the options object to a module constant `OPTIONS` (unchanged values; keep the comments) and a helper `create(url)` that returns `postgres(url, { ...OPTIONS, ...sslOptions(url), onnotice: () => {} })`. `getSql()` becomes:
     ```ts
     import { getCloudflareContext } from "@opennextjs/cloudflare";

     // Workers: a connection opened in one request cannot be used in another, so the client is
     // per request, keyed by that request's ExecutionContext. It is not closed here: the runtime
     // closes its sockets when the request ends.
     const perRequest = new WeakMap<object, Sql>();

     export function getSql(): Sql {
       const url = serverEnv.databaseUrl();
       if (!url) throw new Error("DATABASE_URL is not set");
       if (serverEnv.isCloudflare()) {
         const key: object = getCloudflareContext().ctx;
         let sql = perRequest.get(key);
         if (!sql) {
           sql = create(url);
           perRequest.set(key, sql);
         }
         return sql;
       }
       if (!globalThis.__coatshieldSql) globalThis.__coatshieldSql = create(url);
       return globalThis.__coatshieldSql;
     }
     ```
     Update the file's header comment: one client per process on Node; one per request on Workers. Do not add `fetch_types: false` (the schema has a `text[]` column, `supabase/migrations/20261201000100_init_app_schema.sql:38`) and do not change `prepare`, `max` or the timeouts.
   - Do not call `initOpenNextCloudflareForDev()` in `next.config.ts`: the app uses no bindings, and `next dev` / `next start` take the Node branch.
   - Tests (`vi.mock("@opennextjs/cloudflare", ...)` with a controllable `ctx`; `DATABASE_URL` stubbed to `postgres://u:p@127.0.0.1:1/x`; nothing connects): on Node two calls return the same client and it is `globalThis.__coatshieldSql`; on Cloudflare (navigator stub) two calls with the same `ctx` return the same client, a different `ctx` returns a different one, and `globalThis.__coatshieldSql` stays undefined; `options.prepare === false`, `options.max === 5` in both modes; unset `DATABASE_URL` throws. End every created client in `afterEach` (`sql.end({ timeout: 1 })`).
   - Done when: the new tests pass; `tests/unit/server/connection-options.test.ts` passes unchanged.

5. **Repos that resolve the client on each call**
   - Files: `src/server/repos/postgres/index.ts`, `tests/unit/server/postgres-index.test.ts` (new).
   - Change: keep `createPostgresRepos` and `createPostgresAccounts` untouched. In `index.ts`:
     ```ts
     const reposBySql = new WeakMap<Sql, Repos>();
     const accountsBySql = new WeakMap<Sql, AccountRepo>();

     function currentRepos(): Repos {
       const sql = getSql();
       let repos = reposBySql.get(sql);
       if (!repos) {
         repos = createPostgresRepos({ sql, salonId: DEMO_SALON_ID });
         reposBySql.set(sql, repos);
       }
       return repos;
     }
     // currentAccounts(): the same with createPostgresAccounts({ sql }).

     export const postgresRepos = (): Repos => ({
       intakes: {
         list: (scope) => currentRepos().intakes.list(scope),
         exists: (scope, id) => currentRepos().intakes.exists(scope, id),
         add: (scope, record, options) => currentRepos().intakes.add(scope, record, options),
         update: (scope, id, patch) => currentRepos().intakes.update(scope, id, patch),
         remove: (scope, id) => currentRepos().intakes.remove(scope, id),
       },
       salons: {
         get: (scope) => currentRepos().salons.get(scope),
         updatePolicy: (scope, patch) => currentRepos().salons.updatePolicy(scope, patch),
       },
       vaccineVerifications: {
         issue: (scope, verification) => currentRepos().vaccineVerifications.issue(scope, verification),
         find: (scope, id, now) => currentRepos().vaccineVerifications.find(scope, id, now),
       },
     });
     ```
     `postgresAccounts()` delegates `signIn`, `findSessionUser`, `touchSession`, `deleteSession`, `hit` the same way. Every method of `Repos` and `AccountRepo` in `src/server/repos/types.ts` must be delegated (the object literals are typed, so a missing one fails `tsc`). `pingDatabase` is unchanged. Update the header comment ("over the current client: per process on Node, per request on Workers").
   - `src/server/container.ts` does not change.
   - Tests (mock `./client` with a `getSql` whose return value the test swaps between two fake functions, and mock `./repos` / `./accounts` factories with `vi.fn`): two calls under the same client build the repos once; after the client changes, the next call builds a new one with the new client; `postgresRepos()` itself calls `getSql` zero times.
   - Done when: the new tests pass; with `TEST_DATABASE_URL`, `tests/db/**` pass unchanged; `npm run build && npm run smoke:db` passes.

6. **JSON demo store: memory only on Workers**
   - Files: `src/server/repos/json/store.ts`, `tests/unit/server/json-store.test.ts`.
   - Change: `const FS_AVAILABLE = !serverEnv.isCloudflare();` next to `IS_SERVERLESS`. `removeLegacyStore()`: return at once when `!FS_AVAILABLE`. `writeFile()`: when `!FS_AVAILABLE`, set `globalThis.__coatshieldWriteFailed = true` and return before any `fs` call. `load()`: when `!FS_AVAILABLE`, `data = globalThis.__coatshieldStore ?? emptyStore()` and no `readFileSync`. Add to the header comment: on Cloudflare Workers there is no durable filesystem; the store lives in the isolate's memory (the demo fallback only; production uses Postgres).
   - Test: with the navigator stub and `vi.resetModules()`, and `fs` spied so that `readFileSync`, `writeFileSync`, `mkdirSync`, `renameSync`, `rmSync` throw if called: add an intake, read it back in the same module instance, and assert no spy was called.
   - Done when: the new test passes and the existing store tests pass unchanged.

7. **Remove Vercel analytics**
   - Delete: `src/components/VercelInsights.tsx`, `src/lib/analytics.ts`, `tests/unit/analytics.test.ts`.
   - `src/app/(default)/layout.tsx`, `src/app/(salon)/layout.tsx`, `src/app/[lang]/layout.tsx`: remove the `VercelInsights` import, the `ANALYTICS_ENABLED` import (keep `SITE_URL` in the salon layout) and the `{ANALYTICS_ENABLED && <VercelInsights />}` line.
   - `src/lib/seo/site.ts`: delete `ANALYTICS_ENABLED` and its comment. Keep `resolveSiteUrl()` and `IS_INDEXABLE_DEPLOYMENT` as they are (a Vercel rollback build still needs them). Change the `SIGN_IN_LINK_ENABLED` comment from "in Vercel" to "in the deploy workflow's build environment".
   - `next.config.ts`: in the `headers()` comment, replace "(including the analytics scripts and beacons, and `document.referrer` on the next page)" with "(including `document.referrer` on the next page)".
   - `tests/e2e/analytics-off.spec.ts`: keep the file and all its tests. Change the header comment to "No analytics script is rendered on any host". Add two assertions beside the Vercel ones: no request to host `static.cloudflareinsights.com` or `cloudflareinsights.com`, and no `script[src*="cloudflareinsights.com"]`.
   - `tests/e2e/global-setup.ts`, `tests/e2e-auth/global-setup.ts`: keep `VERCEL_ENV: ""` (it still drives `IS_INDEXABLE_DEPLOYMENT`); change the comment to "The build is indexable (IS_INDEXABLE_DEPLOYMENT), even if the shell sets VERCEL_ENV".
   - `docs/plans/2026-12-02-vercel-analytics.md`: change `Status` to `superseded by docs/plans/2026-12-07-cloudflare-workers.md (analytics removed with the move off Vercel)`. Change nothing else in it.
   - Done when: `grep -rn "VercelInsights\|ANALYTICS_ENABLED\|@vercel/\|lib/analytics" src tests` prints nothing; `npm run check` passes; `npm run test:e2e` passes.

8. **OpenNext and Wrangler configuration**
   - New `wrangler.jsonc`, strict JSON (no comments, no trailing commas; a test parses it with `JSON.parse`):
     ```json
     {
       "$schema": "node_modules/wrangler/config-schema.json",
       "name": "groomshield",
       "main": ".open-next/worker.js",
       "compatibility_date": "2026-11-15",
       "compatibility_flags": ["nodejs_compat", "global_fetch_strictly_public"],
       "assets": { "directory": ".open-next/assets", "binding": "ASSETS" },
       "services": [{ "binding": "WORKER_SELF_REFERENCE", "service": "groomshield" }],
       "routes": [{ "pattern": "groomshield.aokanalab.com", "custom_domain": true }],
       "workers_dev": false,
       "preview_urls": false,
       "placement": { "region": "aws:us-west-2" },
       "observability": { "enabled": true },
       "vars": { "AI_PROVIDER": "demo" }
     }
     ```
     If the installed Wrangler rejects the compatibility date as later than its bundled runtime supports, use the latest date it accepts and record it in the Review log. No `account_id` in the file: Wrangler reads `CLOUDFLARE_ACCOUNT_ID` from the environment. No `images` binding (`images.unoptimized` is true). No R2, KV, D1 or Durable Object bindings.
   - New `open-next.config.ts`:
     ```ts
     import { defineCloudflareConfig } from "@opennextjs/cloudflare";
     import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

     // No route revalidates, so prerendered pages are read from Workers Static Assets (read-only).
     export default defineCloudflareConfig({
       incrementalCache: staticAssetsIncrementalCache,
       enableCacheInterception: true,
     });
     ```
     If the Worker smoke test (step 10) shows a prerendered page without `Referrer-Policy: strict-origin` or a wrong status with interception on, set `enableCacheInterception: false`, re-run, and record it in the Review log.
   - New `public/_headers` (static assets are served before the Worker runs, so `next.config.ts` `headers()` does not reach them):
     ```
     /_next/static/*
       Cache-Control: public,max-age=31536000,immutable

     /*
       Referrer-Policy: strict-origin
     ```
   - `package.json` scripts, added: `"cf:build": "opennextjs-cloudflare build"`, `"cf:preview": "opennextjs-cloudflare preview --ip 127.0.0.1 --port 8788"`, `"cf:deploy": "opennextjs-cloudflare deploy"`, `"smoke:site": "node scripts/smoke-site.mjs"`. `build` stays `next build`; `check` is unchanged (it must keep working on Windows).
   - `next.config.ts`: keep `serverExternalPackages: ["postgres"]`; extend its comment: "On Cloudflare Workers the OpenNext build uses the package's `workerd` export for packages listed here."
   - New `tests/unit/wrangler-config.test.ts`: parse `wrangler.jsonc` and assert `name === "groomshield"`; `routes` deep-equals `[{ pattern: "groomshield.aokanalab.com", custom_domain: true }]`; `workers_dev === false`; `preview_urls === false`; `services[0].service === name`; `compatibility_flags` contains `nodejs_compat`; `vars` has no key matching `/URL|KEY|PASSWORD|SECRET|TOKEN|EMAIL/`; the text does not contain `"aokanalab"` as a Worker name (`"name": "aokanalab"`) nor the patterns `"aokanalab.com"` or `"www.aokanalab.com"` as exact route values.
   - Done when: `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` pass.

9. **`scripts/smoke-site.mjs`: one read-mostly check script for the CI Worker and the live site**
   - Node only (`fetch`, no dependencies). Every request uses `redirect: "manual"` and a 15 s timeout. It prints one line per check (name, pass/fail, status), never a cookie value or a response body, and exits 1 if any check fails.
   - Arguments: `--base <url>` (required); `--expect-store <postgres|json>` (default `postgres`); `--expect-origin <origin>` (optional); `--write`; `--origin-check`; `--wait <seconds>` (default 60: retry the first health request until it answers 200).
   - Checks, always:
     1. `GET /api/v1/health`: 200, body `{ ok: true, store: <expect-store> }`, `cache-control` contains `no-store`, `x-robots-tag` is `noindex, nofollow`, `referrer-policy` is `strict-origin`.
     2. Ten more `GET /api/v1/health` in sequence, then ten at once: all 200 (a client shared between requests fails here on Workers).
     3. `GET /api/v1/intakes` without a cookie: 200 and exactly 3 intakes.
     4. 200 and `referrer-policy: strict-origin` for `/`, `/zh`, `/ja`, `/ko`, `/waiver-generator`, `/templates`, `/zh/templates`, `/login`, `/demo`, `/intake/kumo-atelier`, `/llms.txt`, `/robots.txt`, `/sitemap.xml`.
     5. `x-robots-tag: noindex, nofollow` on `/login`, `/demo`, `/intake/kumo-atelier`; no `x-robots-tag` on `/` and `/zh`.
     6. `/en` answers 308 with a `Location` whose path is `/`; `/en/templates` answers 308 to path `/templates`; `/dashboard` answers 307 with a `Location` whose path is `/login` and whose query `next` is `/dashboard`. Compare path and query only (under `wrangler dev` the host is the route's host).
     7. `GET /api/salon` (the legacy rewrite): 200 and a JSON body with a `salon` object.
     8. `GET /no-such-page-smoke-check`: 404 and `content-type` starts with `text/html`.
     9. The `og:image` URL in the HTML of `/` (take its path and query, request it on `--base`): 200, `content-type` `image/png`.
     10. The first `/_next/static/*.js` URL in the HTML of `/`: 200, `cache-control` contains `immutable`, `referrer-policy` is `strict-origin`.
   - With `--expect-origin`: `/robots.txt` contains `Sitemap: <origin>/sitemap.xml`; `/sitemap.xml` contains `<loc><origin></loc>` and `<loc><origin>/zh</loc>` and contains neither `localhost` nor `vercel.app`; the canonical link of `/` is `<origin>` and of `/zh` is `<origin>/zh` (find the `<link>` whose `rel` is `canonical`, in either attribute order).
   - With `--write` (CI only): read `salon.cancellationHours` from `GET /api/v1/salon` (call it `before`); `PUT /api/v1/salon` with `{"cancellationHours": <before === 36 ? 24 : 36>}` and `content-type: application/json`: 200 and a `set-cookie` for `cs_demo_sid` with `HttpOnly`; `GET /api/v1/salon` with that cookie returns the new value; `GET /api/v1/salon` without a cookie still returns `before`.
   - With `--origin-check` (live only; writes nothing): `POST /api/v1/auth/logout`, body `{}`, `content-type: application/json`, `Origin: <base origin>`: 200 `{ ok: true }`; the same with `Origin: https://example.invalid`: 403.
   - Done when: `npm run build`, then `next start -p 3100` with a local database as in `npm run smoke:db`, then `node scripts/smoke-site.mjs --base http://127.0.0.1:3100 --write` passes locally (Node runtime; `--expect-origin` left out).

10. **CI: build the Worker and run it on workerd**
    - File: `.github/workflows/ci.yml`: a third job `worker` (same triggers; no skip condition), with the same `postgres` service and `actions/*` versions as `check`, `timeout-minutes: 20`, and
      ```yaml
      env:
        AI_PROVIDER: demo
        NEXT_TELEMETRY_DISABLED: "1"
        TEST_DATABASE_URL: postgres://postgres:postgres@localhost:5432/coatshield_test
        NEXT_PUBLIC_SITE_URL: https://groomshield.aokanalab.com
        NEXT_PUBLIC_SIGN_IN_ENABLED: "1"
      ```
    - Steps after checkout, setup-node, `npm ci`: `npm run db:migrate` and `npm run db:seed` (both with `DATABASE_MIGRATION_URL: ${{ env.TEST_DATABASE_URL }}`); then
      1. `npx opennextjs-cloudflare build`
      2. "Server bundle has no browser-only models": fail if `.open-next/server-functions/default/handler.mjs.meta.json` mentions `@tensorflow` (if this adapter version writes no metafile, grep `handler.mjs` for `tfjs` instead and note it in the Review log).
      3. "Bundle size": `npx wrangler deploy --dry-run --outdir "$RUNNER_TEMP/worker-bundle" | tee -a "$GITHUB_STEP_SUMMARY"` (prints `Total Upload … / gzip …`; no credentials needed).
      4. "Run on workerd": write `.dev.vars` with the one line `DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5432/coatshield_test`; start `npm run cf:preview > "$RUNNER_TEMP/preview.log" 2>&1 &`; run `node scripts/smoke-site.mjs --base http://127.0.0.1:8788 --expect-store postgres --expect-origin https://groomshield.aokanalab.com --write --wait 180`.
      5. `if: failure()`: `cat "$RUNNER_TEMP/preview.log"`.
    - The job uses no secret and no Cloudflare credential.
    - Done when: the `worker` job is green on the pull request. This is the acceptance test for steps 2 to 8 on the Workers runtime; the implementer does not need to build the Worker on Windows.

11. **Deploy workflow**
    - New `scripts/write-worker-secrets.mjs`: argument 1 is the output path. Reads `DATABASE_URL`, `AUTH_TEST_LOGIN_EMAIL`, `AUTH_TEST_LOGIN_PASSWORD`, `GOOGLE_SITE_VERIFICATION`, `BING_SITE_VERIFICATION`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `GEMINI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY` from the environment; exits 1 if `DATABASE_URL` is empty; writes a JSON object of the non-empty ones with file mode `0o600`; prints only the names written.
    - New `.github/workflows/deploy-cloudflare.yml`:
      - _(Changed in review: a `ref` input replaces the rollback action; see Deviation 10.)_
      - `on: workflow_dispatch` with inputs `action` (choice `deploy` | `rollback`, default `deploy`) and `confirm` (string; must equal the action name).
      - `permissions: contents: read`; `concurrency: { group: deploy-cloudflare, cancel-in-progress: false }`.
      - One job: `if: inputs.confirm == inputs.action && github.ref == 'refs/heads/main'`, `runs-on: ubuntu-latest`, `environment: production`, `timeout-minutes: 20`, job env `CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}`, `CLOUDFLARE_ACCOUNT_ID: ${{ vars.CLOUDFLARE_ACCOUNT_ID }}`, `NEXT_TELEMETRY_DISABLED: "1"`.
      - Steps for `deploy`: checkout; setup-node (`.nvmrc`, npm cache); `npm ci`; `npx opennextjs-cloudflare build` with env `NEXT_PUBLIC_SITE_URL: https://groomshield.aokanalab.com`, `NEXT_PUBLIC_SIGN_IN_ENABLED: "1"`, `GOOGLE_SITE_VERIFICATION: ${{ vars.GOOGLE_SITE_VERIFICATION }}`, `BING_SITE_VERIFICATION: ${{ vars.BING_SITE_VERIFICATION }}`, `AI_PROVIDER: demo`; "Built for the right origin": `grep -rq "https://groomshield.aokanalab.com/sitemap.xml" .next/server/app/robots.txt.body` and fail if `grep -rl "localhost:3000" .next/server/app/sitemap.xml.body` finds the file (if these prerender file names differ in this Next version, use the files `next build` wrote for `/robots.txt` and `/sitemap.xml` and record the names); `node scripts/write-worker-secrets.mjs "$RUNNER_TEMP/worker-secrets.json"` with each name mapped from `secrets.<NAME>` (`GOOGLE_SITE_VERIFICATION` and `BING_SITE_VERIFICATION` from `vars`); `npx opennextjs-cloudflare deploy -- --secrets-file "$RUNNER_TEMP/worker-secrets.json"`; `if: always()`: `rm -f "$RUNNER_TEMP/worker-secrets.json"`; `node scripts/smoke-site.mjs --base https://groomshield.aokanalab.com --expect-store postgres --expect-origin https://groomshield.aokanalab.com --origin-check --wait 600` (the first deploy waits for the certificate).
      - Steps for `rollback`: checkout; setup-node; `npm ci`; `npx wrangler rollback --name groomshield --message "manual rollback" --yes`; then the same smoke command.
      - Header comment: the release order is migrate (DB migrate workflow), then deploy; secrets and variables live in the GitHub Environment `production` (names listed, no values); the token can change any Worker in the account, so `wrangler.jsonc` (guarded by `tests/unit/wrangler-config.test.ts`) is the only thing that says which one.
    - Done when: `actionlint` (or GitHub's workflow parser on the pull request) accepts both workflow files; `node scripts/write-worker-secrets.mjs <tmp>` with only `DATABASE_URL=x` set writes `{"DATABASE_URL":"x"}` and prints `DATABASE_URL`; with it unset, exits 1.

12. **The redirect-only Vercel deployment**
    - New `deploy/vercel-redirect/vercel.json`:
      ```json
      {
        "$schema": "https://openapi.vercel.sh/vercel.json",
        "framework": null,
        "buildCommand": null,
        "installCommand": null,
        "redirects": [
          {
            "source": "/:path*",
            "destination": "https://groomshield.aokanalab.com/:path*",
            "permanent": true
          }
        ]
      }
      ```
    - New `deploy/vercel-redirect/public/index.html`: a minimal page (never served while the redirect matches) with `<meta name="robots" content="noindex">`, `<link rel="canonical" href="https://groomshield.aokanalab.com/">`, `<meta http-equiv="refresh" content="0; url=https://groomshield.aokanalab.com/">` and one link "GroomShield has moved to groomshield.aokanalab.com".
    - Add `deploy/vercel-redirect/.vercel` to `.gitignore` (the existing `.vercel` line already matches at any depth; confirm with `git check-ignore deploy/vercel-redirect/.vercel/project.json`).
    - The root `vercel.json` is not changed.
    - Done when: both files exist; `npm run check` still passes (nothing in `src` or the build reads this directory).

13. **Documentation**
    - `README.md`: replace every `https://coatshield.vercel.app` with `https://groomshield.aokanalab.com` (lines 3, 15-21). Rewrite "Deploys" (lines 162-169): production is the Cloudflare Worker `groomshield`; deploy with Actions → **Deploy (Cloudflare)** → `deploy`, after `npm run check`, `npm run test:e2e` and a green CI on `main`; release order is DB migrate, then deploy; secrets and variables are in the GitHub Environment `production` (list the names); there are no preview deployments (`workers_dev` and preview URLs are off); the Worker runs on workerd with `nodejs_compat`, CI and local use Node 24; rolling back (see "Rollback" below, copied in short form); `coatshield.vercel.app` is a redirect-only Vercel deployment from `deploy/vercel-redirect/`. In "Database → Production" and "Accounts", replace "set only in Vercel" / "production: Vercel only" with "a secret of the GitHub Environment `production`, uploaded to the Worker by the deploy workflow". Add one paragraph "Database connections on Workers": per-request client, why, and that `prepare: false` stays because the target is Supabase's transaction pooler.
    - `.env.example`: line 20-21: "Falls back to http://localhost:3000. Production: set in `.github/workflows/deploy-cloudflare.yml`." and `# NEXT_PUBLIC_SITE_URL=https://groomshield.aokanalab.com`; lines 27-28, 38-39, 50: "Vercel" becomes "the GitHub Environment `production` (uploaded to the Worker as secrets)"; lines 59-60: "(normally ./data locally; memory only on Cloudflare Workers) … Must not be set in production."
    - `docs/06-product-architecture-integration-and-deployment.md` section 5: new production URL; hosting is Cloudflare Workers through OpenNext, deployed from GitHub Actions; keep the SHA-256 note and add that it is why deploys run in Actions; mark the Vercel `/tmp` paragraph as historical.
    - `docs/07-handoff-roadmap-and-next-steps.md`: the live URL (lines 3, 9) and the deployment gotcha (lines 62-70) point to the new workflow.
    - `docs/README.md` line 5: the production hostname is now `groomshield.aokanalab.com`.
    - `supabase/templates/README.md` line 21: Site URL "must be `https://groomshield.aokanalab.com`".
    - `tests/unit/seo/brand.test.ts` line 26: update the comment if it still names the old URL as the site URL (keep the test's behaviour).
    - `src/server/demo/limits.ts` line 4 and `tests/db/api-postgres.test.ts` line 3: leave the wording if it describes a Vercel limit as history; otherwise generalise to "a serverless host".
    - Done when: `grep -rn "coatshield.vercel.app" README.md .env.example supabase docs/06* docs/07* docs/README.md` shows only sentences that describe the redirect or history.

14. **Checks before the pull request**
    - `npm run check`; with `TEST_DATABASE_URL`: `npm run test` (database suites), `npm run build && npm run smoke:db`, `npm run test:e2e`, `npm run test:e2e:auth`.
    - Push, open the pull request, wait for `check`, `e2e` and `worker` to be green, then `scripts/review.ps1` as usual.
    - Done when: all three CI jobs are green and the review findings are logged below.

### Part B: rollout (after the pull request is merged)

15. **Prerequisites in the GitHub Environment `production`** (names only; no value in chat, the repository or a log)
    - Owner (the only step nobody else can do): create a custom Cloudflare API token limited to this account (Workers Scripts: Edit, Hyperdrive: Edit) and to the zone `aokanalab.com` (Workers Routes: Edit), and store it as the environment secret `CLOUDFLARE_API_TOKEN` (GitHub → Settings → Environments → production, or `gh secret set CLOUDFLARE_API_TOKEN --env production`, which prompts for the value).
    - Implementer: `gh variable set CLOUDFLARE_ACCOUNT_ID --env production --body <id from the task brief>`.
    - Implementer, runtime secrets (default; see Open question 4): in a new empty directory outside the repository (the session scratch directory), run `npx --yes vercel@latest link --yes --project coatshield` and `npx --yes vercel@latest env pull .env.production.local --environment=production --yes`. For each of `DATABASE_URL`, `AUTH_TEST_LOGIN_EMAIL`, `AUTH_TEST_LOGIN_PASSWORD`: pipe the value from that file straight into `gh secret set <NAME> --env production` with a short Node one-liner that reads the file and writes only the value to stdout (never `cat`, `echo` or print the file; never paste a value into a command line). Set `GOOGLE_SITE_VERIFICATION` the same way with `gh variable set`. Then delete the directory. If `vercel` is not signed in, or a value comes back empty (Vercel "Sensitive" variables cannot be read back), stop and ask the owner to enter that secret in the GitHub UI; `DATABASE_URL` is Supabase → Connect → Transaction pooler.
    - Done when: `gh secret list --env production` shows `CLOUDFLARE_API_TOKEN`, `DATABASE_URL`, `AUTH_TEST_LOGIN_EMAIL`, `AUTH_TEST_LOGIN_PASSWORD` (and the existing `DATABASE_MIGRATION_URL`); `gh variable list --env production` shows `CLOUDFLARE_ACCOUNT_ID` and `GOOGLE_SITE_VERIFICATION`.

16. **First deploy**
    - Before: with the Cloudflare tools, confirm the zone has no DNS record named `groomshield` and note the current routes / custom domains of the Worker `aokanalab` (apex and `www`).
    - Run Actions → Deploy (Cloudflare) → `ref` empty, `confirm: deploy`, on `main`.
    - Done when: the workflow is green (its last step is the live smoke test); the Worker list shows `groomshield` with the custom domain `groomshield.aokanalab.com`; the Worker `aokanalab` still has exactly the routes noted before; the deploy log's `Total Upload` and `gzip` sizes are copied into the Review log.

17. **Live checks on the new host** (Vercel still serves the old host; nothing redirects yet)
    - The workflow already ran `scripts/smoke-site.mjs` (health says `store: "postgres"`, pages 200, `/login`, redirects, the rewrite, `Referrer-Policy`, `X-Robots-Tag`, robots / sitemap / canonical on the new origin, the origin check). In addition, by hand:
      1. `curl -sI https://groomshield.aokanalab.com/` shows `cf-placement` naming a location near Oregon (for example `SEA` or `PDX`); if the header is absent, check the Worker's placement in the dashboard.
      2. In a browser: `/login` → sign in with the test account → lands on `/dashboard`; reload keeps the session; sign out returns to `/login`. The session cookie is `Secure`, `HttpOnly`, `SameSite=Lax`.
      3. `/demo`: change a card's status, reload, the change is still there (two requests, one sandbox). `/intake/kumo-atelier`: complete one intake in demo mode and see it on `/demo` in the same browser.
      4. `/zh`, `/ja`, `/ko` render with their fonts; an unknown URL shows the branded 404.
      5. `curl -s https://groomshield.aokanalab.com/llms.txt | head` names the new origin.
      6. CPU gate (see Open question 1): request each of `/`, `/zh`, `/templates`, `/demo`, `/login`, `/intake/kumo-atelier`, `/api/v1/health`, `/api/v1/intakes` fifty times (ten at a time). Every answer has the expected status and none is Cloudflare error 1102. Then check the Worker's metrics (dashboard → Worker → Metrics → Errors, or the Cloudflare tools): zero "Exceeded CPU Time Limits".
    - Done when: all six pass and the results are in the Review log. If the CPU gate fails, stop before step 18 and ask the owner about the Workers Paid plan (Open question 1); the old host keeps working meanwhile.

18. **Turn `coatshield.vercel.app` into a redirect**
    - Record the current production deployment of the app: `npx --yes vercel@latest ls coatshield --prod` (first row); copy its URL into the Review log as "last app deployment" (it is the rollback target).
    - In `deploy/vercel-redirect/`: `npx --yes vercel@latest link --yes --project coatshield`, then a preview first: `npx --yes vercel@latest deploy` and `curl -sI "<preview url>/zh?x=1"`. Expected: `308` and `location: https://groomshield.aokanalab.com/zh?x=1`. If the preview answers 401 (deployment protection), skip the preview check.
    - Production: `npx --yes vercel@latest deploy --prod` from the same directory.
    - Done when, within a minute: `curl -sI https://coatshield.vercel.app/` → `308`, `location: https://groomshield.aokanalab.com/`; `curl -sI "https://coatshield.vercel.app/zh/templates?utm=a%20b"` → `308` with the same path and query on the new host; `curl -sI https://coatshield.vercel.app/api/v1/health` → `308`; `curl -sIL https://coatshield.vercel.app/demo` ends in `200` on the new host. If the path or the query string is not preserved, roll back at once with `npx --yes vercel@latest promote <last app deployment URL> --yes` and report; do not leave a lossy redirect in place.

19. **Owner follow-ups** (not blocking; adapted from `docs/plans/2026-12-02-rename-groomshield.md:158-166`)
    1. Google Search Console: add the URL-prefix property `https://groomshield.aokanalab.com` (verified by the existing `GOOGLE_SITE_VERIFICATION` meta tag, or automatically if a Domain property for `aokanalab.com` exists; if Google issues a new token, update the GitHub variable and deploy again). Submit `/sitemap.xml`. In the old `coatshield.vercel.app` property: Settings → Change of address → the new property. Keep both properties. Request indexing for `/`, `/zh`, `/ja`, `/ko`.
    2. Bing Webmaster Tools (not set up yet): add the new site, put the token in the GitHub variable `BING_SITE_VERIFICATION`, deploy, verify, submit the sitemap.
    3. Any uptime monitor on `https://coatshield.vercel.app/api/v1/health`: point it at `https://groomshield.aokanalab.com/api/v1/health` (a monitor that does not follow redirects would stop reaching the database).
    4. Supabase → Authentication → URL Configuration → Site URL: `https://groomshield.aokanalab.com` (used by the email templates; email sign-in is off in production today, so this matters when it opens).
    5. After 14 quiet days: remove `DATABASE_URL`, `AUTH_TEST_LOGIN_EMAIL`, `AUTH_TEST_LOGIN_PASSWORD` from the Vercel project (they are only kept for the rollback below), and decide on the cleanup in Out of scope.
    6. Tell testers: saved language, drafts and sessions are per origin, so everyone signs in once more on the new host.

### Rollback

- **A bad Worker deploy** (the site worked before this deploy): Actions → Deploy (Cloudflare) → `ref: <the last good commit of main>`, `confirm: deploy` (a rebuild, a few minutes, with current secrets). In an emergency, Cloudflare dashboard → Worker `groomshield` → Deployments → Rollback takes effect in seconds but restores that version's secrets; re-run the workflow afterwards. Database migrations are forward-only and must work with the previous deploy, as today.
- **Stop the old host from redirecting** (the Worker has a problem that rollback does not fix, and step 18 is done): `npx --yes vercel@latest promote <last app deployment URL from the Review log> --yes` in `deploy/vercel-redirect/` (or Vercel dashboard → Deployments → that deployment → Promote). `coatshield.vercel.app` serves the app again at once, with its old canonical URLs. Browsers that already cached the 308 keep going to the new host until that cache entry is dropped.
- **Serve the new hostname from Vercel** (Cloudflare Workers cannot serve it at all): remove the custom domain from the Worker (dashboard → Worker → Settings → Domains & Routes), add `groomshield.aokanalab.com` to the Vercel project (`vercel domains add groomshield.aokanalab.com coatshield`), create the DNS record Vercel asks for in the zone as DNS-only, set `NEXT_PUBLIC_SITE_URL=https://groomshield.aokanalab.com` in Vercel Production, and `npx vercel --prod` from a clean `main` (the root `vercel.json` and the Vercel env vars are kept for this). About ten minutes. Never edit the apex or `www` records.

## Data, API & i18n changes

- No type, schema, DTO, API route, database or migration change. No new user-visible string, so no i18n entries.
- Storage: the Postgres client is per request on Workers (step 4); the JSON demo store is memory-only on Workers (step 6).
- Removed: `ANALYTICS_ENABLED`, `src/lib/analytics.ts`, `src/components/VercelInsights.tsx`, packages `@vercel/analytics`, `@vercel/speed-insights`.
- New files: `wrangler.jsonc`, `open-next.config.ts`, `public/_headers`, `scripts/smoke-site.mjs`, `scripts/write-worker-secrets.mjs`, `.github/workflows/deploy-cloudflare.yml`, `deploy/vercel-redirect/vercel.json`, `deploy/vercel-redirect/public/index.html`.
- Environment:
  - Build time, set in the deploy workflow: `NEXT_PUBLIC_SITE_URL=https://groomshield.aokanalab.com`, `NEXT_PUBLIC_SIGN_IN_ENABLED=1`, `GOOGLE_SITE_VERIFICATION`, `BING_SITE_VERIFICATION` (GitHub Environment variables).
  - Worker variables (`wrangler.jsonc`): `AI_PROVIDER=demo`.
  - Worker secrets (from GitHub Environment secrets, through `--secrets-file`): `DATABASE_URL`, `AUTH_TEST_LOGIN_EMAIL`, `AUTH_TEST_LOGIN_PASSWORD`; optional when set: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, AI provider keys; and the verification tokens (needed by dynamically rendered pages).
  - GitHub Environment `production`: secret `CLOUDFLARE_API_TOKEN`, variable `CLOUDFLARE_ACCOUNT_ID`.
  - Unchanged: `DATABASE_MIGRATION_URL` and the DB migrate workflow; `VERCEL_ENV` / `VERCEL_PROJECT_PRODUCTION_URL` are still read by `src/lib/seo/site.ts` for a Vercel rollback build.
- Cloudflare resources created: one Worker `groomshield`, one Custom Domain and its DNS record and certificate for `groomshield.aokanalab.com`. Nothing else.

## Security & privacy

- Tenant isolation is unchanged: the same repos, scopes and SQL. The new risk is a database client shared across requests; on Workers it is per request (step 4), tested in unit tests and by twenty-one requests on workerd in CI.
- Rate limits: on Cloudflare the client address must be `CF-Connecting-IP`; using the first `X-Forwarded-For` entry would let a caller pick their own rate-limit key and bypass the per-IP sign-in limit. Off Cloudflare, `cf-connecting-ip` is ignored so it cannot be spoofed there (step 3).
- CSRF: `assertSameOrigin` compares `Origin` with the request's host; the live smoke test proves a same-origin POST passes and a foreign origin gets 403 on the new host.
- Cookies are host-only and `Secure` on Workers; they are not set for `aokanalab.com`, so the other Worker on the apex never receives them. Do not add a `Domain` attribute.
- Secrets: values exist only in the GitHub Environment `production` (deployments from `main` only) and as Worker secrets. The deploy workflow writes them to a `0600` file under `$RUNNER_TEMP`, deletes it in an `always()` step, and prints names only. The Worker build runs on a clean CI checkout, so no local `.env*` file can be baked into the bundle. `wrangler.jsonc` `vars` holds no secret (unit test). `scripts/check-client-bundle.mjs` still guards the browser bundle.
- The Cloudflare API token can edit every Worker in the account, including `aokanalab`. Guards: the workflow only runs on `main` in the `production` environment; `wrangler.jsonc` names the Worker and the single route, and `tests/unit/wrangler-config.test.ts` fails if either changes to the apex, `www` or the other Worker's name; step 16 compares the other Worker's routes before and after.
- Third parties: Cloudflare now terminates TLS for every request and holds the database connection string as a Worker secret (inherent in the owner's hosting decision). Vercel stops receiving page traffic and analytics events; it still sees the path and query of old links it redirects. No analytics provider receives anything after this change.
- Logs: `observability.enabled` stores the Worker's `console` output and invocation metadata at Cloudflare. `src/server/log.ts` logs a closed set of fields (route, method, status, code, provider, duration, error class) and never a body, header, person or free text. Cloudflare's invocation logs include the request URL, as Vercel's did; intake ids in query strings (`/demo?selected=…`) are therefore visible to the account owner there.
- PII in transit to the database: TLS (`ssl: "require"` at least, as today) over `cloudflare:sockets` STARTTLS.
- Indexing: `workers_dev` and preview URLs are off, so there is no second public copy of the site; private routes keep `X-Robots-Tag: noindex, nofollow` (smoke test).

## Verification

- `npm run check` passes; new tests: `tests/unit/server/env.test.ts` (extended), `tests/unit/server/auth-session.test.ts`, `tests/unit/server/postgres-client.test.ts`, `tests/unit/server/postgres-index.test.ts`, `tests/unit/server/json-store.test.ts` (extended), `tests/unit/wrangler-config.test.ts`.
- With `TEST_DATABASE_URL`: `npm run test`, `npm run build && npm run smoke:db`, `npm run test:e2e`, `npm run test:e2e:auth` pass.
- CI: `check`, `e2e` and the new `worker` job are green on the pull request. `worker` proves the OpenNext build works with Next 16.4.6 (three root layouts, global-not-found, `proxy.ts`, metadata routes, the OG image), that postgres.js runs on workerd against a real Postgres across many requests, and that redirects, the rewrite and the headers survive.
- No UI change: `npm run ui:snapshots` is not required.
- Manual / live checks: step 16 (deploy green, other Worker untouched), step 17 items 1 to 6, step 18 (`curl -sI` on `coatshield.vercel.app` shows `308` to the same path and query).
- After step 18: `curl -s https://groomshield.aokanalab.com/api/v1/health` → `{"ok":true,"store":"postgres"}`; `curl -s https://groomshield.aokanalab.com/robots.txt` and `/sitemap.xml` list only the new origin; view source of `/` shows `<link rel="canonical" href="https://groomshield.aokanalab.com"`.

## Out of scope

- Cloudflare Web Analytics or any other analytics (needs a privacy design equal to the removed filter; separate plan).
- Hyperdrive. Revisit if the Worker's request duration for `/api/v1/health` is regularly above about 150 ms at the placement location, or if Supabase reports pooler connection churn; it needs its own plan (origin connection type, `prepare`, caching off, binding in tests).
- Deploying automatically on every push to `main`, and preview deployments per pull request.
- Removing the root `vercel.json`, the `VERCEL_*` reads in `src/lib/seo/site.ts`, `serverEnv.isVercel()` / `isServerless()`, and deleting the Vercel project's secrets: after the 14-day rollback window, in a small follow-up.
- Renaming the GitHub repository, the npm package name (`coatshield`), cookie names (`cs_*`) or database names.
- R2 / ISR / on-demand revalidation, Cloudflare Images, a WAF or rate-limiting rules, Cloudflare Access.
- Any change to the Worker `aokanalab`, the apex or `www` records, or other zone settings.
- Buying `groomshield.com`.

## Open questions

Only question 1 can block, and only if its gate fails.

1. **Workers plan (money, owner).** The API token used for planning cannot read the plan. Workers Free allows 10 ms CPU per request; a server-rendered Next page can exceed that, and Cloudflare then answers error 1102. Workers Paid is US$5 a month (30 s CPU by default, no daily request cap). Default: deploy on the current plan and run the CPU gate in step 17. If it passes, continue. If it fails, stop before step 18 and ask the owner to subscribe to Workers Paid; nothing is down meanwhile. Recommendation: subscribe before the first real salon in any case, because 1102 errors under load are not acceptable for an intake form.
2. **Analytics.** Default: none after this change (see Approach). Cloudflare is not a new recipient of client data, but its Web Analytics beacon cannot apply the current privacy rules, so adding it is a separate, owner-approved plan. The sign-up funnel number from `/login` page views is lost until then.
3. **Who triggers deploys.** Default: manual `workflow_dispatch` on `main`, as today's manual `vercel --prod`. Automatic deploys on merge are a later, one-line trigger change.
4. **Who moves the runtime secrets.** Default: the implementer copies them from Vercel to the GitHub Environment `production` with `vercel env pull` piped into `gh secret set`, in a scratch directory outside the repository, without displaying them (step 15). If a value cannot be read back, the owner enters it in the GitHub UI. If the owner prefers to enter all of them personally, do only that.
5. **How long Vercel stays ready for rollback.** Default: 14 days with its env vars intact, then the owner removes the secrets there and the cleanup in Out of scope is planned.
6. **`workers.dev` and preview URLs.** Default: both off, so the site exists on one hostname only. The cost: no preview deployments on Cloudflare until a plan adds them with noindex.
7. **Compatibility date and cache interception.** Defaults `2026-11-15` and `true`; each has a stated fallback in step 8 that the implementer applies and records without asking.

## Deviations

1. **Local preview address (step 8).** `cf:preview` is plain `opennextjs-cloudflare preview`; the address is `"dev": { "ip": "127.0.0.1", "port": 8788 }` in `wrangler.jsonc` instead of `--ip/--port` flags, so it does not depend on how the adapter forwards unknown flags to `wrangler dev`. Same address as planned.
2. **TensorFlow guard (step 10).** The planned check ("the server bundle has no `@tensorflow`") fails on a correct build: Next compiles the intake page's client component for server rendering, so the targets of its browser-only `import("@tensorflow/…")` sit in `.next/server/chunks/ssr/*` (about 2 MB, never executed on the server; the same on Vercel before this change). Stubbing them out needs a non-`browser` Turbopack alias, which the docs say is unsupported. The CI step now fails only if TensorFlow reaches server-only code: `.next/server/chunks/*.js` (not `ssr/`) or `.next/server/app/api`. Both are clean today.
3. **Bundle-size step (step 10).** It sets `OPEN_NEXT_DEPLOY=true`: without it, Wrangler hands `wrangler deploy` (also `--dry-run`) over to `opennextjs-cloudflare deploy`, which populates a remote cache. `set -o pipefail` keeps a failing dry run from passing through `tee`.
4. **Worker size.** Local build (Windows, this commit): `Total Upload: 13913.93 KiB / gzip: 3275.24 KiB`. Cloudflare dropped the compressed limits on 2026-09-04; the only limit is 64 MiB uncompressed on both plans, so this fits.
5. **Local workerd run (beyond the plan).** OpenNext built and ran on Windows despite its warning. `npm run cf:preview` (no `DATABASE_URL`, so the memory-only demo store) passed all 35 checks of `scripts/smoke-site.mjs --expect-store json --expect-origin https://groomshield.aokanalab.com --write --origin-check`. The same script also passed on `next start` (Node). Postgres on workerd is still verified only by the CI `worker` job.
6. **`deploy/vercel-redirect/README.md`** added: how and when to promote the redirect, and the rollback command.
7. **`opennextjs-cloudflare deploy --secrets-file …`** without `--`: the adapter's CLI forwards unknown options to Wrangler (`unknown-options-as-args`).
8. **Database through Hyperdrive (review round 1, #1).** The plan had the Worker connect straight to Supabase's transaction pooler. That cannot work: Workers' TLS sockets trust only public CAs, and the Supabase poolers present a chain rooted at Supabase's private root CA (checked with `openssl s_client`; postgres.js names the same limitation for Workers). The Worker now connects through a Hyperdrive binding `HYPERDRIVE` (free on all plans; caching disabled; origin connection limit 5). Its origin is Supabase's session pooler from the existing `DATABASE_MIGRATION_URL` secret; `scripts/ensure-hyperdrive.mjs` creates or updates the config `groomshield-db` in the deploy workflow and writes its id into the checkout's `wrangler.jsonc` (the committed id is a placeholder). `DATABASE_URL` stays the switch that turns Postgres on (container.ts) and the fallback without a binding. CI's `worker` job runs the same code path against its own Postgres via `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE`. The deploy token needs Hyperdrive Edit as well.
9. **Custom Worker entry and body guard (review round 1, #5).** OpenNext reads the whole request body before the app's own size limits run. `wrangler.jsonc` `main` is now `cloudflare/worker.mjs`, which answers 411 / 400 / 413 for a missing, malformed or over-1.3 MB `Content-Length` before handing the request to OpenNext's worker. `scripts/smoke-site.mjs` checks the 413.
10. **Deploy workflow shape (review round 1, #2, #3, #6).** No `rollback` action: a `ref` input deploys an earlier commit of `main` with today's secrets (Cloudflare's own rollback restores old secrets). After the deploy, `scripts/prune-worker-secrets.mjs` deletes managed Worker secrets that are empty in the environment. `CLOUDFLARE_API_TOKEN` is set only on the steps that call Cloudflare. The token is a custom one (Workers Scripts Edit, Hyperdrive Edit, Workers Routes Edit on `aokanalab.com`) instead of the "Edit Cloudflare Workers" template.
11. **Review round 2 changes.** Through Hyperdrive the postgres.js client uses `prepare: true` (Cloudflare's guide: `prepare: false` can hang queries under Hyperdrive's transaction pooling); direct connections keep `false`. The Hyperdrive config is named per origin (`groomshield-db-<hash of host, port, database, user>`) and is touched only after the build passes; `sslmode=verify-*` or `disable` in the origin URL is refused. Secrets are pruned before the upload, not after. The release scripts always run from main (a `git worktree`), also when an older `ref` is deployed. The deploy step sets a dummy `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE` because `opennextjs-cloudflare deploy` starts Wrangler's local platform proxy before uploading. The body guard checks `OPTIONS` bodies too.
12. **Local run after the round 1 fixes.** Windows, JSON store, Hyperdrive binding pointed at an unused local address: `scripts/smoke-site.mjs --expect-store json --expect-origin https://groomshield.aokanalab.com --write` passed all 34 checks, including the new 413 check. Postgres through Hyperdrive is verified only by the CI `worker` job (no local Postgres in this session).
13. **Rollout (2026-12-07): Vercel retired instead of redirected.** The owner decided not to use Vercel at all. Vercel's "Sensitive" variables could not be read back, so instead of copying them: the test-login password was regenerated straight into the GitHub Environment (the owner keeps a copy outside the repository), and the Worker's `DATABASE_URL` defaults to `DATABASE_MIGRATION_URL` (on Workers it only switches Postgres on; the connection goes through Hyperdrive). Step 18 (redirect) was dropped: at the owner's request the Vercel project `coatshield` was deleted with all deployments and variables, and `vercel.json` and `deploy/vercel-redirect/` were removed. `coatshield.vercel.app` has no redirect. The Vercel parts of Rollback no longer apply. Left for a follow-up: the now-unused `VERCEL_*` reads in `src/lib/seo/site.ts` and `serverEnv.isVercel()` / `isServerless()`.

## Review log

### Round 1 (codex: REQUEST_CHANGES, agy: REQUEST_CHANGES)
| # | Source | Sev | Finding | Decision | Reason / evidence |
| - | ------ | --- | ------- | -------- | ----------------- |
| 1 | agy | P0 | Workers cannot open TLS to Supabase's pooler (private root CA); production would fail every DB request | Fix | Confirmed: the pooler's chain ends at "Supabase Root 2021 CA", and Workers' sockets trust public CAs only. Hyperdrive binding (Deviation 8); `TLS_HANDSHAKE_FAILED` added to the connection error codes so a TLS failure answers 503, not 500. |
| 2 | agy | P1 | `--secrets-file` is additive: a secret removed from GitHub stays on the Worker | Fix | Confirmed in Wrangler's docs. `scripts/prune-worker-secrets.mjs` after the deploy (Deviation 10). |
| 3 | codex | P1 | The `rollback` action (`wrangler rollback`) restores that version's secrets, e.g. a rotated password | Fix | Confirmed. Replaced by a `ref` input that redeploys an earlier main commit with current secrets; README and workflow note the dashboard caveat. |
| 4 | codex | P1 | Old Vercel deployments keep serving with old variables at their own URLs | Fix (docs) | Real, owner-side. README Deploys §4 and the test-login paragraph: keep Deployment Protection on until those deployments are deleted or the secrets rotated, and check the previous production deployment's URL. |
| 5 | codex | P1 | OpenNext buffers the whole request body before the app's limits | Fix | Confirmed in the adapter (`arrayBuffer()` on the incoming request). Custom entry with a Content-Length guard (Deviation 9), unit tests and a smoke check. |
| 6 | codex | P2 | `CLOUDFLARE_API_TOKEN` in job env is visible to `npm ci` and the build | Fix | Moved to the three steps that call Cloudflare. |
| 7 | codex | P2 | Live redirect checks compare only the path, so a redirect to another host would pass | Fix | With `--origin-check` (live), the Location origin must equal the site's. |
| 8 | agy | P3 | Where `AI_PROVIDER` lives on Cloudflare is undocumented | Fix (docs) | docs/07: plain var in `wrangler.jsonc`, key as a GitHub Environment secret. |

### Round 2 (codex: REQUEST_CHANGES, agy: REQUEST_CHANGES)
| # | Source | Sev | Finding | Decision | Reason / evidence |
| - | ------ | --- | ------- | -------- | ----------------- |
| 1 | codex, agy | P0/P1 | `opennextjs-cloudflare deploy` calls `getPlatformProxy()` before uploading, which throws without a local Hyperdrive connection string | Fix | Confirmed in `@opennextjs/cloudflare/dist/cli/commands/deploy.js` (`getEnvFromPlatformProxy` before `populateCache`). The deploy step sets a dummy loopback string. Not testable in CI without Cloudflare credentials; the first deploy will show it. |
| 2 | codex, agy | P1 | `prepare: false` through Hyperdrive can hang queries | Fix | Confirmed in Cloudflare's postgres.js guide. `prepare: true` when connecting through the binding; unit test updated. CI's local binding connects straight to Postgres, so only the live checks exercise real Hyperdrive. |
| 3 | codex, agy | P1/P2 | `OPTIONS` bodies bypass the guard, but OpenNext buffers them | Fix | Confirmed in `@opennextjs/aws/dist/overrides/converters/edge.js` (only GET/HEAD skip the body). `OPTIONS` removed from the exempt methods; tests for body-less and oversized `OPTIONS`. |
| 4 | codex | P1 | `sslmode=verify-full` in the origin URL is silently dropped | Fix | Refused with a clear error (verification needs an uploaded CA certificate, not set up); `disable` refused too. |
| 5 | codex | P1 | A failed cleanup after the upload leaves a revoked test login active | Fix | Pruning now runs before the upload: the running Worker loses the removed secrets first, and a later failure cannot bring them back. |
| 6 | codex | P2 | Updating the Hyperdrive origin in place before the build changes the running version's database | Fix | Config per origin (name hashed from host, port, database, user), created/updated only after the build passes; only a password change updates in place. |
| 7 | codex | P2 | Config lookup reads only the first page | Fix | `cloudflareList` follows `result_info.total_pages`; unit test. |
| 8 | agy | P3 | CI's `.dev.vars` `DATABASE_URL` points at the same Postgres, hiding a broken binding | Fix | `DATABASE_URL` in CI now points at an unused port; a fallback off the binding fails the checks. |
| 9 | agy | P3 | docs/07 still names the removed `action` input | Fix | Updated. |

Third round not run (dev loop: at most two). The fixes are small and covered by unit tests; the remaining risk is the real Hyperdrive path, which the first deploy's live checks exercise.

### Rollout (2026-12-07)
- First deploy: Actions run 47891746968, green. `Total Upload: 13914.92 KiB / gzip: 3273.59 KiB`. Hyperdrive config `groomshield-db-41454c9947c1` created. Live smoke (36 checks) passed; health `store: "postgres"`; `Cf-Placement: remote-SEA`.
- Worker `aokanalab` still has exactly `aokanalab.com` and `www.aokanalab.com`; `groomshield.aokanalab.com` is the only new custom domain.
- CPU gate: 400 requests (8 paths × 50, ten at a time): all 200, no 1102. Worker analytics: 0 errors, CPU p50 3–9 ms, p90 up to about 160 ms, p99 up to about 260 ms (first minutes, cold starts included). No `exceededResources` so far; the token cannot read the account's Workers plan, so the Free 10 ms limit stays a watch item.
- Not checked by the implementer: signing in with the test account in a browser (owner).
