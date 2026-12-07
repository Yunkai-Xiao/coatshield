# GroomShield — AI Pre-Groom Intake, Breed Selector & Matting Shield

**Live Production App:** [https://groomshield.aokanalab.com](https://groomshield.aokanalab.com) (the old `https://coatshield.vercel.app` redirects there)

> **Naming:** the product was renamed from CoatShield to GroomShield on 2026-12-01. The repository, Vercel project, database names, the `COATSHIELD_DATA_DIR` variable and browser storage keys keep the old `coatshield` identifier on purpose; see [`docs/plans/2026-12-02-rename-groomshield.md`](docs/plans/2026-12-02-rename-groomshield.md).

A full-stack 4-language (`EN` · `中文` · `日本語` · `한국어`) Next.js MVP built for boutique and Asian Fusion pet grooming salons across Vancouver and North America—designed to plug alongside **MoeGo**, **Square Appointments**, **Vagaro**, or **Setmore** without replacing a salon's existing calendar.

---

## Live Routes

| Route | Audience | What It Does |
| :--- | :--- | :--- |
| **[`/`](https://groomshield.aokanalab.com)** | Salon Owners | Product overview, 3-step workflow, and live Vancouver boutique scenarios (*Boba*, *Mochi*, *Yuzu*). |
| **[`/intake/kumo-atelier`](https://groomshield.aokanalab.com/intake/kumo-atelier)** | **Pet Parents (White-Labeled)** | Clean salon-branded 60-second check-in: **Photo-First AI Breed Auto-Detection** + 7 quick-tap popular breed pills + 20-breed localized dropdown, **warm zero-shame coat-care guidance** (*"Extra-TLC Fluffy Coat"*), 4-language cut & comfort notes, vaccine receipt OCR, and touch/mouse e-signature waiver. |
| **[`/demo`](https://groomshield.aokanalab.com/demo)** | **Groomers & Staff (public sandbox)** | The Groomer Desk with sample cards, one sandbox per browser: blunt operational triage (`HIGH MATTING RISK`, `+45m demat`, humane shave-down advisories, quiet 1-on-1 flags), **1-click 4-Language Stylist Translator**, salon policy settings, and scannable counter QR code. |
| **[`/dashboard`](https://groomshield.aokanalab.com/dashboard)** | **Signed-in salon staff** | The signed-in desk. Without a session cookie it redirects to `/login`. Until salon setup ships (Phase 4b), a signed-in account sees "Your salon isn't set up yet" and a link to the demo. |
| **[`/login`](https://groomshield.aokanalab.com/login)**, `/auth/confirm` | Salon owners & staff | Sign-in: an emailed link and 6-digit code; optionally a temporary test account. See [Accounts](#accounts). |
| **[`/waiver-generator`](https://groomshield.aokanalab.com/waiver-generator)** | Public / Lead Magnet | Free 4-Language Grooming Matting, Senior & 48h Cancellation Policy Generator with 1-click copy and Print/PDF export. |
| **[`/templates`](https://groomshield.aokanalab.com/templates)**, **`/templates/[slug]`** | Public / SEO & AEO | Free waiver & policy template pages (matting, cancellation, senior, double coat, full agreement, bilingual), answer-first with FAQ and JSON-LD. |
| **`/zh`, `/ja`, `/ko`** + the pages above | Public / SEO | Locale-prefixed, server-rendered versions of the marketing pages with hreflang alternates (English stays unprefixed). |
| `/sitemap.xml`, `/robots.txt`, `/llms.txt`, `/opengraph-image` | Crawlers & AI engines | Generated from the same content modules as the pages. |

---

## Research, Strategy & Architecture Docs (`./docs`)

All market research, bilingual glossary notes, competitor analyses, product evaluations, and deployment guides from our discovery process are archived in [`./docs`](./docs/README.md):

* **[`docs/01-vancouver-market-research.md`](./docs/01-vancouver-market-research.md)** — Deep Research: Vancouver Pet Grooming Market & 6-Source Public Data Playbook
* **[`docs/02-industry-glossary-en-zh.md`](./docs/02-industry-glossary-en-zh.md)** — Bilingual Grooming & Matting Glossary (`Mat`, `Dematting`, `Pelt`, `Humane Shave-Down`, `Asian Fusion` in English & 中文)
* **[`docs/03-competitive-landscape-and-lifecycle.md`](./docs/03-competitive-landscape-and-lifecycle.md)** — 2026 Competitive Matrix & 7-Stage Pet Shop AI Lifecycle Map
* **[`docs/04-software-adoption-vancouver-vs-north-america.md`](./docs/04-software-adoption-vancouver-vs-north-america.md)** — Software Penetration & MoeGo Pain Points: Vancouver vs. US & Canada
* **[`docs/05-product-strategy-and-starter-evaluation.md`](./docs/05-product-strategy-and-starter-evaluation.md)** — Zero-Cold-Call Starter Wedges & Option 1 vs. Option 3 Platform Comparison
* **[`docs/06-product-architecture-integration-and-deployment.md`](./docs/06-product-architecture-integration-and-deployment.md)** — MoeGo/Square Plugin Roadmap, Audience Separation UX, Vision AI Unit Economics & Deployment Notes
* **[`docs/07-handoff-roadmap-and-next-steps.md`](./docs/07-handoff-roadmap-and-next-steps.md)** — **START HERE FOR HANDOFF:** What's built vs. remaining backlog, ready-to-run Supabase multi-tenant SQL + RLS schema, Salon Auth plan, SEO/AEO checklist & deployment gotchas

---

## Demo Sandbox (public demo safety)

The public intake and Groomer Desk are a sandboxed demo ([plan](./docs/plans/2026-12-01-phase-0-demo-lockdown.md)):

* **Per-browser sandbox.** The first write sets an `HttpOnly` cookie `cs_demo_sid`. Submissions, status changes, deletions and salon-policy edits are visible only to that browser; every visitor sees the three seed cards (Boba, Mochi, Yuzu), which nobody can change for anyone else.
* **24-hour access.** A sandbox can no longer be opened 24 hours after its first write; the data itself is removed the next time that instance touches the store, or when the instance is recycled.
* **Validated API.** Every route validates its body with zod schemas in `src/shared/schemas/` and caps body size (≤ 1.2 MB). The server recomputes the coat assessment, status and vaccine status instead of trusting the client.
* **Photos are downsized in the browser** (1280 px JPEG) before upload; in demo mode no photo or vaccine document is sent for analysis.
* **Two storage modes, one switch (`DATABASE_URL`).**
  * **Unset: JSON demo store.** Data lives in one serverless instance's `/tmp` (locally `./data`) and can reset at any time (cold start, redeploy).
  * **Set: Postgres** (Supabase in production, behind our own server code; see [Database](#database)). Cards survive cold starts and redeploys and every instance sees them. On a visitor's first write, the three sample cards are copied into their sandbox; expired sandboxes are deleted when the next one is created. If the database is configured but unreachable the API answers `503 service_unavailable`; it never falls back to the JSON store.

## SEO & AEO

Plan: [`docs/plans/2026-12-01-seo-aeo-phase-1.md`](./docs/plans/2026-12-01-seo-aeo-phase-1.md). Optional env vars (see `.env.example`): `NEXT_PUBLIC_SITE_URL` (canonical origin; set by the deploy workflow; falls back to Vercel's production URL on a Vercel build, then `http://localhost:3000`), `GOOGLE_SITE_VERIFICATION`, `BING_SITE_VERIFICATION`. Preview deployments are `noindex` and disallow all crawlers. Marketing copy lives in `src/content/` (zh / ja / ko need a native-speaker review: see `REVIEW_STATUS`).

## Analytics

None. Vercel Web Analytics and Speed Insights were removed with the move to Cloudflare Workers (they only work on Vercel; [`docs/plans/2026-12-07-cloudflare-workers.md`](./docs/plans/2026-12-07-cloudflare-workers.md)). Any replacement needs its own plan with privacy rules at least as strict as the removed filter (no private paths, no query strings). The browser tests check that no analytics script is loaded.

## Switching From Demo Mode to Live Vision AI

GroomShield works out of the box in **Demo Mode** (`AI_PROVIDER=demo`). To enable live multimodal vision analysis, copy `.env.example` to `.env.local` (in production, add the key as a secret of the GitHub Environment `production`; `scripts/write-worker-secrets.mjs` lists the names the deploy uploads) for any supported provider:

```bash
cp .env.example .env.local
```

- **Google Gemini**: `AI_PROVIDER=gemini` + `GEMINI_API_KEY=...`
- **OpenAI**: `AI_PROVIDER=openai` + `OPENAI_API_KEY=...`
- **Anthropic Claude**: `AI_PROVIDER=anthropic` + `ANTHROPIC_API_KEY=...`

## Development

Node 24 (`.nvmrc`), npm. Plans: [`docs/plans/2026-12-01-phase-2-foundations.md`](./docs/plans/2026-12-01-phase-2-foundations.md), [`docs/plans/2026-12-01-phase-2b-e2e.md`](./docs/plans/2026-12-01-phase-2b-e2e.md).

```bash
npm ci
npm run check        # lint (0 errors) + typecheck + unit/route/database tests + build + client-bundle scan; CI job `check`
npm run test         # Vitest: unit, service, repo-contract, route-handler, lint-boundary and (with TEST_DATABASE_URL) database tests
npm run test:watch
npx playwright install chromium   # once per machine
npm run test:e2e   # Playwright (Chromium): builds, starts the app on port 3100 in demo mode with a temp data dir
```

`E2E_SKIP_BUILD=1 npm run test:e2e` reuses the existing build. Each run starts its own server (port 3100 must be free) with a fresh temp data directory that it deletes afterwards, and refuses to run unless the app reports demo mode. The browser can reach `127.0.0.1` only (a host-resolver rule plus a request router), redirects included. CI runs them on pull requests and on `main`.

The API lives at `/api/v1` (paths in `src/shared/api/paths.ts`, response types in `src/shared/api/dto.ts`); the old `/api/*` paths are deprecated aliases (rewrites in `next.config.ts`). Tests never write to `./data` and never call an AI provider.

Layers (enforced by `eslint.config.mjs` and tested in `tests/unit/lint-boundaries.test.ts`):

| Path | Role | Rules |
| :--- | :--- | :--- |
| `src/app/**`, `src/components/**` | UI: pages, layouts, components | Data only over HTTP (`/api/v1`): no `src/server` imports, no `fs`, no `process.env` |
| `src/app/api/v1/**` | Route handlers | Parse → one service call → DTO; only `@/server/container`, `http`, `demo-session`, `auth/session`, `dto` and `@/shared` |
| `src/server/container.ts` | Composition root | The only file that picks implementations (JSON store, or Postgres when `DATABASE_URL` is set; sign-in on when the Supabase settings are set too) |
| `src/server/services/` | Business rules | No Next, no React, no `fs`, no `process.env`, no concrete repo |
| `src/server/repos/types.ts` | Repo interfaces (async, scoped) | |
| `src/server/repos/json/` | Sandboxed JSON demo store | The only code that touches the filesystem |
| `src/server/repos/postgres/**` | Postgres repos, client, row mapping, seed | **The only code that imports the database driver** (`postgres`); tagged-template SQL only (`.unsafe()` is banned); no `fs`, no `process.env` |
| `src/server/demo/` | Demo seed data (salon + 3 sample cards) and sandbox limits | Shared by both stores |
| `src/server/repos/memory.ts` | In-memory repos for tests | |
| `src/server/ai/` | `AiPort` interface + provider (Gemini / OpenAI / Anthropic / demo) | |
| `src/server/config/env.ts` | Server environment | **The only file that reads env vars** (plus two public SEO files) |
| `src/server/http.ts`, `demo-session.ts`, `auth/session.ts` | Request/response helpers (incl. the same-origin check), demo and sign-in cookies | The only server files that import Next |
| `src/server/auth/**` | Identity port, Supabase Auth adapter (`supabase/`, plain `fetch`), session tokens | Only the container picks the adapter; handlers use only `auth/session` |
| `src/proxy.ts` | Next Proxy: `/dashboard` without a session cookie → `/login` | Imports only `next/server` and `@/shared/auth/constants`; optimistic check only, `/api/v1/me` is the real one |
| `src/server/log.ts`, `errors.ts`, `dto.ts` | Logger (closed field set, no bodies or PII), HTTP errors, DTO mappers | |
| `src/shared/**` | zod schemas, API paths and DTO types | Used by both sides: no Next, no React |
| `src/lib/**` | Isomorphic library code and types | No `src/server` imports |
| `src/instrumentation.ts` | Next's `onRequestError` hook | Imports only `./server/log`; logs route pattern, method and error class |

## Database

Plan: [`docs/plans/2026-12-01-phase-3-database.md`](./docs/plans/2026-12-01-phase-3-database.md). Without `DATABASE_URL` nothing below is needed: the app, `npm run check` and the browser tests run on the JSON demo store (the database suites are skipped).

* **Schema:** `supabase/migrations/*.sql`, applied in name order by `scripts/db/migrate.ts` (one transaction per file, recorded with a checksum in `app.schema_migrations`). Tables live in schema `app`, which Supabase's Data API does not expose; row-level security is on with no policies and the API roles (`anon`, `authenticated`, `service_role`) have no privileges. Only our server reads and writes it. `npm run db:audit` checks this.
* **Rules for migrations:** forward-only, and **an applied migration file is never edited** (the runner refuses to continue if one changed): add a new file instead. Every migration must work with the code that is currently deployed (add first, deploy, remove later).

Local database (Docker, `compose.yaml`: `postgres:17` on `127.0.0.1:54329`, databases `coatshield` and `coatshield_test`):

```bash
npm run db:up        # start it (npm run db:down stops it)
# .env.local (app + scripts):
#   DATABASE_URL=postgres://postgres:postgres@127.0.0.1:54329/coatshield
#   DATABASE_MIGRATION_URL=postgres://postgres:postgres@127.0.0.1:54329/coatshield
# .env.test.local (database tests + smoke test):
#   TEST_DATABASE_URL=postgres://postgres:postgres@127.0.0.1:54329/coatshield_test
npm run db:migrate   # apply pending migrations (-- --status only reports)
npm run db:seed      # the demo salon and its 3 sample cards (idempotent)
npm run db:audit     # security audit of schema app
npm run test         # with TEST_DATABASE_URL: also tests/db (rebuilds schema app in coatshield_test)
npm run build && npm run smoke:db   # the production server on the test database
```

The database tests only accept a local host and a database whose name ends in `_test`. CI runs all of this against a throwaway `postgres:17` service container (`REQUIRE_DB_TESTS=1`: the database suites must not skip).

**Production** (owner actions in the plan): `DATABASE_URL` (Supabase transaction pooler) is only a secret of the GitHub Environment `production`, uploaded to the Worker by the deploy workflow; `DATABASE_MIGRATION_URL` (session pooler) only as a secret of the GitHub Environment `production`, whose deployment branches must be restricted to `main` only (no tag rule) **before** the secret is added: any workflow on any branch can name an environment, and this rule is what keeps the credential away from code not yet on `main` (the same for `preview`, if used). Never put either in a local file, an issue or a chat. Migrations run from GitHub → Actions → **DB migrate** → Run workflow on `main`, target `production`, confirm `migrate` (status, migrate, seed, audit). **Release order: migrate, then deploy.** `GET /api/v1/health` answers `{ "ok": true, "store": "postgres" | "json" }`, or 503 when the database is unreachable or not seeded. The Worker's request handler runs next to the database (`placement.region: aws:us-west-2` in `wrangler.jsonc`), in West US (Oregon, `us-west-2`), so client data is stored in the US.

**Database connections on Workers.** A connection opened in one request cannot be used in another on Cloudflare Workers, so `getSql()` (`src/server/repos/postgres/client.ts`) gives each request its own postgres.js client (keyed by the request's `ExecutionContext`), while Node (local, CI, tests) keeps one pool per process. The repos resolve the current client on every call. On Workers the client connects through Cloudflare Hyperdrive (the `HYPERDRIVE` binding): Workers' TLS sockets trust only public certificate authorities, and Supabase's poolers present a certificate from Supabase's private root, so the Worker cannot open that connection itself. Hyperdrive connects to Supabase's session pooler, pools in transaction mode, and has caching off. `DATABASE_URL` stays the switch that turns Postgres on. Through Hyperdrive the client uses prepared statements (Cloudflare: `prepare: false` can hang queries there); direct connections keep `prepare: false` for Supabase's transaction pooler.

## Accounts

Plan: [`docs/plans/2026-12-02-phase-4a-auth.md`](./docs/plans/2026-12-02-phase-4a-auth.md). Salon owners and staff sign in; pet parents never do.

- **Switch.** *Email* sign-in is on only when `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` are all set (production: secrets of the GitHub Environment `production`, entered by the owner, uploaded to the Worker by the deploy workflow). `GET /api/v1/me` says `enabled: true` when email sign-in or the test login (below) is on, and lists which in `methods`. With neither, the `/api/v1/auth/*` routes answer `503 auth_unavailable`, `/login` explains and links to the demo, and everything else works as before.
- **How it works.** Supabase Auth only proves who someone is. It sends the email and verifies the link or code, called with plain `fetch` from `src/server/auth/supabase/identity.ts` (no SDK, nothing from Supabase in the browser). The session is ours: an HttpOnly cookie `cs_session` (`v1.` + 256 random bits, 30 days, SameSite=Lax), stored in `app.sessions` only as its SHA-256. The emailed link carries the address and the 6-digit code in the URL fragment (`/auth/confirm#email=…&code=…`), the same pair the person could type, so one per-address attempt limit covers both; the page posts it only when the person presses **Continue**. Every `/api/v1/auth/*` POST requires a same-origin `Origin` header. Sign-in emails, confirmations and codes are rate limited in `app.rate_limits` (keys are hashes; no email or IP is stored).
- **Email templates.** `supabase/templates/` (the owner pastes them into Supabase; see its README). A Free project created after 3 June 2026 cannot edit templates while it uses Supabase's built-in sender, and the default template's link does not work with this sign-in, so production sign-in needs a custom SMTP sender first. The built-in sender also sends only 2 emails an hour, and only to the project's team addresses.
- **Test login (temporary).** Plan: [`docs/plans/2026-12-02-test-login.md`](./docs/plans/2026-12-02-test-login.md). On when `DATABASE_URL`, `AUTH_TEST_LOGIN_EMAIL` and `AUTH_TEST_LOGIN_PASSWORD` are all set (password 8 to 128 characters), independent of the Supabase switch. One account, signed in with that address and password at `POST /api/v1/auth/password`; no email is sent and nothing about the password is stored. Its user id is derived from the address, and its session is the same `cs_session` as above. Same origin check; 5 attempts per address and 20 per IP per 15 minutes; one generic 401 for a wrong address or password. Removing the variables and redeploying turns it off and locks the account out at once. The values live only in the GitHub Environment `production` and as Worker secrets, never in this repository. A short password on a public site can be guessed: turn it off before any salon is linked to the account, or give it a long random password **and** end its existing sessions (changing the password alone does not; nor does turning the login off and later back on with the same address). To end them, in the Supabase SQL editor: `delete from app.sessions where user_id in (select id from app.users where email = lower(btrim('<the test address>')) and substr(id::text, 15, 1) = '5');` (version-5 ids are test-login accounts only, so an email-code account with the same address is not touched). The Worker has no preview or `workers.dev` URLs (`wrangler.jsonc`), so no older Worker version is reachable; until the old Vercel project's variables are removed (see Deploys), keep Vercel's Deployment Protection on for non-production URLs, or an old Vercel deployment URL still accepts the old password.
- **Ending sessions.** Sign-out deletes the row. Deleting a user in the Supabase dashboard does **not** end their sessions: run `delete from app.sessions where user_id = '<id>';` in the Supabase SQL editor (owner only), or wait for the 30-day expiry.
- **Tests.** `tests/db/auth-api.test.ts` and `tests/db/test-login-api.test.ts` drive the real handlers against the test database and a local stand-in for Supabase Auth (`tests/helpers/fake-gotrue.ts`). `npm run build && npm run test:e2e:auth` runs the browser sign-in tests (port 3101; needs `TEST_DATABASE_URL`; migrates and seeds it).

## Local Development

```bash
npm install
npm run dev
```

## Deploys

Plan: [`docs/plans/2026-12-07-cloudflare-workers.md`](./docs/plans/2026-12-07-cloudflare-workers.md).

1. **Production** ([https://groomshield.aokanalab.com](https://groomshield.aokanalab.com)) is the Cloudflare Worker `groomshield`, built with OpenNext (`@opennextjs/cloudflare`, `wrangler.jsonc`, `open-next.config.ts`) on workerd with `nodejs_compat`. Deploy with GitHub → Actions → **Deploy (Cloudflare)** → Run workflow on `main`, `ref` empty, confirm `deploy`, after `npm run check`, `npm run test:e2e` and a green CI on `main`. Release order: DB migrate, then deploy. After the build, the workflow finds or creates the Hyperdrive config for the database (`scripts/ensure-hyperdrive.mjs`: one config `groomshield-db-<hash>` per host, port, database and user, so a database move never changes the running version's config; a new password updates it in place), removes Worker secrets that are no longer set before uploading (`scripts/prune-worker-secrets.mjs`; `--secrets-file` alone keeps them), and ends with the live checks in `scripts/smoke-site.mjs` (health must say `store: "postgres"`). Builds run only in Actions: OpenNext does not support Windows well, and a local build would copy local `.env*` files into the Worker.
2. **Secrets and variables** live in the GitHub Environment `production` (deployments from `main` only). Secrets: `CLOUDFLARE_API_TOKEN` (owner-created custom token for this account only: Workers Scripts Edit, Hyperdrive Edit, and Workers Routes Edit on the zone `aokanalab.com`; only the steps that call Cloudflare see it), `DATABASE_MIGRATION_URL` (also Hyperdrive's origin), `DATABASE_URL` (optional: on Workers it only switches Postgres on, since the connection itself goes through Hyperdrive; the workflow uses `DATABASE_MIGRATION_URL` when it is not set), `AUTH_TEST_LOGIN_EMAIL`, `AUTH_TEST_LOGIN_PASSWORD`, and optionally `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and the AI keys. Variables: `CLOUDFLARE_ACCOUNT_ID`, `GOOGLE_SITE_VERIFICATION`, `BING_SITE_VERIFICATION`. `NEXT_PUBLIC_SITE_URL` and `NEXT_PUBLIC_SIGN_IN_ENABLED` are set in the workflow at build time.
3. **Previews:** none. `workers_dev` and preview URLs are off, so the site exists on one hostname only. `npm run cf:build && npm run cf:preview` runs the Worker locally on Linux or macOS (put `DATABASE_URL` in `.dev.vars`, git-ignored, and set `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE` to a local Postgres: wrangler dev needs it for the binding); CI's `worker` job does the same on every pull request. `COATSHIELD_DATA_DIR` must stay unset in production; on Workers the JSON demo store is memory only.
4. **The old host:** `https://coatshield.vercel.app` is a redirect-only Vercel deployment from `deploy/vercel-redirect/`: every path answers `308` to the same path and query on the new host. The root `vercel.json` and the Vercel project's variables are kept for a 14-day rollback window. Older Vercel deployments stay reachable at their own deployment URLs with the old variables: keep Deployment Protection on for them until they are deleted (or `DATABASE_URL` and the test-login password are rotated), and check that the previous production deployment's own URL is protected or redirects.
5. **Gates:** CI runs `check`, `e2e` and `worker` on every pull request (including forks) and on every push to `main`; pushes to other branches run nothing until a pull request is open. No job has a skip condition, so a required check can never pass by being skipped. Owner action: require all three checks on `main` once each has passed once.
6. **Node:** CI and local development use Node 24 (`.nvmrc`); production runs on workerd with `nodejs_compat`; there is deliberately no `engines` field.
7. **Rolling back:** Actions → **Deploy (Cloudflare)** → Run workflow with `ref` set to an earlier commit of `main`, confirm `deploy`: that code is rebuilt and deployed with today's secrets. Cloudflare's own rollback (dashboard or `wrangler rollback`) also restores that version's secrets, which can bring back a rotated password or a removed key; use it only in an emergency and re-run the workflow afterwards. To serve the app from Vercel again, see "Rollback" in the plan. On Postgres, roll back code only: migrations are forward-only and every one must work with the previous deploy.
