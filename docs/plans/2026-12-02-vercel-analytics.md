# Vercel Web Analytics and Speed Insights

- Status: approved (implementer, 2026-12-02; all open-question defaults accepted; both products already enabled in the Vercel dashboard by the implementer at the owner's request)
- Date: 2026-12-02
- Task: Add Vercel Web Analytics (`@vercel/analytics`) and Vercel Speed Insights (`@vercel/speed-insights`) to the site on the free Hobby plan. Code only; the owner enables both products in the Vercel dashboard.

## Goal

The salon owner (site owner) sees page views and Core Web Vitals for the public marketing pages in the Vercel dashboard. Pet parents and groomers see no change: no banner, no cookie, no new console error. Nothing about the intake form or the groomer desk is sent: no page view, no vital, no URL, no query string.

Outside Vercel (local dev, `next start`, CI, the Playwright suite) the two components are not rendered at all, so no script is requested.

## Context

What exists today:

- **Two root layouts**, each with its own `<html>`/`<body>`: `src/app/(default)/layout.tsx:13-28` (English marketing pages, `/intake`, `/dashboard`) and `src/app/[lang]/layout.tsx:24-38` (`/zh`, `/ja`, `/ko`). Both render `LocaleProvider > Navbar, main, SiteFooter` inside `<body>`. Navigating between the two is a full page load (`node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/layout.md:142-145`).
- **Private pages share the default root layout.** `/dashboard` (`src/app/(default)/dashboard/page.tsx:36-37` reads `?selected=<intake id>`) and `/intake/[slug]` (`src/app/(default)/intake/[slug]/page.tsx:163-166` reads `?step=`). Links that carry an intake id in the query string: `src/app/(default)/intake/[slug]/page.tsx:702` and `src/components/marketing/HomeView.tsx:268`. Intake ids look like `cs-<10 hex>` (`src/server/services/intakes.ts:18`).
- **Environment reads are lint-restricted.** `src/server/config/env.ts:3` is the only reader in `src/server`, and UI code cannot import `src/server/**` (`eslint.config.mjs:311-316`). The one exception for UI-side code is the public allowlist for `src/lib/seo/site.ts` and `src/lib/seo/metadata.ts` (`eslint.config.mjs:181-187`, block 4 at `eslint.config.mjs:327-333`), and `VERCEL_ENV` is already on it (`eslint.config.mjs:184`). `src/lib/seo/site.ts:20-21` already reads `VERCEL_ENV` at build time for `IS_INDEXABLE_DEPLOYMENT`.
- **No CSP and no security headers.** `next.config.ts:33-39` sets only `X-Robots-Tag` on `/api/*`, `/dashboard`, `/intake/*`. There is no `src/proxy.ts` or `src/middleware.ts`, and `vercel.json` has no headers. Nothing blocks the scripts or the beacons. The rewrites (`next.config.ts:21-30`) are listed one by one and do not match `/_vercel/*`.
- **Playwright** runs a production build with `next start` on `127.0.0.1:3100` (`tests/e2e/global-setup.ts:119`, `:124`). Chromium resolves no other host (`playwright.config.ts:20-24`). `tests/e2e/intake.spec.ts:30,95` asserts that no external request finished. No spec listens for console errors today.
- **Bundle check**: `scripts/check-client-bundle.mjs:7-15` fails on database names and connection strings in `.next/static`. It does not mention analytics.
- **No "no tracking / no analytics / no cookies" claim exists.** Searched `src/**`, `README.md`, `docs/0*.md`, `public/` for tracking, analytics, cookie, telemetry, privacy and the zh/ja/ko equivalents. The only hits are the demo banner (`src/lib/i18n.ts:465-466`, `:651-652`, `:839-840`, `:1028-1029`: "What you submit is visible only in this browser…"), the `cs_demo_sid` cookie description (`README.md:41`), and "there is no data sync" about booking products (`src/content/marketing/en.ts:13,22`). `/llms.txt` (`src/lib/seo/llms.ts:10-48`) makes no privacy claim. There is no privacy-policy page.

Package facts, checked on 2026-12-01:

| Fact | Source | Status |
| :--- | :--- | :--- |
| `@vercel/analytics` latest is `2.0.1`; peers `react: ^18 \|\| ^19 \|\| ^19.0.0-rc`, `next: >= 13` (both optional) | `npm view @vercel/analytics` | verified |
| `@vercel/speed-insights` latest is `2.1.1`; same React and Next peer ranges | `npm view @vercel/speed-insights` | verified |
| Both `/next` entries start with `"use client"`, wrap their hook user (`useParams`, `usePathname`, `useSearchParams`) in `<Suspense fallback={null}>`, and inject the script in an effect (nothing in the server HTML) | `dist/next/index.mjs` of both, read on unpkg | verified |
| Script URLs: production `/_vercel/insights/script.js` and `/_vercel/speed-insights/script.js`; development (`NODE_ENV` `development` or `test`) `https://va.vercel-scripts.com/v1/script.debug.js` and `.../v1/speed-insights/script.debug.js`. A failed load calls `console.log`, not `console.error`; the browser still logs the 404 itself | same files | verified |
| `beforeSend` types: Analytics `(event: { type: "pageview" \| "event"; url: string }) => event \| null`; Speed Insights `(event: { type: "vital"; url: string; route?: string }) => event \| null \| undefined \| false` | `dist/next/index.d.ts` of both | verified |
| Both packages read `NEXT_PUBLIC_VERCEL_OBSERVABILITY_BASEPATH` / `..._CLIENT_CONFIG` from `process.env` inside `node_modules` (not covered by this repo's lint) | same files | verified |
| The packages actually build and run under `next@16.4.6` / `react@19.3.0` in this repo | not run by the planner | **needs verification** (step 1 and step 7) |
| The page-view and vital payloads contain no URL-bearing field other than `url` (for example a same-origin `document.referrer`) | not checked | **needs verification** (step 8) |
| Preview deployments serve `/_vercel/insights/*` and `/_vercel/speed-insights/*` once the products are enabled | Vercel docs, from memory | **needs verification** (step 8) |
| Hobby limits (Web Analytics events per month, Speed Insights data points per month) | not checked | **needs verification** (owner, in the dashboard) |

Next.js 16 guides consulted: `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/layout.md` (multiple root layouts), `01-app/03-api-reference/01-directives/use-client.md:50-70` (function props are not serializable from a Server Component), `01-app/03-api-reference/04-functions/use-search-params.md:82-90` (Suspense around `useSearchParams` on prerendered routes), `01-app/02-guides/environment-variables.md:156-166` (non-`NEXT_PUBLIC_` variables are not available in the browser; build-time evaluation), `01-app/02-guides/content-security-policy.md` (only relevant if a CSP is added later).

## Approach

One shared client component, `src/components/VercelInsights.tsx`, renders `<Analytics />` and `<SpeedInsights />` with a `beforeSend` filter. It must be a Client Component because `beforeSend` is a function and cannot be passed from a Server Component. Both root layouts render it as the last child of `<body>`, behind a build-time flag.

**When it loads.** A new constant `ANALYTICS_ENABLED` in `src/lib/seo/site.ts` is true only when `VERCEL_ENV` is `production` or `preview`. The layouts are Server Components and are prerendered, so the flag is fixed at build time, the same way `IS_INDEXABLE_DEPLOYMENT` already works. Locally, in CI and in Playwright `VERCEL_ENV` is unset, the component is not rendered, and no script URL is ever requested: no 404 on `/_vercel/insights/script.js`, no request to `va.vercel-scripts.com`. `vercel dev` sets `VERCEL_ENV=development`, which is also off. No new environment variable and no lint change: `VERCEL_ENV` is already on the public allowlist for `site.ts`.

Preview deployments are included so the filter can be checked on the pull request's preview before it reaches production. Vercel keeps preview and production data apart in the dashboard.

**What gets sent.** A pure function `sanitizeAnalyticsUrl` in `src/lib/analytics.ts` is the single rule, used by both products:

- URL whose path is `/dashboard`, `/intake`, `/api`, or anything under them: the event is dropped (`beforeSend` returns `null`).
- Any other URL: sent with the query string and the fragment removed.
- A URL that cannot be parsed: dropped.

So marketing pages report `origin + pathname` only, and the private pages report nothing. The scripts still load on the private pages (they share the root layout), but every event from them is dropped in the browser.

**Rejected alternatives.**

- *Render the two components directly in each layout.* Server Components cannot pass `beforeSend`, and the rule would be written twice.
- *Gate inside the client component.* `VERCEL_ENV` is not available in the browser, and a `NEXT_PUBLIC_` flag would be a new variable the owner has to set in three environments.
- *A new env reader or a new lint block.* Not needed; the existing allowlisted file already reads the same variable.
- *Production only.* The first real check would then happen in production. See Open questions.
- *Send private pages with the query string removed.* It would show demo-intake traffic, but the task treats these pages as client data. See Open questions.

## Steps

1. **Install the packages**
   - Files: `package.json`, `package-lock.json`
   - Change: `npm install @vercel/analytics@^2.0.1 @vercel/speed-insights@^2.1.1` (both under `dependencies`). No other dependency changes.
   - Done when: `npm ls @vercel/analytics @vercel/speed-insights` shows both with no peer-dependency warning for `react@19.3.0` / `next@16.4.6`.

2. **Add the URL rule**
   - Files: `src/lib/analytics.ts` (new)
   - Change: no `"use client"`, no imports. Export:
     - `const PRIVATE_PREFIXES = ["/dashboard", "/intake", "/api"] as const`
     - `function isPrivatePath(pathname: string): boolean` — lower-case the pathname; true if it equals a prefix or starts with `prefix + "/"`. `/intake-tips` and `/dashboards` are not private.
     - `function sanitizeAnalyticsUrl(url: string): string | null` — parse with `new URL(url, "http://relative.invalid")` inside `try`; on a throw return `null`. If `isPrivatePath(parsed.pathname)` return `null`. Otherwise return `parsed.origin + parsed.pathname` when the input was absolute (it matches `/^[a-z][a-z0-9+.-]*:\/\//i`), else `parsed.pathname`.
     - `function scrubEvent<T extends { url: string }>(event: T): T | null` — `const url = sanitizeAnalyticsUrl(event.url); return url === null ? null : { ...event, url };`
   - Done when: step 6's unit tests pass.

3. **Add the build-time flag**
   - Files: `src/lib/seo/site.ts`
   - Change: after `IS_INDEXABLE_DEPLOYMENT` (line 21) add
     `export const ANALYTICS_ENABLED = process.env.VERCEL_ENV === "production" || process.env.VERCEL_ENV === "preview";`
     with a comment: true only on Vercel production and preview deployments; false locally, in CI, in the browser tests and under `vercel dev`; evaluated at build time. Spell it exactly as `process.env.VERCEL_ENV` (the lint allowlist rejects computed or destructured reads).
   - Done when: `npm run lint` passes with `eslint.config.mjs` unchanged.

4. **Add the shared component**
   - Files: `src/components/VercelInsights.tsx` (new)
   - Change: first line `"use client";`. Import `Analytics` from `@vercel/analytics/next`, `SpeedInsights` from `@vercel/speed-insights/next`, `scrubEvent` from `@/lib/analytics`. Export `function VercelInsights()` returning a fragment with `<Analytics beforeSend={scrubEvent} />` and `<SpeedInsights beforeSend={scrubEvent} />`. Pass `scrubEvent` itself (a stable module-level reference), not an inline arrow. No other props: no `mode`, `debug`, `sampleRate`, `scriptSrc`, `endpoint`, no custom events. A short comment states the rule (private pages dropped, query strings removed) and points to this plan.
   - Done when: `npm run typecheck` passes. If the generic `scrubEvent` does not satisfy one of the two `beforeSend` types, add a typed wrapper constant in this file for that product; do not cast to `any`.

5. **Render it in both root layouts**
   - Files: `src/app/(default)/layout.tsx`, `src/app/[lang]/layout.tsx`
   - Change: import `VercelInsights` from `@/components/VercelInsights` and `ANALYTICS_ENABLED` from `@/lib/seo/site`. Add `{ANALYTICS_ENABLED && <VercelInsights />}` as the last child of `<body>`, after `</LocaleProvider>` (default layout line 25; lang layout line 35). Nothing else in the layouts changes.
   - Done when: `npm run build` passes and lists the same routes with the same static/dynamic markers as on `main`; with no `VERCEL_ENV`, `grep -r "_vercel/insights" .next/server/app/*.html` finds nothing.

6. **Unit tests**
   - Files: `tests/unit/analytics.test.ts` (new)
   - Change (Vitest, node environment, no DOM):
     - `sanitizeAnalyticsUrl`, table-driven:
       - `https://x.test/?utm_source=a#top` → `https://x.test/`
       - `https://x.test/zh/templates/matted-coat-waiver?ref=1` → the same URL without the query
       - `/waiver-generator?x=1` → `/waiver-generator`
       - `https://x.test/dashboard?selected=cs-101` → `null`
       - `https://x.test/dashboard` → `null`
       - `https://x.test/intake/kumo-atelier?step=4` → `null`
       - `/intake` → `null`
       - `https://x.test/api/v1/intakes/cs-101` → `null`
       - `https://x.test/Dashboard?selected=1` → `null`
       - `https://x.test/intake-tips` → `https://x.test/intake-tips`
       - `http://[` → `null`
     - `scrubEvent`: keeps `type` and `route`, replaces `url`; returns `null` for a private URL; does not mutate its argument.
     - `ANALYTICS_ENABLED`: for each of `undefined`, `""`, `"development"`, `"preview"`, `"production"`, use `vi.stubEnv("VERCEL_ENV", value)` (or delete it), `vi.resetModules()`, `await import("@/lib/seo/site")`; expect `true` only for `preview` and `production`. Call `vi.unstubAllEnvs()` in `afterEach`.
   - Done when: `npm run test` passes, including the unchanged `tests/unit/lint-boundaries.test.ts`.

7. **Browser test: nothing loads outside Vercel**
   - Files: `tests/e2e/analytics-off.spec.ts` (new), `tests/e2e/global-setup.ts`
   - Change:
     - New spec. `beforeEach`: `blockExternalRequests(context)`. For each of `/`, `/zh`, `/waiver-generator`, `/dashboard`, `/intake/kumo-atelier`: record every request URL with `page.on("request")` and every console message of type `error` with `page.on("console")`, `page.goto(path)`, wait for `load`, then assert: no recorded URL has a pathname starting with `/_vercel/`; none has host `va.vercel-scripts.com`; `page.locator('script[src*="/_vercel/"], script[src*="vercel-scripts.com"]')` has count 0; `window.va` and `window.si` are `undefined`. For `/`, `/zh` and `/waiver-generator` also assert the console-error list is empty (the intake page pre-warms models from blocked external hosts, so it is left out of that one assertion).
     - `global-setup.ts`: add `VERCEL_ENV: ""` to `serverEnv()` (near line 39), and pass `env: { ...process.env, VERCEL_ENV: "" }` to the `spawnSync` build at line 119, with a one-line comment: the browser suite always runs with analytics off, even if the developer's shell or `.env.local` sets `VERCEL_ENV`. (`""` counts as unset for both `ANALYTICS_ENABLED` and `IS_INDEXABLE_DEPLOYMENT`.)
   - Done when: `npm run test:e2e` passes, all existing specs included (`load-errors.spec.ts`, `network-isolation.spec.ts`, `intake.spec.ts` with its `external` assertion at line 95).

8. **Check the enabled state by hand, locally and on the preview**
   - Files: none
   - Change: no code. Local: in a shell with `VERCEL_ENV=production`, run `npm run build` then `npm run start`; open `/` and `/zh`. Preview: open the pull request's Vercel preview (after the owner has enabled both products).
   - Done when, locally: the page requests `/_vercel/insights/script.js` and `/_vercel/speed-insights/script.js` (404 locally, expected), `window.vaq` and `window.siq` each contain a `beforeSend` entry, and both hold on `/zh` as well. Afterwards rebuild without `VERCEL_ENV`.
   - The collection endpoints can be deployment-specific (both SDKs accept a deployment-provided endpoint), so first find each product's actual script and beacon URLs from a public-page visit, and use those URLs, not the `/_vercel/` prefix, for every check below.
   - Done when, on the preview: `/` sends a `POST` to the Web Analytics endpoint (under `/_vercel/insights/` by default) whose body has the URL without a query string when opened as `/?utm_source=test`; `/dashboard?selected=cs-101` and `/intake/kumo-atelier?step=2` send no `POST` under `/_vercel/insights/` or `/_vercel/speed-insights/`; no request body contains `selected=` or `cs-101` (check the referrer field in particular, after a full-page navigation from `/dashboard?selected=cs-101` to `/zh`). Record the result, and any field that does carry the previous URL, in the Review log; if one does, stop and raise it with the owner before merging.

9. **Document it**
   - Files: `README.md`
   - Change: add a short `## Analytics` section after `## SEO & AEO` (line 49-51): which two products, that they run only on Vercel production and preview deployments (`ANALYTICS_ENABLED` in `src/lib/seo/site.ts`), the URL rule (`src/lib/analytics.ts`: `/dashboard`, `/intake/*`, `/api/*` are never reported; query strings and fragments are removed), no custom events, no cookies set by this code, and a link to this plan. Add one line to `## Deploys`, item 3 (line 141): previews report to the Preview environment of both products. No change to `.env.example` (no new variable).
   - Done when: the README text matches the code.

10. **Full check**
    - Files: none
    - Change: run `npm run check`, then `npm run test:e2e`.
    - Done when: lint, typecheck, Vitest, build and `check:bundle` ("client bundle clean") pass, and Playwright is green.

## Data, API & i18n changes

- New dependencies: `@vercel/analytics`, `@vercel/speed-insights`.
- No new API route, type, schema, storage or environment variable. `VERCEL_ENV` (set by Vercel) gains a second reader in the same allowlisted file.
- No user-visible string, so no i18n entries.
- New browser requests, on Vercel production and preview only: `GET /_vercel/insights/script.js`, `GET /_vercel/speed-insights/script.js`, and `POST` beacons under the same two same-origin prefixes.

## Security & privacy

- **PII.** No event is sent from `/dashboard`, `/intake/*` or `/api/*`. Marketing-page events carry `origin + pathname` only. The code sends no custom events and no form data, and sets no cookie.
- **Residual risk, needs verification (step 8).** `beforeSend` can change only `url`. If the Vercel script also sends `document.referrer`, a full-page navigation from `/dashboard?selected=<id>` to a marketing page could include that URL. The id is an opaque record id that only the visitor's own sandbox cookie can open, so the exposure is low, but it is checked on the preview before merge.
- **Third party.** Vercel becomes a processor of visitor analytics data (it is already the host). See Owner actions for the wording decision.
- **CSP / headers.** None today, so nothing to change. If a CSP is added later, both scripts and all beacons are same-origin: `script-src 'self'` and `connect-src 'self'` cover them (unless `NEXT_PUBLIC_VERCEL_OBSERVABILITY_BASEPATH` is set by Vercel, which is still same-origin).
- **Secrets.** None. `scripts/check-client-bundle.mjs` is unchanged and must still pass.
- **Tenant isolation, auth, input validation.** Not affected.

## Verification

- `npm run check` passes (lint, typecheck, Vitest, build, bundle check); new tests: `tests/unit/analytics.test.ts`.
- `npm run test:e2e` passes; new spec: `tests/e2e/analytics-off.spec.ts`.
- `eslint.config.mjs`, `next.config.ts`, `playwright.config.ts`, `scripts/check-client-bundle.mjs`, `src/server/**` and `vercel.json` are unchanged in the diff.
- Manual checks: step 8 (local enabled build; preview deployment network panel).
- After production deploy (owner or implementer): the Web Analytics dashboard shows `/`, `/zh` etc. and never `/dashboard` or `/intake/...`; Speed Insights shows data for the marketing routes within a day.

## Owner actions

1. **Enable both products** in Vercel → project → Analytics and → Speed Insights, before the pull request is merged. Until then the two scripts answer 404 on Vercel and every page logs a failed request.
2. **Redeploy after enabling** if the dashboard asks for it (the routes under `/_vercel/` are added at deploy time).
3. **Check the Hobby limits** shown in the dashboard for both products (monthly events and data points; **needs verification**, not checked by the planner) and what happens when they are exceeded (collection should pause, not bill).
4. **Decision — privacy wording.** The site has no privacy policy and makes no "no tracking" claim, so nothing in the code is wrong today. Decide whether to add a privacy notice that names Vercel analytics before or after this ships. Vercel describes Web Analytics as cookieless, but visitors from Canada, the EU, Japan, Korea and China are in scope for the four languages. This plan does not write or change any legal or marketing text.
5. **Decision — demo banner.** The banner says what a visitor submits "is visible only in this browser" (`src/lib/i18n.ts:466` and the zh/ja/ko lines). With this plan no intake or desk event is sent, so the sentence stays accurate. If the owner later wants intake traffic counted (Open question 2), review that sentence first.
6. **Decision — preview data.** Confirm that preview deployments may report (Open question 1).

## Out of scope

- Custom events (`track()`), conversion funnels, UTM reporting, server-side events (`@vercel/analytics/server`).
- Any change to the dashboard or intake pages.
- A privacy-policy page, a cookie banner, or edits to marketing, llms.txt or legal copy.
- A CSP or other security headers, including `Referrer-Policy`.
- Lint rules restricting where the two packages may be imported.
- Sample-rate tuning for Speed Insights.

## Open questions

1. **Preview deployments report too?** Default: yes (`VERCEL_ENV` `production` or `preview`), so the filter is checked on the pull request's preview. To make it production-only, drop the `preview` clause in step 3 and its test row in step 6; step 8's preview check then moves to production.
2. **Count visits to the demo intake?** Default: no; `/intake/*` and `/dashboard` report nothing. If the owner wants a visit count for the demo, the alternative is to send those pages with the query string removed (Web Analytics only), which is a one-line change in `isPrivatePath` plus its tests.
3. **Referrer leak, if step 8 finds one.** Default: none assumed. If the payload does carry a same-origin referrer with a query string, the proposed fix (a separate small change) is `Referrer-Policy: no-referrer` on `/dashboard` and `/intake/:path*` in `next.config.ts`.
4. **Version pin.** Default: caret ranges (`^2.0.1`, `^2.1.1`) with the lockfile, like the other dependencies in `package.json` except `next`/`react`.

## Review log

### Step 8, local part (implementer, 2026-12-02)

A build with `VERCEL_ENV=production`, run with `next start` on 127.0.0.1:
- `/`, `/zh` and `/dashboard?selected=cs-101` each requested `/_vercel/insights/script.js` and `/_vercel/speed-insights/script.js`. Both answer 404 locally, as expected.
- `window.vaq` held `beforeSend` and `pageview`, and `window.siq` held `beforeSend`.
- Calling the registered `beforeSend` turned `/?utm_source=x#a` into `/`, and returned `null` for `/dashboard?selected=cs-101`.

After that the default build was restored. The preview part of step 8 is still open: it needs a Vercel preview deployment.

### Round 1 (codex: REQUEST_CHANGES, agy: APPROVE_WITH_NITS)

| # | Source | Sev | Finding | Decision | Reason / evidence |
| - | ------ | --- | ------- | -------- | ----------------- |
| 1 | codex | P1 | On a private page, the analytics script requests carry the full URL (`/dashboard?selected=<id>`) in `Referer`; `beforeSend` cannot change headers | Fix | Open question 3 resolved early. `next.config.ts` sends `Referrer-Policy: strict-origin` on every route (`/:path*`). Same-origin requests and `document.referrer` now carry the origin only. Nothing in `src/` reads a referrer. e2e: the header is present on all five pages, and every same-origin request from `/dashboard?selected=cs-101` has `Referer` equal to the origin alone. |
| 2 | codex | P2 | On pages without route params, the SDKs build `route` from the query string (`/waiver-generator?source=waiver-generator` becomes `/[source]`) | Defer | Confirmed in `node_modules/@vercel/*/dist/next/index.mjs` (`useRoute`). Both Next components' public types leave out `route`; overriding it would need a cast or the `/react` entries, which drop the Next components' `NEXT_PUBLIC_VERCEL_OBSERVABILITY_*` handling, and UI code may not read env. Impact is limited: the grouping is wrong only when a query value equals a path segment, and the route carries a parameter name, never a value. Follow-up: ask upstream, or revisit if the dashboard shows such routes. |
| 3 | codex, agy | P2/P3 | `analytics-off.spec.ts` asserts at `load`, which can come before the SDKs' effects run | Fix | `waitUntil: "networkidle"`. External hosts are aborted at once and nothing polls. |
| 4 | agy | P2 | A Speed Insights vital with a public `url` but a stale private `route` (after a client-side navigation away from `/dashboard`) passes the filter | Fix | `scrubEvent` also drops events whose `route` is private; unit test added. |
| 5 | codex | P2 | `E2E_SKIP_BUILD=1` can reuse a build made with analytics on | Reject | With fix 3, `analytics-off.spec.ts` fails on such a build, because the scripts are requested. That is the intended signal, and the error names the request. `global-setup.ts` cannot reliably tell how a reused `.next` was built. |

After the fixes, the implementer re-ran: `npm run check` exit 0 (36 files / 405 tests, 48 database tests skipped; client bundle clean), and `npm run test:e2e` 23 passed.

### Round 2 (codex: REQUEST_CHANGES, agy: APPROVE)

| # | Source | Sev | Finding | Decision | Reason / evidence |
| - | ------ | --- | ------- | -------- | ----------------- |
| 1 | codex | P1 | Same-origin script requests to `/_vercel/*` carry the `cs_demo_sid` cookie (`Path=/`) | Reject | No new recipient. `/_vercel/*` is served by the same Vercel deployment that already receives this cookie on every page and API request to the domain; the cookie is httpOnly and the SDKs cannot read it. Re-scoping the cookie to `/api`, with a migration for existing cookies, would change the sandbox (Phase 0) for no change in exposure. The products' own beacons carry no cookie value: `beforeSend` controls the payload, and the payload has no cookie field. |
| 2 | codex | P2 | Percent-encoded private paths (`/%64ashboard`) pass the filter | Fix | `isPrivatePath` decodes before matching; a path that cannot be decoded counts as private. Unit cases added for `/%64ashboard`, `/%69ntake/…`, malformed encoding, and a legitimate encoded path. |
| 3 | codex | P2 | A query parameter name can still reach the reported route (round 1 #2) | Fix (Speed Insights) / Defer (Web Analytics) | Speed Insights passes `route` through `beforeSend`, so `scrubEvent` now replaces any route that has a `[name]` other than the app's own params (`lang`, `slug`) with the sanitized path. Unit tests added. Web Analytics sends its route outside `beforeSend`, so round 1's deferral and reasoning still apply to it. |
| 4 | codex | P2 | Step 8's preview check assumes fixed `/_vercel/` collection paths | Fix | Step 8 now says to find each product's actual endpoints from a public-page visit first, and to check against those. |

No third round (dev-loop rule). The fixes for 2 and 3 are confined to `src/lib/analytics.ts` and its unit tests. The implementer re-ran the full check after them (see the commit).

### Step 8, live part (implementer, 2026-12-02, production `20444f4`)

Checked on production rather than a preview, because the owner merged straight to `main`. Headless Chromium with a regular Chrome user agent and `navigator.webdriver` false; with the defaults, the SDKs send nothing. `sendBeacon`/`fetch` payloads were logged from inside the page.
- **Endpoints are deployment-specific**: scripts at `/657f88c12e8c1c9c/script.js` (Web Analytics) and `/89bcf1e2c9699ba0/script.js` (Speed Insights); beacons at `/<base>/view` and `/<base>/vitals`. The Next components pick these up from Vercel, so nothing in the code changes.
- `/?utm_source=test#x`: the pageview `o` is `https://coatshield.vercel.app/` and `r` is `""`; the vitals `href` is the same clean URL with route `/`.
- `/dashboard?selected=cs-101`, then a full navigation to `/zh`: the desk sends no beacon. `/zh` sends a pageview (`dp: /[lang]`) and vitals for `/zh` only. `document.referrer` on `/zh` is the origin only.
- `/intake/kumo-atelier?step=2`: no beacon.
- `/dashboard?selected=cs-101`, then a client-side link to `/`: only the `/` pageview.
- Every script and beacon request carries `Referer: https://coatshield.vercel.app/` (origin only), including from the desk.
- `/api/v1/health` returns `store: postgres`, region `pdx1`. Every page sends `Referrer-Policy: strict-origin`.

Result: no private path, query string or intake id reached either product in these scenarios.