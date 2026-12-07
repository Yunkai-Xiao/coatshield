# Remove the leftover Vercel-only code paths

- Status: implemented
- Date: 2026-12-07
- Task: Vercel is retired (project deleted, production on Cloudflare Workers). Remove the code, lint allowlist entries, tests and current-state docs that still exist only for Vercel.

## Goal

Nothing changes for a salon owner, pet parent or groomer: same pages, same HTML, same cookies, same `robots.txt` on https://groomshield.aokanalab.com.

For the people who maintain the code: no branch, env var or test depends on `VERCEL`, `VERCEL_ENV`, `VERCEL_PROJECT_PRODUCTION_URL` or `AWS_LAMBDA_FUNCTION_NAME`; `serverEnv` has one runtime probe (`isCloudflare()`); and setting any of those variables by accident can no longer change what the site does (today `VERCEL_ENV=preview` in a build shell would ship a `noindex` site with `Disallow: /`).

## Context

Production runs on Cloudflare Workers through OpenNext (`docs/plans/2026-12-07-cloudflare-workers.md`, `.github/workflows/deploy-cloudflare.yml`). `vercel.json` and `deploy/vercel-redirect/` are already gone (commit 73536f9). There is one hostname and no preview deployment (`wrangler.jsonc`: `workers_dev: false`, `preview_urls: false`, checked by `tests/unit/wrangler-config.test.ts:26`).

What is left (all line numbers are on branch `chore/remove-vercel-code` at 73536f9):

| File | What is there |
| :--- | :--- |
| `src/lib/seo/site.ts:6-11` | `resolveSiteUrl()` falls back to `VERCEL_PROJECT_PRODUCTION_URL` before `http://localhost:3000` |
| `src/lib/seo/site.ts:16-21` | `IS_INDEXABLE_DEPLOYMENT`, false when `VERCEL_ENV` is set and not `production` |
| `src/app/robots.ts:2,5-8` | returns `Disallow: /` when `!IS_INDEXABLE_DEPLOYMENT` |
| `src/lib/seo/metadata.ts:3,25-27` | `robots` metadata chosen by `IS_INDEXABLE_DEPLOYMENT` |
| `src/server/config/env.ts:39-44` | `isVercel()`, `isServerless()` |
| `src/server/auth/session.ts:29-32` | cookie `secure = isVercel() \|\| isCloudflare() \|\| x-forwarded-proto === "https"` |
| `src/server/demo-session.ts:26-29` | the same expression for `cs_demo_sid` |
| `src/server/repos/json/store.ts:52,54` | `IS_SERVERLESS` picks `/tmp` as the data directory; header comment lines 9-10 |
| `src/server/demo/limits.ts:4-5` | comment names Vercel's response limit |
| `eslint.config.mjs:201-202,369` | `PUBLIC_SEO_ENV` allows the two `VERCEL_*` names; comment says "Vercel environment" |
| `tests/setup.ts:17-18` | deletes `VERCEL`, `AWS_LAMBDA_FUNCTION_NAME` |
| `tests/unit/server/env.test.ts:25-34` | test of `isServerless()` / `isVercel()` |
| `tests/unit/server/auth-session.test.ts:57-62` | stubs `VERCEL` |
| `tests/unit/lint-boundaries.test.ts:145-148` | must-pass probe reads `process.env.VERCEL_ENV` and `VERCEL_PROJECT_PRODUCTION_URL` |
| `tests/e2e/global-setup.ts:36-37,62,66` | `VERCEL_ENV: ""` in the server env and the build env; a comment that still mentions analytics |
| `tests/e2e-auth/global-setup.ts:71-72` | `VERCEL_ENV: ""` |
| `README.md:50,55` | "one serverless instance's `/tmp`"; "falls back to Vercel's production URL"; "Preview deployments are `noindex`" |

Facts that constrain the change:

- `NEXT_PUBLIC_SITE_URL` is set in both places that build for real: `.github/workflows/deploy-cloudflare.yml:82` and `.github/workflows/ci.yml:147`. The Vercel fallback is never reached.
- The JSON store already survives a filesystem it cannot write: `writeFile()` catches the error and sets `__coatshieldWriteFailed`, after which `load()` serves the in-memory copy (`store.ts:97-131`; tested at `tests/unit/server/json-store.test.ts:184`). On Workers `FS_AVAILABLE` is false and `fs` is never called (`store.ts:53,89,98,119`). On Workers `IS_SERVERLESS` is already false, so `DATA_DIR` there is already `path.join(process.cwd(), "data")` and is never used.
- The demo cookie's `x-forwarded-proto` path is already tested (`tests/api/intakes.test.ts:95`); the session cookie's is not.
- Private pages (`/dashboard`, `/demo`, `/login`, `/auth/`, `/intake/`, `/api/`) get `noindex` from their own metadata and the `X-Robots-Tag` header, not from `IS_INDEXABLE_DEPLOYMENT` (`tests/e2e/api.spec.ts:119`, `scripts/smoke-site.mjs:149-154`). This plan does not touch that.

Next.js 16 guides consulted: `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/01-metadata/robots.md` (shape of `MetadataRoute.Robots`), `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/generate-metadata.md` (the `robots` metadata field). No routing, caching or config behaviour changes.

## Approach

Delete, do not replace. Three decisions:

**1. `IS_INDEXABLE_DEPLOYMENT` is removed; every build is indexable.** Its only input was `VERCEL_ENV`, which nothing sets any more, so it is constant `true`. There is no preview deployment to protect: one Worker, one hostname, `workers_dev` and preview URLs off and pinned by a test. `robots.ts` always returns the allow rule; `baseMetadata()` always returns `robots: { index: true, follow: true }` (kept explicit so the rendered `<meta name="robots" content="index, follow">` stays byte-identical).
Rejected: keeping the constant behind a new switch such as `NEXT_PUBLIC_NOINDEX=1`. Nobody would set it today, so it would be untested configuration, and a switch that can deindex production by one stray variable is a risk with no present benefit. If a staging host is ever added, its plan adds the switch together with the host.

**2. On Node the JSON store always uses `./data` (or `COATSHIELD_DATA_DIR`); there is no `/tmp` branch.** Node is now only local `next dev` / `next start`, Vitest and Playwright, which all have a writable working directory or set the override. A Node host with a read-only working directory is not a supported target; if one is ever used, the existing write-failure fallback keeps the store in memory, which is the same behaviour as Workers. Workers stay memory-only through `serverEnv.isCloudflare()`, unchanged.
Rejected: keeping `isServerless()` with only the `AWS_LAMBDA_FUNCTION_NAME` half. No Lambda deployment exists or is planned; it would be a second dead probe.

**3. Cookie `secure` becomes `isCloudflare() || x-forwarded-proto === "https"`.** On the Worker `isCloudflare()` is true for every request, so cookies stay `Secure` with or without the header (already tested). Behind any other HTTPS proxy the header sets it (tested for the demo cookie; this plan adds the session-cookie test). On plain-http localhost it stays false so local sign-in keeps working. Removing `isVercel()` changes the result only on a host that sets `VERCEL`, which no longer exists.

One commit, no behaviour change in production, no new dependency.

## Design

No UI change. No copy change. Rendered HTML, `robots.txt`, `sitemap.xml` and response headers are identical before and after on a build where `VERCEL_ENV` is unset (which is every build today). `npm run ui:snapshots` is not required.

## Steps

1. **SEO constants: drop the Vercel fallback and `IS_INDEXABLE_DEPLOYMENT`**
   - Files: `src/lib/seo/site.ts`, `src/app/robots.ts`, `src/lib/seo/metadata.ts`
   - Change:
     - `site.ts`: `resolveSiteUrl()` becomes `const url = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"; return url.replace(/\/+$/, "");`. Delete the `IS_INDEXABLE_DEPLOYMENT` export and its doc comment (lines 16-21). Nothing else in the file changes.
     - `robots.ts`: import only `absoluteUrl`; delete the `if (!IS_INDEXABLE_DEPLOYMENT)` block and its comment (lines 5-8). The remaining comment and return value stay as they are.
     - `metadata.ts`: remove `IS_INDEXABLE_DEPLOYMENT` from the import; `robots: { index: true, follow: true },` (one line, no conditional).
   - Done when: `git grep -n IS_INDEXABLE_DEPLOYMENT -- src` prints nothing and `npm run typecheck` passes.

2. **`serverEnv`: remove `isVercel()` and `isServerless()`**
   - Files: `src/server/config/env.ts`, `src/server/auth/session.ts`, `src/server/demo-session.ts`
   - Change:
     - `env.ts`: delete both methods (lines 39-44). In the header comment (line 4) replace "so tests and serverless instances see the current environment" with "so tests and every instance see the current environment". `isCloudflare()` is untouched.
     - `session.ts` `baseOptions()` and `demo-session.ts` `ensureDemoSession()`: the expression becomes
       `const secure = serverEnv.isCloudflare() || (await headers()).get("x-forwarded-proto") === "https";`
       Keep the order (the runtime probe first, so the Worker does not depend on the header).
   - Done when: `git grep -n -E "isVercel|isServerless" -- src` prints nothing and `npm run typecheck` passes.

3. **JSON store: one data directory on Node**
   - Files: `src/server/repos/json/store.ts`, `src/server/demo/limits.ts`
   - Change:
     - `store.ts`: delete `const IS_SERVERLESS = serverEnv.isServerless();`. `DATA_DIR` becomes `serverEnv.dataDirOverride() || path.join(process.cwd(), "data")`. Keep `FS_AVAILABLE` and every use of it.
     - `store.ts` header comment, lines 9-12, becomes:
       ```
       // Not guaranteed (acceptable for a demo; with DATABASE_URL set, Postgres replaces this store):
       // on Node the file is ./data/coatshield-store-v3.json (COATSHIELD_DATA_DIR in tests); if it cannot
       // be written, the copy in memory is used until a write succeeds.
       // On Cloudflare Workers there is no durable filesystem: the store lives in the isolate's memory
       // only (the demo fallback without DATABASE_URL; production uses Postgres) and never calls fs.
       ```
     - `limits.ts` lines 3-5: keep the value `3`; the comment becomes:
       ```
       // GET /api/v1/intakes returns every card with its photo and signature. Each intake can be up to
       // ~1.2 MB (BODY_LIMITS.intakeCreate), so 3 own cards plus the seed cards keep that response to
       // a few megabytes.
       ```
   - Done when: `git grep -n -E "IS_SERVERLESS|/tmp" -- src/server` prints nothing; `npx vitest run tests/unit/server/json-store.test.ts` passes unchanged.

4. **Lint allowlist**
   - Files: `eslint.config.mjs`, `tests/unit/lint-boundaries.test.ts`
   - Change:
     - `eslint.config.mjs`: remove `"VERCEL_PROJECT_PRODUCTION_URL"` and `"VERCEL_ENV"` from `PUBLIC_SEO_ENV` (lines 201-202). In the block-4 comment (line 369) replace "(site URL, Vercel environment, search-console verification tokens rendered as public meta tags)" with "(site URL, the Sign-in link switch, search-console verification tokens rendered as public meta tags)".
     - `lint-boundaries.test.ts`, `mustPass` entry for `src/lib/seo/metadata.ts` (lines 145-148): the probe becomes
       `"export const x = [\n  process.env.NEXT_PUBLIC_SIGN_IN_ENABLED,\n  process.env.GOOGLE_SITE_VERIFICATION,\n  process.env.BING_SITE_VERIFICATION,\n];\n"`.
     - `lint-boundaries.test.ts`, `mustFail`, in the group under the comment "The SEO env exception is an allowlist of public names." (after line 54) add:
       `["src/lib/seo/site.ts", "export const x = process.env.VERCEL_ENV;\n"],`
       `["src/lib/seo/metadata.ts", "export const x = process.env.VERCEL_PROJECT_PRODUCTION_URL;\n"],`
   - Done when: `npx vitest run tests/unit/lint-boundaries.test.ts` passes, including the two new must-fail cases; `npm run lint` passes.

5. **Unit tests for the removed branches**
   - Files: `tests/setup.ts`, `tests/unit/server/env.test.ts`, `tests/unit/server/auth-session.test.ts`, new `tests/unit/seo/site.test.ts`
   - Change:
     - `tests/setup.ts`: remove `"VERCEL"` and `"AWS_LAMBDA_FUNCTION_NAME"` from the deleted-variables list.
     - `env.test.ts`: delete the test "isServerless follows VERCEL and AWS_LAMBDA_FUNCTION_NAME" (lines 25-34).
     - `auth-session.test.ts`: rename the `describe` at line 40 to `"cookie Secure flag"`. Keep the two Cloudflare tests, renamed `"session cookie: Secure on Cloudflare without x-forwarded-proto"` and `"demo cookie: Secure on Cloudflare without x-forwarded-proto"`. Replace the test at lines 57-62 with three tests, none of which stubs an env var:
       1. `"off Cloudflare, plain http: the demo cookie is not Secure"`: `ensureDemoSession()` in `runAsVisitor`, expect `secure: false`.
       2. `"off Cloudflare, plain http: the session cookie is not Secure"`: `authCookies().set("t", …)`, expect the `SESSION_COOKIE` call to have `secure: false`.
       3. `"off Cloudflare behind an HTTPS proxy: the session cookie is Secure"`: `setRequestHeaders({ "x-forwarded-proto": "https" })` before `runAsVisitor`, then `authCookies().set("t", …)`, expect `secure: true`.
     - New `tests/unit/seo/site.test.ts` (Vitest; `afterEach`: `vi.unstubAllEnvs()` and `vi.resetModules()`; each test stubs env, calls `vi.resetModules()`, then imports with `await import(...)` because `SITE_URL` is computed at module load):
       1. `"SITE_URL is NEXT_PUBLIC_SITE_URL without trailing slashes"`: stub `NEXT_PUBLIC_SITE_URL` to `"https://example.test//"`; `SITE_URL` is `"https://example.test"`; `absoluteUrl("/")` is `"https://example.test"`; `absoluteUrl("/zh")` is `"https://example.test/zh"`.
       2. `"SITE_URL falls back to localhost and ignores Vercel variables"`: stub `NEXT_PUBLIC_SITE_URL` to `""`, `VERCEL_PROJECT_PRODUCTION_URL` to `"old.example.test"`; `SITE_URL` is `"http://localhost:3000"`.
       3. `"robots.txt and the robots meta tag do not depend on VERCEL_ENV"`: stub `VERCEL_ENV` to `"preview"` and `NEXT_PUBLIC_SITE_URL` to `"https://example.test"`; import the default export of `@/app/robots` and `baseMetadata` from `@/lib/seo/metadata`; expect `robots()` to equal `{ rules: { userAgent: "*", allow: "/", disallow: ["/api/"] }, sitemap: "https://example.test/sitemap.xml" }` and `baseMetadata("en").robots` to equal `{ index: true, follow: true }`.
       Use `example.test` only; no real hostnames other than what the test needs.
   - Done when: `npm run test` passes; the three files above show the new test names in the output.

6. **Browser-test setups**
   - Files: `tests/e2e/global-setup.ts`, `tests/e2e-auth/global-setup.ts`
   - Change:
     - `tests/e2e/global-setup.ts`: delete the comment and the `VERCEL_ENV: "",` line in `serverEnv()` (lines 36-37). The build call's env becomes `{ ...process.env, NEXT_PUBLIC_SIGN_IN_ENABLED: "" }`, and the comment above it (line 62) becomes `// The navbar's Sign-in link is decided at build time: build with it off.`
     - `tests/e2e-auth/global-setup.ts`: delete the comment and the `VERCEL_ENV: "",` line (lines 71-72).
   - Done when: `git grep -n VERCEL -- tests/e2e tests/e2e-auth` prints nothing; `npm run typecheck` passes. (`npm run test:e2e` is not part of `npm run check`; CI runs it.)

7. **Current-state docs**
   - Files: `README.md`
   - Change:
     - Line 50 becomes: `  * **Unset: JSON demo store.** On Node (local runs and tests) data lives in `./data/coatshield-store-v3.json`; on Cloudflare Workers it lives in one isolate's memory. Either can reset at any time (restart, new isolate, redeploy).`
     - Line 55: replace "falls back to Vercel's production URL on a Vercel build, then `http://localhost:3000`" with "falls back to `http://localhost:3000`", and replace the sentence "Preview deployments are `noindex` and disallow all crawlers." with "Every build is indexable: there are no preview deployments (`wrangler.jsonc`); private pages carry their own `noindex`."
     - Nothing else. Leave as they are: README lines 3, 59, 167 (statements that Vercel was retired); `docs/06-product-architecture-integration-and-deployment.md:79-84` (labelled historical); `docs/07-handoff-roadmap-and-next-steps.md:66,73`; every file in `docs/plans/` other than this one; `docs/design/*` and `scripts/review/ui-checklist.md` (they cite Vercel's Web Interface Guidelines, a design reference, not the host).
   - Done when: `git grep -n -i vercel -- README.md` prints only the four statements that Vercel was retired: the live-URL line, the Analytics section, the end of the test-login paragraph, and Deploys item 4.

8. **Full check and commit**
   - Run `npm run check`. Run the grep in **Verification**. Commit once: `chore: remove the leftover Vercel-only code paths` (plan file included, Review log filled in after review).
   - Done when: `npm run check` exits 0 and the grep output matches the expected list.

## Data, API & i18n changes

- Types / API routes / DTOs / storage schema: none.
- `serverEnv`: `isVercel()` and `isServerless()` removed. No other signature changes.
- `src/lib/seo/site.ts`: export `IS_INDEXABLE_DEPLOYMENT` removed.
- Env vars no longer read anywhere: `VERCEL`, `VERCEL_ENV`, `VERCEL_PROJECT_PRODUCTION_URL`, `AWS_LAMBDA_FUNCTION_NAME`. None is in `.env.example`, the workflows or `wrangler.jsonc`, so no host configuration changes.
- JSON store file location on a Node host that sets `VERCEL` or `AWS_LAMBDA_FUNCTION_NAME`: was `/tmp/coatshield-store-v3.json`, now `./data/coatshield-store-v3.json` (memory if not writable). No such host exists.
- i18n: no new or changed strings.

## Security & privacy

- **Cookies.** `cs_session`, `cs_login_next` and `cs_demo_sid` keep `HttpOnly`, `SameSite=Lax`, `Path=/`. `Secure` is true on the Worker for every request (runtime probe, not a client-controlled header) and behind HTTPS proxies that send `x-forwarded-proto: https`. A client that forges that header over plain http only makes its own cookie `Secure`, which that client then will not send back: no gain for an attacker. Tests cover all four cases after step 5.
- **Indexing.** Removing the preview switch cannot expose private pages: they are `noindex` by their own metadata and `X-Robots-Tag`, and `/api/` stays disallowed. It removes the failure mode where a stray `VERCEL_ENV` deindexes production.
- **Lint boundary.** The public-env allowlist for the two SEO files gets shorter (four names), and two new must-fail probes pin that `VERCEL_*` reads are rejected there.
- **Demo data.** Sandboxing, limits and the 24-hour life are unchanged. `./data/coatshield-store-*.json` and `/data/*.tmp` are already git-ignored (`.gitignore:54-55`).
- **Secrets.** None added, read or written. The `.gitignore` entry `.vercel` is kept on purpose: a developer's old checkout may still hold a `.vercel/` directory with project ids or pulled env files, and in a public repository the ignore line is what keeps it out of a commit.
- Tenant isolation, auth on API routes, input validation, PII: not touched.

## Verification

- `npm run check` passes (lint, typecheck, Vitest, build, bundle check).
- New or changed tests: `tests/unit/seo/site.test.ts` (3 tests), `tests/unit/server/auth-session.test.ts` (5 tests in the `Secure` group), `tests/unit/lint-boundaries.test.ts` (2 new must-fail probes, 1 changed must-pass probe), `tests/unit/server/env.test.ts` (1 test removed).
- Grep, run from the repo root:
  `git grep -n -E "VERCEL|isVercel|isServerless|IS_SERVERLESS|AWS_LAMBDA|IS_INDEXABLE_DEPLOYMENT" -- src tests scripts eslint.config.mjs .github .env.example wrangler.jsonc`
  Expected output: only the stubs in `tests/unit/seo/site.test.ts` (`VERCEL_ENV`, `VERCEL_PROJECT_PRODUCTION_URL`) and the two must-fail probes in `tests/unit/lint-boundaries.test.ts`. Nothing under `src`, `scripts`, `.github`, or in `eslint.config.mjs`.
- Guards that stay and must still pass (they check that the old host and its scripts never come back): `tests/unit/seo/brand.test.ts`, `tests/e2e/analytics-off.spec.ts`, the `vercel.app` check in `scripts/smoke-site.mjs:243`.
- Manual checks after `npm run build && npm run start` with `NEXT_PUBLIC_SITE_URL` unset:
  - `GET http://localhost:3000/robots.txt`: `User-Agent: *`, `Allow: /`, `Disallow: /api/`, `Sitemap: http://localhost:3000/sitemap.xml`.
  - `GET http://localhost:3000/`: contains `<meta name="robots" content="index, follow"/>`; no `X-Robots-Tag` header.
  - `GET http://localhost:3000/demo`: `X-Robots-Tag: noindex, nofollow` (unchanged).
  - Submit one intake on `/intake/kumo-atelier`: `./data/coatshield-store-v3.json` appears; the `Set-Cookie` for `cs_demo_sid` has no `Secure` attribute on plain http.
- After the next production deploy (owner-triggered, not part of this change): the existing `npm run smoke:site` run in the deploy workflow passes; it already checks `robots.txt`, the sitemap origin and the private-page `noindex` headers.

## Out of scope

- Deploying. This is a code cleanup; the next regular deploy carries it.
- Editing historical documents: older plans in `docs/plans/`, the "historical (Vercel)" notes in `docs/06`, the backlog text in `docs/07`.
- Removing the guards against the old host (`brand.test.ts`, `analytics-off.spec.ts`, `smoke-site.mjs`) or the `.vercel` line in `.gitignore`.
- A staging or preview environment and any `noindex` switch for it.
- Renaming `coatshield-*` identifiers (store file, `COATSHIELD_DATA_DIR`, `__coatshield*` globals, package name).
- Changing `MAX_INTAKES_PER_SANDBOX` or any other demo limit; only the comment changes.
- Any Cloudflare, Supabase or GitHub configuration.

## Open questions

1. **Keep `.gitignore`'s `.vercel` line?** Default used: keep it (see Security & privacy). It is not a code path, and removing it has a small downside and no upside.
2. **Keep the explicit `robots: { index: true, follow: true }` in `baseMetadata()`?** Default used: keep, so the rendered HTML does not change in a cleanup commit. Dropping the tag (indexable is the crawler default) would be a separate, visible-to-crawlers change.
3. **Reword the `limits.ts` comment that names Vercel's 4.5 MB limit?** Default used: yes, reword without changing the value; the constant's reason (response size) still holds, the named host does not.

## Review log

### Round 1 (codex: APPROVE_WITH_NITS, agy: APPROVE_WITH_NITS)
| # | Source | Sev | Finding | Decision | Reason / evidence |
| - | ------ | --- | ------- | -------- | ----------------- |
| 1 | codex | P3 | README line 50 implies a successfully written `./data` store resets on restart, and tests do not use `./data` | Fix | Confirmed: `load()` reads the file on start; `tests/setup.ts` sets `COATSHIELD_DATA_DIR`. Reworded. |
| 2 | codex | P3 | Step 7's grep expects three README matches; there are four (the test-login retirement note) | Fix | Confirmed. The criterion now names the four retirement statements instead of line numbers. |
| 3 | agy | P3 | `docs/README.md` still says `coatshield.vercel.app` redirects | Fix | Confirmed; missed in 73536f9. Now matches docs/06. |

No second round: all findings were P3 documentation fixes.

Manual checks (implementer, `next start` on this branch): `robots.txt` is `Allow: /`, `Disallow: /api/`, with the sitemap; `/` has `<meta name="robots" content="index, follow"/>` and no `X-Robots-Tag`; `/demo` has `X-Robots-Tag: noindex, nofollow`.
