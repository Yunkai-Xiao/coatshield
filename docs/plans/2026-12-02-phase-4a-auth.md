# Phase 4a: salon accounts, part 1 (auth and dashboard gate)

- Status: approved (implementer review 2026-12-02; open-question defaults accepted)
- Date: 2026-12-02
- Task: Roadmap Phase 4a. Salon owners and groomers can sign in and out; `/dashboard` requires a session; the public sandbox desk moves to `/demo`; a signed-in user with no salon sees a "not set up yet" page that Phase 4b's onboarding replaces. Pet parents never log in.

This phase is split in two, like Phase 3. **4a-1** (this document, full detail, about 7 working days): the `/demo` move, accounts and sessions tables, email sign-in (link + 6-digit code), sign-out, the dashboard gate, the no-salon page. **4a-2** (detailed outline at the end, about 5 working days, its own `/dev-loop` run): `salon_members`, the member desk API with tenant isolation, Google sign-in. 4a-1 is shippable alone: it changes nothing for demo visitors except one URL, and it opens a sign-up door.

## Goal

- A salon owner who tried the demo clicks **Sign in**, types an email, and gets an email with a link and a 6-digit code. Either one signs them in on the device they are using. No password.
- Signed in, `/dashboard` shows who they are, a **Sign out** button and "Your salon isn't set up yet", with a link to the demo desk. (After 4a-2, a user who is a member of a salon sees that salon's desk and only that salon's cards.)
- Signed out, `/dashboard` sends them to `/login`. The demo desk is at `/demo` and works exactly as today: sample cards, per-browser sandbox, 24-hour expiry.
- A pet parent opening `/intake/kumo-atelier` sees no change and is never asked to log in.
- With no database or no auth settings (local dev, CI, the browser tests, a deploy made before the owner sets the variables) everything still runs: `/demo` and the intake work, `/login` says sign-in is not available here and links to the demo.
- The owner never pastes a secret into chat or the repo.

## Context

What exists (read on `feat/phase-4a-auth`, `285ae90`):

- **Demo sandbox.** `src/server/demo-session.ts:7-44` turns the `cs_demo_sid` cookie (HttpOnly, SameSite=Lax, 24 h) into a `VisitorSession` (`src/server/services/types.ts:7-10`). Services call `read()` for reads and `ensure()` right before a write (`src/server/services/intakes.ts:114`). Scopes are `{ sandboxId }` (`src/server/repos/types.ts:10-17`).
- **Composition root.** `src/server/container.ts:15-16`: `DATABASE_URL` set → Postgres repos, unset → JSON store. No fallback between them.
- **Postgres.** Schema `app` (`salons`, `demo_sandboxes`, `intakes`, `schema_migrations`), RLS on with no policies, every grant revoked from `public`, `anon`, `authenticated`, `service_role` (`supabase/migrations/20261201000100_init_app_schema.sql`). The server connects as the database owner through the transaction pooler (`src/server/repos/postgres/client.ts`). `scripts/db/lib/audit.ts` fails if any table in `app` lacks RLS, has a policy, or grants anything. Migrations run only from the manual `db-migrate` workflow (`.github/workflows/db-migrate.yml`), which also seeds and audits.
- **Env.** `src/server/config/env.ts` is the only reader of `process.env` in `src/server` (lint block 10, `eslint.config.mjs:367-372`). `tests/setup.ts:16-28` deletes provider keys and database URLs before every test file.
- **Lint layers** (`eslint.config.mjs:305-383`, probes in `tests/unit/lint-boundaries.test.ts`): UI (`src/app/**` except `api`, `src/components/**`) may not import `src/server/**` (block 1), so pages get data only over `/api/v1`. Route handlers may import only `@/server/container`, `@/server/http`, `@/server/demo-session`, `@/server/dto` (block 6, `:91-112`). Only `src/server/http.ts` and `src/server/demo-session.ts` may import Next (block 8). Block 0 already names `src/proxy.ts`: no env, no fs.
- **The desk.** `src/app/(default)/dashboard/page.tsx` (932 lines, client component) loads `apiPaths.intakes` and `apiPaths.salon` (`:66-99`) and reads `?selected=` (`:36-37`). `dashboard/layout.tsx` sets `NOINDEX`. Links to it: `src/components/Navbar.tsx:68`, `src/components/marketing/HomeView.tsx:113,219,268`, `src/app/(default)/intake/[slug]/page.tsx:702,1730`.
- **Privacy rules.** `next.config.ts:36-44`: `Referrer-Policy: strict-origin` on every response; `X-Robots-Tag: noindex, nofollow` on `/api/*`, `/dashboard`, `/intake/*`. `src/lib/analytics.ts:6`: `PRIVATE_PREFIXES = ["/dashboard", "/intake", "/api"]`; events from those paths are dropped in the browser, and every other URL loses its query string and fragment. `src/app/robots.ts:10-13` leaves `/dashboard` crawlable on purpose so the noindex is seen.
- **API helpers.** `src/server/http.ts`: `readJsonBody` refuses anything but `application/json` (`:15-20`), `jsonNoStore`, `handle`. Errors: `src/server/errors.ts`. Logging: `src/server/log.ts` has a closed field set (`route`, `method`, `status`, `code`, `provider`, `durationMs`, `errName`), so no email or id can be logged.
- **Tests.** Vitest: `tests/unit`, `tests/api` (handlers called directly, cookies through `tests/helpers/fake-next-headers.ts`), `tests/db` (skipped without `TEST_DATABASE_URL`; CI sets `REQUIRE_DB_TESTS=1` on `postgres:17`, `.github/workflows/ci.yml:24-38`). Playwright: `tests/e2e`, a production build on `127.0.0.1:3100`, JSON store forced (`tests/e2e/global-setup.ts:26-42`), refuses to run unless the app reports demo mode (`:103-111`), Chromium resolves no host but `127.0.0.1` (`playwright.config.ts:20-24`). Specs that open `/dashboard`: `analytics-off.spec.ts:14,57`, `api.spec.ts:114`, `intake.spec.ts:52,89`, `load-errors.spec.ts:80`.
- **Bundle check.** `scripts/check-client-bundle.mjs:7-15` fails the build if database names or connection strings reach `.next/static`.
- **No `src/proxy.ts`, no auth code, no `@supabase/*` dependency.** Phase 3b (file storage) is not merged; it will add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. This plan uses the same `SUPABASE_URL` name.

Constraints from the owner: Supabase project `coatshield-prod` (Oregon), **Free plan**; Vercel functions pinned to `pdx1`; Vercel is not connected to GitHub (no previews; production is `npx vercel deploy --prod`); the Supabase GitHub integration's "Deploy to production" stays off; the implementer never handles secret values.

Next.js 16 guides consulted (`node_modules/next/dist/docs/01-app/`):

- `02-guides/authentication.md`: cookie options (`:627-656`); optimistic checks in Proxy read only the cookie, never the database (`:1026-1124`); Proxy "should not be your only line of defense" (`:1120`); layouts do not re-run on navigation, so do not put the check there (`:1356-1366`); route handlers verify the session themselves (`:1507-1530`); database sessions (`:870`).
- `02-guides/data-security.md`: Data Access Layer (`:56`), CSRF and the Origin/Host comparison Next applies to Server Actions (`:544-566`). We use route handlers, so we apply the same comparison ourselves.
- `03-api-reference/03-file-conventions/proxy.md`: `middleware` is renamed `proxy`; file at `src/proxy.ts`; export `proxy` and `config.matcher`; Node.js runtime; runs after `next.config` redirects and before routes; "should not attempt relying on shared modules or globals".
- `03-api-reference/03-file-conventions/unauthorized.md`: `unauthorized()` / `authInterrupts` is experimental. Not used.
- `02-guides/multi-tenant.md`: only a link to a template. Tenancy follows the roadmap: the salon comes from the session, never from a request parameter.
- `02-guides/redirecting.md`: `NextResponse.redirect` in Proxy; `next.config` redirects run before Proxy.

Facts about Supabase, Resend, Google and Vercel below come from memory, not from a check made for this plan. Each is marked **needs verification** and has a step or an owner check.

## Approach

### 1. Provider: Supabase Auth, used only to prove who someone is

Roadmap decision 4's default is confirmed: **Supabase Auth, not Clerk.**

| | Supabase Auth (chosen) | Clerk |
| :--- | :--- | :--- |
| New vendor receiving emails | No (the project already exists) | Yes: a second processor to name in the privacy policy |
| Cost | Free plan includes auth; MAU limit **needs verification** (from memory 50,000) | Free tier MAU limit **needs verification** (from memory 10,000), then per-user pricing |
| UI | We write a login form (one field) | Prebuilt components; organisations built in |
| Fit with this codebase | Two HTTPS calls from `src/server` | Its SDK in the browser and in `proxy.ts`; its own session cookies |
| Lock-in | Behind a port (below); swapping later is one adapter | Deeper: components, middleware, org model |

Adding Clerk is a new third party and a future bill, which is the owner's call (Open question 1).

### 2. Sessions: our own, in Postgres; Supabase's tokens are discarded

Three options were considered:

- **(A) Supabase's own session** (`@supabase/ssr`: a JWT access token and a refresh token in cookies, refreshed in `proxy.ts` on every request). Rejected. The JWT exists so PostgREST can apply RLS, and we do not use PostgREST: the server talks to Postgres directly as the owner. We would carry the cost (token refresh in Proxy on every request, parallel-refresh races, large chunked cookies, the Supabase client in the browser bundle) for nothing. It also cannot be tested on CI's plain `postgres:17`.
- **(B) Our own session, Supabase as identity provider (chosen).** Supabase sends the email and verifies the token. The server then creates a row in `app.sessions` and sets one opaque, HttpOnly cookie. Supabase's access and refresh tokens are dropped on the floor. One indexed query per authenticated request (the same query that 4a-2 extends with the membership join). Sign-out and "revoke this session" are a `DELETE`. Works on any Postgres, so CI tests the real thing. No signing secret to manage: the cookie is 256 random bits, and the database stores only its SHA-256, as it already does for demo sandboxes.
- **(C) Clerk.** See above.

The cost of (B): about 150 lines of session code that we own and must get right (it is small and fully tested below), and deleting a user in the Supabase dashboard does not end their session (it ends within 30 days, or at once with one SQL `DELETE`; documented in the README).

The provider sits behind a port, `IdentityProvider`, with one implementation, `supabase`, written with plain `fetch` (no SDK, same choice as Phase 3b made for Storage). Rejected: `@supabase/supabase-js` on the server. It is built around a persisted client session and brings Realtime and PostgREST clients for two HTTP calls. The two endpoints are **needs verification** (step 5).

### 3. Sign-in method: email first, Google in 4a-2 behind a flag

4a-1 ships email only. Reasons: it needs nothing from Google Cloud; it exercises every part of the session machinery; Google then adds only a start route, a callback route and a PKCE cookie. `/api/v1/me` reports the enabled methods, so the login page shows a Google button only when `AUTH_GOOGLE=1` (4a-2).

One caveat the owner must know now (all **needs verification**, Owner action 7): Supabase's built-in email sender is, from memory, limited to a few emails per hour and delivers only to addresses that belong to the project's own team. If so, 4a-1 in production lets the owner sign in and nobody else, until either a custom SMTP sender is configured (which needs a domain we do not have yet: roadmap decision 6 kept `coatshield.vercel.app`) or Google sign-in ships. That is acceptable for 4a-1, whose audience is the owner verifying the flow, but it decides what must happen before the first real salon (Open questions 2 and 3).

The email carries **a link and a 6-digit code**. The code matters on phones: mail apps open links in their own in-app browser, where the session would land in the wrong place. Typing the code keeps the sign-in in the browser the person started in.

The link is `<site>/auth/confirm#email=…&code=…` (**changed in review round 1**; it was `#token_hash=…`, see the Review log). It carries the same address and 6-digit code the person could type, so one per-address attempt limit covers both ways in. Both are in the **fragment**, so they never reach our server logs, Vercel's request log or a `Referer` header. The page does not sign in on load: it shows a **Continue** button that POSTs them. Mail scanners and link previewers that fetch the URL therefore cannot use up the one-time code.

### 4. Where the demo desk lives, and what `/dashboard` does

- `/demo` is the public sandbox desk: the current page moved, unchanged. Same demo API (`/api/v1/intakes`, `/api/v1/salon`), same `cs_demo_sid` cookie.
- `/dashboard` is the signed-in desk. `src/proxy.ts` (matcher `/dashboard/:path*`) redirects any request without a `cs_session` cookie to `/login?next=<path>` with a 307. This is the optimistic check from the Next guide: cookie presence only, no database. The real check is `GET /api/v1/me` (and, in 4a-2, every `/api/v1/desk/*` handler).
- Existing links: every internal link to `/dashboard` becomes `/demo` (so "view in dashboard" after a demo intake still lands on the card). An old external link or bookmark to `/dashboard` lands on `/login`, which has an "Open the demo desk" button. No `next.config` redirect is added, because a blanket `/dashboard → /demo` redirect would run before Proxy and make the real desk unreachable.
- The demo API and the member API stay separate namespaces. `/api/v1/intakes` and `/api/v1/salon` remain the sandbox API and never look at `cs_session`. 4a-2 adds `/api/v1/desk/*`, which requires a session and never looks at `cs_demo_sid`. So a person with both cookies (tried the demo, then signed up) cannot have one leak into the other, and no request parameter chooses a tenant.

Rejected: gating in the page as a Server Component that calls the session code. It is what the Next guide shows, but it breaks lint block 1 (pages do not import `src/server/**`), which is this repo's frontend/backend separation. Proxy for the redirect plus the API for the truth gives the same result inside the existing layers.

Rejected: gating in a layout (the guide warns layouts do not re-run on navigation).

### 5. No database or no auth configured

Auth is **on** only when all three are set: `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`. Otherwise:

- `GET /api/v1/me` → `{ auth: { enabled: false, methods: [] }, user: null, salon: null }`.
- The three `/api/v1/auth/*` routes → 503 `auth_unavailable`.
- `/login` shows "Sign-in isn't available here yet" and the demo button. `/dashboard` (no cookie) redirects there.
- `/demo`, the intake, marketing pages: unchanged.

The JSON store gets no accounts implementation. Accounts need durable shared storage, which is what the JSON store is not.

### 6. RLS: keep "on, no policies, no grants", enforce tenancy in the server

Policies keyed on `auth.uid()` protect requests that arrive through Supabase's Data API with a user JWT. We closed that door in Phase 3 (schema not exposed, no grants) and it stays closed. Our server connects as the table owner, which bypasses RLS, so such policies would never run: untestable code that looks like protection. 4a therefore keeps the Phase 3 posture, and `auditSecurity` keeps failing the migration if any table in `app` has a policy, a grant or RLS off (the new tables are covered automatically).

Tenant isolation is enforced where the queries are: in 4a-2 every member query takes a `SalonScope` that only the session code can build, and a test matrix proves member A cannot read, patch or delete salon B's rows.

A real second line of defence is possible later: a non-owner runtime role, `FORCE ROW LEVEL SECURITY`, and policies keyed on a per-transaction setting (`set local app.salon_id`). It costs a transaction around every query on the transaction pooler and a rewrite of every repo method. It belongs before the first real salon, not in 4a (Open question 6).

### Threat model (brief)

| Threat | Answer |
| :--- | :--- |
| Stolen or guessed session | 256-bit random token; HttpOnly, SameSite=Lax, Secure cookie; only its SHA-256 in the database; 30-day absolute lifetime; deleted on sign-out; a new token on every sign-in (the old one in that browser is revoked) |
| CSRF on a cookie-authenticated mutation | Every `/api/v1/auth/*` (and later `/api/v1/desk/*`) mutation requires an `Origin` header whose host equals the request's host, plus the existing `application/json` requirement (a cross-site form cannot send it), plus SameSite=Lax |
| Open redirect through `next=` | `safeNextPath`: a same-site path under `/dashboard` only, else `/dashboard` |
| Token leak (logs, referrer, analytics) | Token in the URL fragment; `Referrer-Policy: strict-origin` already global; `/auth/*` added to the analytics private prefixes; the page strips the fragment from the address bar on load |
| Mail scanner consumes the link | GET renders a button; only the POST verifies |
| Email bombing, burning the send quota | Per-email and per-IP fixed-window limits in Postgres before calling Supabase; Supabase's own limits behind them |
| Code brute force | 5 code attempts per email per 15 minutes on our side; Supabase's limits behind it (**needs verification**) |
| Account enumeration | `POST /auth/email` answers the same 200 for any well-formed address |
| Login CSRF (attacker gets the victim signed in to the attacker's account) | Inherent to any emailed link. Reduced by the explicit Continue button and by showing the signed-in email on the desk. Accepted residual risk |
| Cross-tenant read (4a-2) | Scope built only from the session; every query filters on `salon_id`; isolation test matrix |
| Secret or PII in the browser bundle or logs | The browser never talks to Supabase; `check:bundle` gains the new names; the log field set is closed, and no auth event carries an email or id |

Out of the model for 4a: a compromised email inbox (it is the credential), MFA, device management.

## Steps (4a-1)

Work on the current branch `feat/phase-4a-auth`. If `node_modules` is missing, run `npm ci` first. After every step `npm run check` must pass.

1. **Move the demo desk to `/demo`**
   - Files: `git mv "src/app/(default)/dashboard/page.tsx" "src/app/(default)/demo/page.tsx"`; new `src/app/(default)/demo/layout.tsx`; `src/components/Navbar.tsx`; `src/components/marketing/HomeView.tsx`; `src/app/(default)/intake/[slug]/page.tsx`; `src/lib/analytics.ts`; `next.config.ts`; `src/app/sitemap.ts`, `src/app/robots.ts`, `src/app/(default)/layout.tsx`, `src/components/VercelInsights.tsx`, `src/components/LocaleProvider.tsx` (comments only); `tests/unit/analytics.test.ts`; `tests/e2e/analytics-off.spec.ts`, `api.spec.ts`, `intake.spec.ts`, `load-errors.spec.ts`.
   - Change:
     - `demo/layout.tsx`: copy of `dashboard/layout.tsx` with `title: "Groomer Desk (demo)"` and `NOINDEX`.
     - `dashboard/page.tsx` is recreated in step 11; for this step leave a temporary one-line Server Component that calls `redirect("/demo")` from `next/navigation`, so the tree builds. Keep `dashboard/layout.tsx`.
     - Replace every internal `/dashboard` link with `/demo`: `Navbar.tsx:68` (`href` and `match`), `HomeView.tsx:113,219,268`, `intake/[slug]/page.tsx:702,1730`. Element ids stay (`hero-cta-dashboard`, `success-view-dashboard`).
     - `analytics.ts`: `PRIVATE_PREFIXES = ["/dashboard", "/demo", "/auth", "/intake", "/api"]`. `/login` is deliberately not private: its page view (path only, query stripped by the existing rule) is the sign-up funnel number (Open question 8).
     - `next.config.ts` `headers()`: add `{ source: "/demo", headers: NOINDEX_HEADER }`, `{ source: "/login", headers: NOINDEX_HEADER }`, `{ source: "/auth/:path*", headers: NOINDEX_HEADER }`. Keep `/dashboard`.
     - Tests: in `tests/unit/analytics.test.ts` add `/demo`, `/demo?selected=cs-101`, `/auth/confirm` → dropped; `/login?next=%2Fdashboard` → `/login`; `/demos` and `/authors` → kept. In the four e2e specs replace `/dashboard` with `/demo` (including `/demo?selected=…` and the expected URL in `intake.spec.ts:89`); add `/login` to `PAGES` in `analytics-off.spec.ts`.
   - Done when: `npm run check` passes; `npm run test:e2e` passes; `git grep -n '"/dashboard' src` lists only `src/lib/analytics.ts` and `next.config.ts` is the only other file naming the path.

2. **Shared auth constants and the `next` rule**
   - Files: new `src/shared/auth/constants.ts`, `src/shared/auth/next-path.ts`, `tests/unit/shared/next-path.test.ts`.
   - Change:
     - `constants.ts`: `SESSION_COOKIE = "cs_session"`, `LOGIN_NEXT_COOKIE = "cs_login_next"`, `LOGIN_PATH = "/login"`, `AFTER_LOGIN_PATH = "/dashboard"`, `SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000`.
     - `next-path.ts`: `safeNextPath(raw: unknown): string`. Returns `AFTER_LOGIN_PATH` unless `raw` is a string of at most 200 characters that starts with exactly one `/`, contains no `\`, no control character and no `//`, and whose pathname (parsed with `new URL(raw, "http://x.invalid")`, origin must still be `http://x.invalid`) equals `/dashboard` or starts with `/dashboard/`. On success return `pathname + search` (no fragment).
   - Tests: `/dashboard`, `/dashboard?selected=cs-1` → unchanged; `undefined`, `""`, `/`, `/demo`, `/login`, `//evil.test`, `/\evil.test`, `https://evil.test/dashboard`, `/dashboard/../demo` (normalises to `/demo`), `/dashboardx`, a 300-character string, `"/dashboard\n"`, `javascript:alert(1)` → `/dashboard`.
   - Done when: `npx vitest run tests/unit/shared/next-path.test.ts` passes.

3. **Environment**
   - Files: `src/server/config/env.ts`, `tests/unit/server/env.test.ts`, `tests/setup.ts`, `tests/e2e/global-setup.ts`, `scripts/smoke-db.mjs`, `.env.example`, `scripts/check-client-bundle.mjs`.
   - Change:
     - `env.ts`: `supabaseUrl(): string | undefined` and `supabasePublishableKey(): string | undefined` (each `process.env.X || undefined`, read at call time).
     - `tests/setup.ts`: add `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` to the deleted list. `tests/e2e/global-setup.ts` `serverEnv` and `scripts/smoke-db.mjs`: set both to `""` (same reason as the provider keys: a deleted variable can come back from `.env.local`).
     - `.env.example`: an "Accounts (optional)" section. `SUPABASE_URL` (the project URL, `https://<ref>.supabase.co`) and `SUPABASE_PUBLISHABLE_KEY` (the publishable key, or the legacy anon key), both commented out, with the note: sign-in is on only when these two and `DATABASE_URL` are set; production values are entered only in Vercel; the service-role key is **not** used by this phase.
     - `check-client-bundle.mjs`: add `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `app.sessions`, `app.users`, `/auth/v1/` to `FORBIDDEN`.
   - Done when: `npx vitest run tests/unit/server/env.test.ts` passes with a new test "supabase values are undefined when unset or empty, and read at call time"; `npm run check` passes.

4. **Migration**
   - Files: new `supabase/migrations/20261202000100_accounts.sql`.
   - Change, in one file (forward-only, additive; the code deployed today never references these tables):
     1. `app.users`: `id uuid primary key` (the identity provider's user id), `email text not null check (email = lower(email) and length(email) between 3 and 320)`, `created_at timestamptz not null default now()`, `last_sign_in_at timestamptz not null default now()`. `create index users_email on app.users (email);` (not unique: the id is the identity).
     2. `app.sessions`: `id text primary key check (id ~ '^[0-9a-f]{64}$')` (SHA-256 of the cookie token), `user_id uuid not null references app.users(id) on delete cascade`, `created_at timestamptz not null default now()`, `last_seen_at timestamptz not null default now()`, `expires_at timestamptz not null`. Indexes on `(user_id, created_at desc)` and `(expires_at)`.
     3. `app.rate_limits`: `key text primary key check (length(key) <= 100)`, `window_start timestamptz not null`, `count integer not null check (count >= 0)`.
     4. `alter table … enable row level security` on the three tables. No policies.
     5. `revoke all on app.users, app.sessions, app.rate_limits from public, anon, authenticated, service_role;` (the default privileges from the first migration already do this; stated again so the file stands alone).
   - No foreign key to Supabase's `auth.users`: CI's Postgres has no `auth` schema, and the port must stay provider-neutral.
   - Done when: with `npm run db:up`, `npm run db:migrate` prints `applied 20261202000100_accounts.sql`, a second run prints `up to date (2 applied, 0 pending)`, and `npm run db:audit` exits 0.

5. **Identity port and the Supabase adapter**
   - Files: new `src/server/auth/types.ts`, `src/server/auth/supabase/identity.ts`, `tests/helpers/fake-gotrue.ts`, `tests/unit/server/supabase-identity.test.ts`.
   - Change:
     - `types.ts`:
       ```ts
       export interface Identity { subject: string; email: string } // subject: uuid; email: lower-case
       export type EmailProof = { tokenHash: string } | { email: string; code: string };
       export interface IdentityProvider {
         sendSignInEmail(email: string): Promise<void>;
         verifyEmail(proof: EmailProof): Promise<Identity>;
       }
       export class IdentityError extends Error {
         constructor(public kind: "invalid_token" | "rate_limited" | "rejected" | "unavailable") { super(kind); this.name = "IdentityError"; }
       }
       ```
       The message is the kind only: never a provider response body.
     - `identity.ts`: `createSupabaseIdentity({ url, key, fetchImpl = fetch }): IdentityProvider`. It throws at construction unless `url` is `https:` or its host is one of the local names already used in `src/server/repos/postgres/connection-options.ts` (reuse that list; do not add a second copy if it is exported, otherwise export it).
       - `sendSignInEmail`: `POST ${url}/auth/v1/otp`, headers `apikey: key`, `Authorization: Bearer ${key}`, `Content-Type: application/json`, body `{ email, create_user: true }`, `signal: AbortSignal.timeout(8000)`. 2xx → return. 429 → `rate_limited`. Other 4xx → `rejected`. 5xx, timeout or network error → `unavailable`.
       - `verifyEmail`: `POST ${url}/auth/v1/verify`, same headers, body `{ type: "email", token_hash }` or `{ type: "email", email, token }`. 2xx: parse with zod `{ user: { id: uuid, email: string } }` (ignore everything else, including the tokens); return `{ subject: id, email: email.toLowerCase() }`; a 2xx body that does not parse → `unavailable`. 429 → `rate_limited`. Other 4xx → `invalid_token`. 5xx, timeout, network → `unavailable`.
       - **Needs verification** (do this first, record the result under Review notes, and adjust the two calls if they differ): the paths `/auth/v1/otp` and `/auth/v1/verify`, the body field names (`create_user`, `token_hash`, `token`, `type: "email"`), the response shape, the status codes for an expired or reused token and for the send limit, and whether a publishable key (`sb_publishable_…`) is accepted in the `Authorization` header or only in `apikey`. Source: Supabase's Auth REST reference and the current `@supabase/auth-js` source (`signInWithOtp`, `verifyOtp`), read on the web, not installed.
     - `fake-gotrue.ts`: `startFakeGoTrue(): Promise<{ url: string; outbox: { email: string; tokenHash: string; code: string }[]; failNext(kind): void; close(): Promise<void> }>`. A `node:http` server on `127.0.0.1` port 0 that implements exactly those two endpoints the way the verification found them: `/otp` records a random `tokenHash` and 6-digit `code` for the email; `/verify` accepts each once, answers with a user whose `id` is a stable UUID per email, and answers 403 for unknown or reused values. It also serves `GET /__outbox` (JSON) for the browser tests in step 13. No `src` file imports it.
   - Tests (adapter against the fake): send then verify by `tokenHash` returns the identity; verify by email + code works; a second verify of the same token → `IdentityError("invalid_token")`; `failNext("rate")` → `rate_limited`; `failNext("down")` (500) and a closed server → `unavailable`; an `http://example.com` URL throws at construction; the requests carry the `apikey` header and never a cookie.
   - Done when: `npx vitest run tests/unit/server/supabase-identity.test.ts` passes.

6. **Account repo: interface, memory and Postgres implementations, contract test**
   - Files: `src/server/repos/types.ts`, `src/server/repos/memory.ts`, new `src/server/repos/postgres/accounts.ts`, `src/server/repos/postgres/index.ts`; new `tests/unit/server/account-contract.ts`, `tests/unit/server/accounts.test.ts`, `tests/db/postgres-accounts.test.ts`.
   - Change:
     - `types.ts`:
       ```ts
       export interface UserRecord { id: string; email: string }
       export interface AccountRepo {
         /** One transaction: upsert the user (email, last_sign_in_at), delete `replaceSessionId` if given,
          *  insert the session, delete this user's expired sessions and all but the `maxSessions` newest. */
         signIn(input: { user: UserRecord; sessionId: string; expiresAt: Date; replaceSessionId: string | null; maxSessions: number; now: Date }): Promise<void>;
         /** The session's user, or null when the id is unknown or `expires_at <= now`. */
         findSessionUser(sessionId: string, now: Date): Promise<UserRecord | null>;
         /** Sets last_seen_at = now only if it is older than `minIntervalMs` (so most requests write nothing). */
         touchSession(sessionId: string, now: Date, minIntervalMs: number): Promise<void>;
         deleteSession(sessionId: string): Promise<void>;
         /** Fixed window: resets the counter when the window has passed, then increments. Returns the count after this hit. */
         hit(key: string, windowMs: number, now: Date): Promise<number>;
       }
       ```
       `Repos` is unchanged.
     - `memory.ts`: `createMemoryAccounts(): AccountRepo` (Maps; same semantics).
     - `postgres/accounts.ts`: `createPostgresAccounts({ sql }): AccountRepo`. Tagged templates only. `signIn` in `sql.begin`. `hit`: one statement, `insert … on conflict (key) do update set count = case when app.rate_limits.window_start <= ${windowStart} then 1 else app.rate_limits.count + 1 end, window_start = case when app.rate_limits.window_start <= ${windowStart} then ${now} else app.rate_limits.window_start end returning count`, where `windowStart = now - windowMs`. `signIn` also runs `delete from app.rate_limits where window_start < ${now - 24 h}` (cheap housekeeping). Every method runs inside the existing `guard` (reads retry once; writes do not).
     - `postgres/index.ts`: `export const postgresAccounts = (): AccountRepo => createPostgresAccounts({ sql: getSql() });`.
     - `account-contract.ts`: `accountContract(name, makeRepo)`: sign-in creates the user and a findable session; a second sign-in with the same user id and a new email updates the email; `replaceSessionId` removes the old session; an expired session is not found and is deleted by the next `signIn`; with `maxSessions: 2`, three sign-ins leave the two newest; `deleteSession` is idempotent; deleting one user's session leaves another user's; `touchSession` respects the interval; `hit` counts 1, 2, 3 inside a window and returns 1 after it; different keys are independent.
     - `accounts.test.ts` runs the contract for memory. `postgres-accounts.test.ts` (`describeDb`) runs it for Postgres, plus: 20 parallel `hit` calls on one key return the numbers 1 to 20 with no duplicate; deleting an `app.users` row deletes its sessions; no stored `sessions.id` equals a raw token.
   - Done when: `npx vitest run tests/unit/server/accounts.test.ts` passes; with the local database, `npx vitest run tests/db/postgres-accounts.test.ts` passes with 0 skipped.

7. **Session token and request helpers**
   - Files: new `src/server/auth/token.ts`, `src/server/auth/session.ts`; `src/server/http.ts`, `src/server/errors.ts`; `tests/helpers/fake-next-headers.ts` (only if a method is missing); new `tests/unit/server/auth-token.test.ts`; `tests/unit/server/http.test.ts`.
   - Change:
     - `token.ts` (pure, `node:crypto` only): `newSessionToken(): string` = `"v1." + randomBytes(32).toString("base64url")`; `sessionIdOf(token): string | null` = hex SHA-256 of the token if it matches `/^v1\.[A-Za-z0-9_-]{43}$/`, else `null`; `limitKey(kind: "email" | "ip" | "code", value: string): string` = `` `${kind}:${sha256hex(value).slice(0, 40)}` `` (no raw email or IP is ever stored).
     - `session.ts` (first line `import "server-only";`; the third file allowed to import Next, see step 9), exporting one object the services receive, like `visitorSession()`:
       ```ts
       export interface AuthCookies {
         token(): Promise<string | null>;            // cs_session value, or null
         set(token: string, expiresAt: Date): Promise<void>;
         clear(): Promise<void>;
         takeNext(): Promise<string | null>;         // reads and clears cs_login_next
         setNext(path: string): Promise<void>;
         clientIp(): Promise<string>;                // first entry of x-forwarded-for, else "unknown"
       }
       export function authCookies(): AuthCookies
       ```
       `set`: `httpOnly: true`, `sameSite: "lax"`, `path: "/"`, `expires: expiresAt`, `secure` by the same rule as `demo-session.ts:26-27` (`serverEnv.isVercel()` or `x-forwarded-proto === "https"`). `clear` and the clearing half of `takeNext`: `store.set(name, "", { …same flags, maxAge: 0 })` (not `delete`, so the test stand-in needs no new method). `setNext`: same flags, `maxAge: 3600`.
     - `errors.ts`: add `unauthorized = () => new HttpError(401, "unauthorized", "Sign in required")`, `badOrigin = () => new HttpError(403, "bad_origin", "Cross-site request refused")`, `rateLimited = () => new HttpError(429, "rate_limited", "Too many attempts. Try again later.")`, `authUnavailable = () => new HttpError(503, "auth_unavailable", "Sign-in is not available")`, `invalidToken = () => new HttpError(401, "invalid_token", "The sign-in link or code is invalid or has expired")`.
     - `http.ts`: `export function assertSameOrigin(request: Request): void`. Throw `badOrigin()` when: the `Origin` header is missing, is `"null"` or does not parse; or its `host` differs from `request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? new URL(request.url).host`; or a `Sec-Fetch-Site` header is present and is not `same-origin`. (This is the comparison Next applies to Server Actions, `data-security.md:550`.)
   - Tests: token format, `sessionIdOf` rejects wrong prefixes and lengths and never returns the token; `limitKey` is stable and contains no `@`. `assertSameOrigin`: same host passes; other host, missing, `null`, `Sec-Fetch-Site: cross-site` and `same-site` throw 403; `x-forwarded-host` wins over `host`.
   - Done when: `npx vitest run tests/unit/server/auth-token.test.ts tests/unit/server/http.test.ts` passes.

8. **Auth service and container**
   - Files: new `src/server/services/auth.ts`, `tests/unit/server/auth-service.test.ts`; `src/server/container.ts`; `src/shared/schemas/auth.ts` (new), `src/shared/schemas/index.ts`, `src/shared/schemas/common.ts`; `tests/unit/shared/schemas.test.ts`.
   - Change:
     - `schemas/auth.ts`: `EmailSchema = z.string().trim().toLowerCase().max(254)` refined as an email (zod 4's email check); `SignInEmailRequestSchema = z.strictObject({ email: EmailSchema, next: z.string().max(200).optional() })`; `ConfirmRequestSchema = z.union([z.strictObject({ tokenHash: z.string().regex(/^[A-Za-z0-9_-]{16,256}$/) }), z.strictObject({ email: EmailSchema, code: z.string().regex(/^[0-9]{6}$/) })])`. The token pattern is **needs verification** against a real token (step 5's check); widen it if needed. `common.ts`: `BODY_LIMITS.auth = 2_048`.
     - `services/auth.ts`: `createAuthService({ accounts, identity, now }: { accounts: AccountRepo | null; identity: IdentityProvider | null; now: () => Date })`. `enabled = accounts !== null && identity !== null`. Constants: `EMAIL_PER_ADDRESS = 3`, `EMAIL_PER_IP = 10`, `CONFIRM_PER_IP = 20`, `CODE_PER_ADDRESS = 5`, all per `15 * 60_000` ms; `MAX_SESSIONS = 10`; `TOUCH_INTERVAL_MS = 3_600_000`.
       - `status()` → `{ enabled, methods: enabled ? ["email"] : [] }`.
       - `requestEmail(cookies, { email, next })`: not enabled → `authUnavailable()`. `hit(limitKey("ip", await cookies.clientIp()))` and `hit(limitKey("email", email))`; either above its limit → `rateLimited()` (no call to the provider). `identity.sendSignInEmail(email)`; map `rate_limited` → `rateLimited()`, `unavailable` → `serviceUnavailable()`, and **swallow `rejected`** (log `auth.email_rejected`, warn, no fields) so the response does not reveal whether the provider accepted the address. If `safeNextPath(next) !== AFTER_LOGIN_PATH`, `cookies.setNext(safeNextPath(next))`.
       - `confirm(cookies, proof)`: not enabled → `authUnavailable()`. IP limit (`CONFIRM_PER_IP`), and for a code proof the per-address `CODE_PER_ADDRESS` limit; over → `rateLimited()`. `identity.verifyEmail(proof)`; `invalid_token` → `invalidToken()`, `rate_limited` → `rateLimited()`, `unavailable`/`rejected` → `serviceUnavailable()`. Then `token = newSessionToken()`, `expiresAt = now + SESSION_TTL_MS`, `accounts.signIn({ user: { id: identity.subject, email: identity.email }, sessionId: sessionIdOf(token)!, expiresAt, replaceSessionId: sessionIdOf(current cookie) , maxSessions: MAX_SESSIONS, now })`, `cookies.set(token, expiresAt)`, return `{ next: safeNextPath(await cookies.takeNext()) }`. Log `auth.sign_in` (info, no fields).
       - `currentUser(cookies)`: not enabled → `null`. No cookie or malformed → `null`. `findSessionUser`; `null` → `cookies.clear()` and return `null`; else `touchSession(…, TOUCH_INTERVAL_MS)` and return the user.
       - `requireUser(cookies)`: `currentUser` or throw `unauthorized()` (used by 4a-2).
       - `signOut(cookies)`: if the cookie parses, `accounts.deleteSession`; always `cookies.clear()`. Works when not enabled (clears the cookie).
     - `container.ts`: `const supabaseUrl = serverEnv.supabaseUrl(); const supabaseKey = serverEnv.supabasePublishableKey();` `const authOn = usePostgres && Boolean(supabaseUrl) && Boolean(supabaseKey);` `export const authService = createAuthService({ accounts: authOn ? postgresAccounts() : null, identity: authOn ? createSupabaseIdentity({ url: supabaseUrl!, key: supabaseKey! }) : null, now: () => new Date() });`. Update the header comment: the second switch.
   - Tests (memory accounts, a hand-written fake `IdentityProvider`, a fake `AuthCookies` over a Map): happy path by link and by code; the cookie token is not the stored id; signing in again in the same browser deletes the previous session; `next` survives only when it passes `safeNextPath`; the fourth email for one address inside 15 minutes is refused without calling the provider; the sixth code attempt is refused; a `rejected` send still resolves; an expired session returns `null` and clears the cookie; `signOut` deletes the row and clears the cookie, twice in a row without error; with `accounts: null` every mutating method throws `auth_unavailable` and `currentUser` is `null`; no log entry in the run contains `@` (capture with `setLogSink`).
   - Done when: `npx vitest run tests/unit/server/auth-service.test.ts tests/unit/shared/schemas.test.ts` passes.

9. **Lint boundaries**
   - Files: `eslint.config.mjs`, `tests/unit/lint-boundaries.test.ts`.
   - Change:
     - Block 8 (`eslint.config.mjs:350`): add `src/server/auth/session.ts` to the files; update `NEXT.message` to name it.
     - `HANDLER_MESSAGE`, `HANDLER_INTERNALS`, `HANDLER_INTERNALS_RELATIVE`, `NO_DYNAMIC_HANDLER_INTERNALS`: handlers may import `@/server/auth/session` and nothing else under `@/server/auth`. Add `@/server/auth/types`, `@/server/auth/token`, `@/server/auth/supabase`, `@/server/auth/supabase/**` to the group, the same names to the relative regex (`auth/(types|token|supabase(/.*)?)`), and one dynamic-import selector each.
     - `IMPLS`, `IMPLS_RELATIVE`, `NO_DYNAMIC_IMPLS`: add `@/server/auth/supabase`, `@/server/auth/supabase/**` (and the `**/auth/supabase` forms), so only `container.ts` picks the adapter.
     - New block after block 12: `boundary(["src/proxy.ts"], { patterns: [{ regex: "^(?!(next/server|@/shared/auth/constants)$)", message: "src/proxy.ts may import only next/server and @/shared/auth/constants." }], syntax: [NO_USE_CLIENT, { selector: "ImportExpression", message: … }] })`.
     - Probes, must fail: a service importing `@/server/auth/supabase/identity`; a route handler importing `@/server/auth/token`; a route handler importing `../../../../server/auth/supabase/identity`; `src/server/services/zz-probe.ts` importing `next/headers`; `src/proxy.ts` importing `@/server/container`; `src/proxy.ts` reading `process.env.SUPABASE_URL`; `src/components/zz-probe.tsx` importing `@/server/auth/session`; `src/server/auth/supabase/zz-probe.ts` reading `process.env.X`. Must pass: a route handler importing `@/server/auth/session`; `src/server/auth/session.ts` importing `next/headers`; `src/proxy.ts` importing `next/server` and `@/shared/auth/constants`; `src/server/container.ts` importing `@/server/auth/supabase/identity`.
   - Done when: `npx vitest run tests/unit/lint-boundaries.test.ts` passes; `npm run lint` reports 0 errors.

10. **API routes**
    - Files: new `src/app/api/v1/auth/email/route.ts`, `src/app/api/v1/auth/confirm/route.ts`, `src/app/api/v1/auth/logout/route.ts`, `src/app/api/v1/me/route.ts`; `src/shared/api/paths.ts`, `src/shared/api/dto.ts`, `tests/unit/shared/paths.test.ts`, `tests/api/routes.ts`; new `tests/api/auth-off.test.ts`, `tests/db/auth-api.test.ts`.
    - Change:
      - `paths.ts`: `authEmail`, `authConfirm`, `authLogout` under `${API_BASE}/auth/…`, and `me: \`${API_BASE}/me\``.
      - `dto.ts`: `AuthMethod = "email" | "google"`; `MeResponse { auth: { enabled: boolean; methods: AuthMethod[] }; user: { email: string } | null; salon: { slug: string; name: string; role: "owner" | "staff" } | null }` (`salon` is always `null` in 4a-1; the user id is never sent); `ConfirmResponse { ok: true; next: string }`; add `"unauthorized" | "bad_origin" | "rate_limited" | "auth_unavailable" | "invalid_token"` to `ApiErrorCode`.
      - Every route file: `export const dynamic = "force-dynamic";`, body inside `handle(...)`, response through `jsonNoStore`, imports only `@/server/container`, `@/server/http`, `@/server/auth/session`, `@/shared/*`.
        - `POST auth/email`: `assertSameOrigin`; `parseBody(SignInEmailRequestSchema, await readJsonBody(request, BODY_LIMITS.auth))`; `authService.requestEmail(authCookies(), input)`; `{ ok: true }`.
        - `POST auth/confirm`: `assertSameOrigin`; parse `ConfirmRequestSchema`; `{ ok: true, next }`.
        - `POST auth/logout`: `assertSameOrigin`; `readJsonBody` (body `{}`); `authService.signOut(authCookies())`; `{ ok: true }`.
        - `GET me`: `{ auth: authService.status(), user: user ? { email: user.email } : null, salon: null }`.
      - `tests/api/routes.ts`: export the four modules.
      - `auth-off.test.ts` (no database): `GET /me` → 200 with `enabled: false`; the three POSTs → 503 `auth_unavailable` with a same-origin `Origin`, and 403 `bad_origin` without one; a `text/plain` body → 415; `cache-control` is `private, no-store`.
      - `auth-api.test.ts` (`describeDb`; `vi.stubEnv` `DATABASE_URL` = the test database, `SUPABASE_URL` = `startFakeGoTrue().url`, `SUPABASE_PUBLISHABLE_KEY` = `"test-key"`; load routes as `tests/db/api-postgres.test.ts:21-26` does):
        1. `GET /me` → `enabled: true`, `methods: ["email"]`, `user: null`.
        2. `POST /auth/email` → 200; the fake's outbox has one entry; no `Set-Cookie` named `cs_session`.
        3. `POST /auth/confirm { tokenHash }` → 200 `{ ok: true, next: "/dashboard" }`; the `cs_session` set call has `httpOnly: true`, `sameSite: "lax"`, `path: "/"`, an `expires` about 30 days ahead.
        4. `GET /me` as that visitor → `user.email` is the address, `salon: null`; the response has no `id` key.
        5. Replaying the same `tokenHash` as another visitor → 401 `invalid_token`, no cookie.
        6. Confirm by `{ email, code }` works for a second address; a wrong code five times, then the right one → 429.
        7. `next`: `POST /auth/email { email, next: "/dashboard?selected=cs-1" }` then confirm → that path; with `next: "https://evil.test"` → `/dashboard`.
        8. Visitor B (no cookie) and visitor A with a tampered cookie (`v1.` + 43 other characters) → `user: null`; the tampered cookie is cleared.
        9. `POST /auth/logout` as A → 200; `GET /me` as A → `user: null`; `select count(*) from app.sessions` for that user is 0. Logout again → 200.
        10. Every POST without `Origin`, and with `Origin: https://evil.test`, → 403 `bad_origin` and no row written.
        11. The fourth `POST /auth/email` for one address → 429 and the outbox still has three entries for it.
        12. The fake set to fail (500): `POST /auth/email` → 503 `service_unavailable`.
        13. `app.sessions.id` never equals the cookie value; `app.rate_limits.key` contains no `@`.
        14. The demo API still works beside a session: with both cookies, `GET /api/v1/intakes` returns the three sample cards and `GET /me` the user.
    - Done when: `npx vitest run tests/api tests/unit` passes without a database; with the local database `npx vitest run tests/db/auth-api.test.ts` passes with 0 skipped.

11. **Proxy and pages**
    - Files: new `src/proxy.ts`; `src/app/(default)/dashboard/page.tsx` (replace step 1's placeholder); new `src/app/(default)/login/layout.tsx`, `login/page.tsx`, `src/app/(default)/auth/layout.tsx`, `auth/confirm/page.tsx`, `src/components/auth/SignedInPanel.tsx`; `src/components/Navbar.tsx`; `src/lib/i18n.ts`; `src/app/globals.css` (only if an existing class does not fit).
    - Change:
      - `proxy.ts`:
        ```ts
        import { NextResponse, type NextRequest } from "next/server";
        import { LOGIN_PATH, SESSION_COOKIE } from "@/shared/auth/constants";

        // Optimistic check only (cookie present?). /api/v1/me and the desk API verify the session.
        export function proxy(request: NextRequest) {
          if (request.cookies.has(SESSION_COOKIE)) return NextResponse.next();
          const url = request.nextUrl.clone();
          const next = request.nextUrl.pathname + request.nextUrl.search;
          url.pathname = LOGIN_PATH;
          url.search = `?next=${encodeURIComponent(next)}`;
          return NextResponse.redirect(url, 307);
        }

        export const config = { matcher: ["/dashboard/:path*"] };
        ```
        (`proxy.md`: named export `proxy`, constant matcher, `/dashboard/:path*` also matches `/dashboard`.)
      - `login/layout.tsx` and `auth/layout.tsx`: `NOINDEX` with titles "Sign in" and "Finish signing in" (metadata titles stay English, as for the desk).
      - `login/page.tsx` (client; `useSearchParams` inside `<Suspense>`, as the desk does): on mount `GET apiPaths.me`. `auth.enabled === false` → the unavailable panel (`t.auth.unavailableTitle`, `unavailableBody`, button to `/demo`). `user` present → `window.location.replace(safeNextPath(next))`. Otherwise the form: one `type="email"`, `autoComplete="email"`, `inputMode="email"` field with a `<label>`, the submit button, `t.auth.privacyNote`, and `t.auth.demoHint` with a link to `/demo`. Submit → `POST apiPaths.authEmail { email, next }`. On 200 show the "check your email" state with a 6-digit field (`inputMode="numeric"`, `autoComplete="one-time-code"`, `maxLength={6}`) that posts `{ email, code }` to `apiPaths.authConfirm`, and a "use a different email" button. Errors map by `code`: `invalid_body` → `errorEmail`, `rate_limited` → `errorRateLimited`, `invalid_token` → `errorInvalidLink`, anything else → `errorGeneric`, each in an element with `role="alert"`. On a successful confirm → `window.location.assign(body.next)` after passing it through `safeNextPath` again.
      - `auth/confirm/page.tsx` (client): in an effect read `window.location.hash`, parse `token_hash` with `URLSearchParams`, keep it in state, then `history.replaceState(null, "", "/auth/confirm")`. Show `t.auth.confirmTitle`, `confirmBody` and one button; no request is made until it is pressed. Press → `POST apiPaths.authConfirm { tokenHash }` → `window.location.assign(safeNextPath(body.next))`. No token in the fragment, or an error response → `errorInvalidLink` and a link to `/login`.
      - `dashboard/page.tsx` (client): `GET apiPaths.me`. Loading → `t.auth.checking`. Request failed → the existing `t.demo.loadError` and `t.demo.retry`. `user === null` → `window.location.replace("/login?next=" + encodeURIComponent(pathname + search))` (covers an expired or revoked session, where the cookie is present but invalid; no loop, because `/login` is not behind the proxy). `user` present → `<SignedInPanel email={user.email} />`.
      - `SignedInPanel.tsx`: `t.auth.signedInAs` with the email, `t.auth.noSalonTitle`, `t.auth.noSalonBody`, a button to `/demo` (`t.auth.tryDemo`), and `t.auth.signOut` → `POST apiPaths.authLogout {}` → `window.location.assign("/login")`. 4a-2 renders the member desk here instead when `salon` is set.
      - `Navbar.tsx`: add a text link `t.nav.signIn` → `/login` in `header-controls`, before the "Try intake" button (id `nav-sign-in`). It is static: the navbar does not fetch `/me`, so marketing pages make no extra request; `/login` forwards a signed-in user to the desk. Not shown on the white-label intake header.
      - `i18n.ts`: add `nav.signIn` and an `auth` block to `UIStrings` and to all four locales, exactly as in "Data, API & i18n changes".
    - Done when: `npm run check` passes; with `npm run dev` and no auth variables: `/dashboard` answers 307 to `/login?next=%2Fdashboard` (`curl -sI`), `/login` shows the unavailable panel in each of the four languages, `/demo` works.

12. **Email templates (files for the owner to paste)**
    - Files: new `supabase/templates/magic-link.html`, `supabase/templates/confirm-signup.html`, `supabase/templates/README.md`.
    - Change: two near-identical HTML emails, plain styles, no images, no tracking. Subject (in the README, the owner types it into the dashboard): `Your CoatShield sign-in link / 登录链接 / ログインリンク / 로그인 링크`. Body, four short blocks in the order en, zh, ja, ko, each "Sign in to CoatShield" + a link + "Or enter this code: {{ .Token }}" + "If you didn't ask for this, ignore this email." The link in every block is exactly `{{ .SiteURL }}/auth/confirm#token_hash={{ .TokenHash }}`. The README says where to paste them and that both templates are needed (from memory, a first-time address receives the "Confirm signup" template and a returning one the "Magic Link" template; **needs verification**, as are the variable names `.SiteURL`, `.TokenHash`, `.Token`).
    - Done when: both files contain the link string above once per language block and `{{ .Token }}`; `git grep -n "ConfirmationURL" supabase/templates` returns nothing (that variable would sign in on GET).

13. **Browser tests**
    - Files: `tests/e2e/auth-off.spec.ts` (new, runs in the existing suite); new `playwright.auth.config.ts`, `tests/e2e-auth/global-setup.ts`, `tests/e2e-auth/sign-in.spec.ts`; `package.json` (`"test:e2e:auth": "playwright test -c playwright.auth.config.ts"`); `tests/e2e/global-setup.ts` (export the pieces the second setup reuses, no behaviour change).
    - Change:
      - `auth-off.spec.ts` (JSON store, no auth): `request.get("/dashboard", { maxRedirects: 0 })` → 307 with `location` ending `/login?next=%2Fdashboard`; `/dashboard?selected=cs-101` keeps the query inside `next`; the login page shows the unavailable title and its button opens `/demo` with the three sample cards; `/demo`, `/login`, `/auth/confirm` and the `/dashboard` redirect all carry `x-robots-tag: noindex, nofollow`; `GET /api/v1/me` → `enabled: false`; the navbar's `#nav-sign-in` goes to `/login`.
      - `playwright.auth.config.ts`: `testDir: "tests/e2e-auth"`, port 3101, the same `--host-resolver-rules` launch argument, one worker.
      - `tests/e2e-auth/global-setup.ts`: requires `TEST_DATABASE_URL` and validates it with `scripts/lib/test-database.mjs` (local host, name ends `_test`), exactly as `scripts/smoke-db.mjs:28-35` does; runs the migration runner and the demo seed against it; starts `startFakeGoTrue()`; starts `next start -p 3101` with `DATABASE_URL` = that URL, `SUPABASE_URL` = the fake's URL, `SUPABASE_PUBLISHABLE_KEY=test-key`, `AI_PROVIDER=demo`, provider keys and `VERCEL_ENV` blank; writes the fake's URL to an env var the spec reads; refuses to run unless `/api/v1/me` reports `enabled: true` and `/api/v1/salon` reports demo mode; tears everything down.
      - `sign-in.spec.ts`:
        1. `/dashboard` → lands on `/login?next=%2Fdashboard`; type an email; the "check your email" state appears; read `tokenHash` from the fake's `/__outbox`; open `/auth/confirm#token_hash=…`; the address bar no longer shows the fragment; **no** `POST` to `/api/v1/auth/confirm` has happened yet; press Continue; the URL is `/dashboard`; the page shows the email and the no-salon title.
        2. The context's `cs_session` cookie is `httpOnly`, `sameSite: "Lax"`, and expires 29 to 31 days ahead.
        3. Reload: still signed in. A second browser context opening `/dashboard` is sent to `/login`.
        4. Sign in by typing the 6-digit code instead of opening the link.
        5. Sign out → `/login`; `/dashboard` → `/login` again; the cookie is gone.
        6. Opening a used link → the invalid-link message and a link to `/login`.
        7. `/login?next=https://evil.test` then signing in → ends on `/dashboard` on the app's own origin.
        8. With a session cookie that is well-formed but unknown (set by hand), `/dashboard` loads its shell and then goes to `/login`.
        9. Signed in, `/intake/kumo-atelier` and `/demo` behave as for an anonymous visitor (three sample cards).
        10. A page `fetch` from another origin cannot sign out: `request.post("/api/v1/auth/logout", { headers: { origin: "https://evil.test" } })` with the session cookie → 403, and `/api/v1/me` still returns the user.
    - Done when: `npm run test:e2e` passes; with the local database up, `npm run build && npm run test:e2e:auth` passes.

14. **CI**
    - Files: `.github/workflows/ci.yml`.
    - Change: in job `e2e` add the same `services: postgres` block and `TEST_DATABASE_URL` env as job `check` (`ci.yml:24-37`), and after `npm run test:e2e` add `- run: npm run test:e2e:auth`. Job `check` needs no change (the new `tests/db` files run under `REQUIRE_DB_TESTS=1`; `Migrate (again, nothing pending)` now reports 2 applied).
    - Done when: the pull request's run is green; `gh run view --log` shows `tests/db/auth-api.test.ts` and `tests/db/postgres-accounts.test.ts` passed (not skipped) and the `sign-in.spec.ts` tests passed.

15. **Documentation**
    - Files: `README.md`, `docs/plans/2026-12-01-product-roadmap.md` (Phase 4 row: one line pointing here), `docs/07-handoff-roadmap-and-next-steps.md` (only if it still says the desk is at `/dashboard`).
    - Change: README: the routes table (`/demo` public sandbox desk, `/dashboard` signed-in desk, `/login`, `/auth/confirm`); an "Accounts" section: the three variables that switch sign-in on, what happens without them, where sessions live, how to end a user's sessions (`delete from app.sessions where user_id = …`, run in the Supabase SQL editor by the owner), that deleting a user in Supabase does not end a session, the layer rows `src/server/auth/**` and `src/proxy.ts`, and `npm run test:e2e:auth`.
    - Done when: `git grep -n "/demo" README.md` and `git grep -n "SUPABASE_PUBLISHABLE_KEY" README.md` each return at least one line.

16. **Full verification**
    - Run the Verification section. Record under "Review notes": command summaries, the outcome of every **needs verification** item the implementer can check (step 5's endpoint check first), and the list left for the owner.

## Data, API & i18n changes

**Storage** (migration `20261202000100_accounts.sql`, additive): `app.users`, `app.sessions`, `app.rate_limits`. RLS on, no policies, no grants. Nothing existing changes. 4a-2 adds `app.salon_members`.

**Cookies**

| Name | Set by | Flags | Lifetime | Holds |
| :--- | :--- | :--- | :--- | :--- |
| `cs_session` | `POST /api/v1/auth/confirm` | HttpOnly, SameSite=Lax, Secure (on Vercel/https), Path=/ | 30 days, absolute | `v1.<43 random characters>`; the database stores its SHA-256 |
| `cs_login_next` | `POST /api/v1/auth/email`, only when `next` is not the default | same | 1 hour | a validated path under `/dashboard` |
| `cs_demo_sid` | unchanged | unchanged | 24 hours | the sandbox id |

**API**

| Route | Request | 200 | Errors |
| :--- | :--- | :--- | :--- |
| `POST /api/v1/auth/email` | `{ email, next? }`, same-origin, JSON | `{ ok: true }` (same for any well-formed address) | 400 `invalid_body`, 403 `bad_origin`, 415, 429 `rate_limited`, 503 `auth_unavailable` / `service_unavailable` |
| `POST /api/v1/auth/confirm` | `{ email, code }` (round 1: the `{ tokenHash }` form was removed) | `{ ok: true, next }` + `cs_session` | 400, 401 `invalid_token`, 403, 429, 503 |
| `POST /api/v1/auth/logout` | `{}` | `{ ok: true }`, cookie cleared; idempotent | 403 `bad_origin` |
| `GET /api/v1/me` | none | `MeResponse` | 503 `service_unavailable` (database down) |

Existing routes are unchanged. The deprecated `/api/*` aliases (`next.config.ts:21-30`) are left alone.

**Pages**: `/demo` (moved desk), `/dashboard` (gate), `/login`, `/auth/confirm`. All four `noindex` by metadata and header. Sitemap unchanged. Analytics: `/demo`, `/dashboard`, `/auth/*` report nothing; `/login` reports its path only.

**Env vars**

| Name | Read by | Where the owner sets it | Secret? | `NEXT_PUBLIC_`? |
| :--- | :--- | :--- | :--- | :--- |
| `SUPABASE_URL` | `env.ts` only | Vercel → Production | No (it is in every Supabase client app) | Would be safe, but not prefixed: the browser never calls Supabase, and `check:bundle` fails if the name reaches the bundle |
| `SUPABASE_PUBLISHABLE_KEY` | `env.ts` only | Vercel → Production | No by design (publishable / anon key); still entered by the owner, not the implementer | Same as above |
| `SUPABASE_SERVICE_ROLE_KEY` | not read in 4a | not needed until 3b | **Yes** | **Never** |
| `AUTH_GOOGLE` (4a-2) | `env.ts` | Vercel → Production, value `1` | No | No |
| Google client id and secret (4a-2) | never by our code | Supabase dashboard → Providers → Google only | Secret: yes | Never |
| `TEST_DATABASE_URL` | tests, `test:e2e:auth` | `.env.test.local`, CI file | No | No |

There is no `AUTH_SECRET`: sessions are random tokens looked up in the database, nothing is signed. GitHub needs no new secret.

**i18n** (`src/lib/i18n.ts`; `UIStrings.nav.signIn` and a new `UIStrings.auth`):

| Key | en | zh | ja | ko |
| :--- | :--- | :--- | :--- | :--- |
| `nav.signIn` | Sign in | 登录 | ログイン | 로그인 |
| `auth.loginTitle` | Sign in to your salon desk | 登录您的门店工作台 | サロンデスクにログイン | 살롱 데스크 로그인 |
| `auth.loginSubtitle` | Enter your work email. We'll send a sign-in link and a 6-digit code. No password needed. | 输入您的工作邮箱，我们会发送登录链接和 6 位验证码，无需密码。 | 仕事用のメールアドレスを入力してください。ログインリンクと6桁のコードをお送りします。パスワードは不要です。 | 업무용 이메일을 입력하세요. 로그인 링크와 6자리 코드를 보내드립니다. 비밀번호는 필요 없습니다. |
| `auth.emailLabel` | Email | 邮箱 | メールアドレス | 이메일 |
| `auth.sendLink` | Email me a sign-in link | 发送登录链接 | ログインリンクを送信 | 로그인 링크 보내기 |
| `auth.sending` | Sending… | 发送中… | 送信中… | 보내는 중… |
| `auth.sentTitle` | Check your email | 请查收邮件 | メールをご確認ください | 이메일을 확인하세요 |
| `auth.sentBody` | If the address is valid, a sign-in email is on its way. Open the link in it, or enter the 6-digit code here. Both expire after a short time. | 如果邮箱有效，登录邮件已在发送途中。请打开邮件中的链接，或在此输入 6 位验证码。两者都会在短时间后失效。 | アドレスが有効であれば、ログイン用のメールをお送りしました。メール内のリンクを開くか、6桁のコードをここに入力してください。どちらも短時間で無効になります。 | 주소가 유효하면 로그인 이메일이 발송됩니다. 이메일의 링크를 열거나 6자리 코드를 여기에 입력하세요. 둘 다 잠시 후 만료됩니다. |
| `auth.codeLabel` | 6-digit code | 6 位验证码 | 6桁のコード | 6자리 코드 |
| `auth.verifyCode` | Verify and sign in | 验证并登录 | 確認してログイン | 확인 후 로그인 |
| `auth.useDifferentEmail` | Use a different email | 换一个邮箱 | 別のメールアドレスを使う | 다른 이메일 사용 |
| `auth.confirmTitle` | Finish signing in | 完成登录 | ログインを完了 | 로그인 완료 |
| `auth.confirmBody` | Press the button to sign in on this device. | 点击按钮，在此设备上登录。 | ボタンを押して、この端末でログインします。 | 버튼을 눌러 이 기기에서 로그인하세요. |
| `auth.confirmButton` | Continue | 继续 | 続ける | 계속 |
| `auth.errorInvalidLink` | This sign-in link or code is invalid or has expired. Please request a new one. | 此登录链接或验证码无效或已过期，请重新获取。 | このログインリンクまたはコードは無効か、有効期限が切れています。もう一度リクエストしてください。 | 로그인 링크 또는 코드가 잘못되었거나 만료되었습니다. 다시 요청해 주세요. |
| `auth.errorRateLimited` | Too many attempts. Please wait a few minutes and try again. | 尝试次数过多，请几分钟后再试。 | 試行回数が多すぎます。数分後にもう一度お試しください。 | 시도 횟수가 너무 많습니다. 몇 분 후 다시 시도해 주세요. |
| `auth.errorEmail` | Enter a valid email address. | 请输入有效的邮箱地址。 | 有効なメールアドレスを入力してください。 | 올바른 이메일 주소를 입력하세요. |
| `auth.errorGeneric` | Something went wrong. Please try again. | 出了点问题，请重试。 | 問題が発生しました。もう一度お試しください。 | 문제가 발생했습니다. 다시 시도해 주세요. |
| `auth.unavailableTitle` | Sign-in isn't available here yet | 此环境暂未开放登录 | ここではまだログインできません | 아직 로그인을 사용할 수 없습니다 |
| `auth.unavailableBody` | Salon accounts are not switched on in this environment. You can still try the demo desk. | 此环境尚未开启门店账号，您仍可体验演示工作台。 | この環境ではサロンアカウントが有効になっていません。デモデスクはお試しいただけます。 | 이 환경에서는 살롱 계정이 아직 활성화되지 않았습니다. 데모 데스크는 체험하실 수 있습니다. |
| `auth.tryDemo` | Open the demo desk | 打开演示工作台 | デモデスクを開く | 데모 데스크 열기 |
| `auth.demoHint` | Just looking? The demo needs no account. | 只是想看看？演示无需账号。 | まずは見てみたい方へ：デモはアカウント不要です。 | 둘러보기만 하시나요? 데모는 계정 없이 이용할 수 있습니다. |
| `auth.privacyNote` | We use your email only to sign you in and to contact you about your salon account. | 您的邮箱仅用于登录以及就门店账号与您联系。 | メールアドレスは、ログインとサロンアカウントに関するご連絡にのみ使用します。 | 이메일은 로그인과 살롱 계정 관련 안내에만 사용됩니다. |
| `auth.signedInAs` | Signed in as | 已登录： | ログイン中： | 로그인 계정: |
| `auth.signOut` | Sign out | 退出登录 | ログアウト | 로그아웃 |
| `auth.noSalonTitle` | Your salon isn't set up yet | 您的门店尚未开通 | サロンの設定がまだ完了していません | 살롱이 아직 설정되지 않았습니다 |
| `auth.noSalonBody` | You're signed in, but this account isn't linked to a salon yet. Salon setup is opening soon. Until then, the demo desk shows how the Groomer Desk works. | 您已登录，但此账号尚未关联门店。门店开通功能即将上线，在此之前可以通过演示工作台了解美容师工作台。 | ログイン済みですが、このアカウントはまだサロンに紐づいていません。サロン設定はまもなく公開予定です。それまではデモデスクで機能をご確認いただけます。 | 로그인되었지만 이 계정은 아직 살롱에 연결되어 있지 않습니다. 살롱 설정 기능이 곧 열립니다. 그동안 데모 데스크에서 기능을 살펴보세요. |
| `auth.checking` | Checking your session… | 正在检查登录状态… | ログイン状態を確認中… | 로그인 상태 확인 중… |

`auth.signedInAs` is followed by the email in its own element (no string interpolation). The zh, ja and ko strings are the planner's; a native read-through is listed under Open question 10. The email body's four-language text is in step 12.

## Security & privacy

- **Authentication of API routes.** `/api/v1/me` and (4a-2) `/api/v1/desk/*` resolve the user from `cs_session` through `authService`, never from a parameter. The demo routes ignore `cs_session`. Proxy is a convenience redirect only.
- **CSRF, open redirect, token handling, rate limits, enumeration**: see the threat model. Each row has a test in steps 2, 7, 8, 10 or 13.
- **Tenant isolation.** 4a-1 has no tenant data behind a login (every user gets `salon: null`). 4a-2 adds it with the isolation matrix; RLS posture and reasoning are in Approach 6.
- **PII.** New personal data: the email address of anyone who signs in, in Supabase's `auth.users` and in `app.users`. Not stored: IP addresses and emails in `app.rate_limits` (hashed keys, rows deleted after a day), user agents, the Supabase tokens. Not logged: the log field set has no place for an email, token or id; step 8 tests that no log line contains `@`. The login page states what the email is used for. There is still no privacy policy page (Phase 5); see Open question 9.
- **Secrets.** No new secret is required by 4a-1. The two Supabase values are public by design but are still entered by the owner in Vercel. `check:bundle` fails if their names, the auth endpoints or the new table names reach the browser bundle. The implementer and the orchestrator are given no production value.
- **Supabase project.** The Data API's exposed schemas do not change (`app` stays unexposed). The GitHub integration's "Deploy to production" stays off; migrations run only through `db-migrate`.
- **Free plan.** Real email addresses now sit in a database with no backups and a project that pauses when idle (both **needs verification**, as in the Phase 3 plan). Acceptable while the only accounts are the owner's and early testers'; Pro before the first real salon remains the rule.

## Verification

- `npm run check` passes with no database (database suites skipped) and with the local one (0 skipped).
- `npm run test:e2e` passes (JSON store, auth off). With the local database: `npm run build && npm run test:e2e:auth` passes.
- CI is green on the pull request, with the database and browser auth tests shown as passed.
- Manual, local, no auth variables: `/` → "Groomer Desk" opens `/demo`; submit the sample intake → "view in dashboard" opens `/demo?selected=…` with the card; `/dashboard` → `/login` → the unavailable panel → `/demo`.
- Manual, production, after the owner actions:
  1. `curl -sI https://coatshield.vercel.app/dashboard` → 307, `location: /login?next=%2Fdashboard`, `x-robots-tag: noindex, nofollow`.
  2. `curl -s https://coatshield.vercel.app/api/v1/me` → `"enabled":true`.
  3. The owner signs in with their own address by link, then signs out, then signs in by code on a phone.
  4. In Vercel → Logs, the confirm request shows path `/api/v1/auth/confirm` and no token anywhere; in Vercel Web Analytics there is no `/auth/confirm`, `/demo` or `/dashboard` page view, and `/login` appears without a query string.
  5. `curl -s -X POST https://coatshield.vercel.app/api/v1/auth/logout -H "content-type: application/json" -d "{}"` → 403 `bad_origin`.
  6. **Needs verification** on Vercel: that the `Host` / `x-forwarded-host` the handler sees equals the browser's origin host (check 3 passing proves it), and that `x-forwarded-for` cannot be set by the client (send a forged header and confirm the limit still triggers).

## Owner actions

Nothing below is done by the implementer or the orchestrator. Do not paste any value into chat, an issue or a file in the repo.

**For 4a-1**

1. Decide the Open questions (defaults apply if no answer).
2. Supabase → Authentication → URL Configuration: **Site URL** = `https://coatshield.vercel.app` (the email link is built from it).
3. Supabase → Authentication → Sign In / Providers → Email: enabled; "Allow new users to sign up" on; email OTP length 6; OTP expiry 15 to 60 minutes (**needs verification**: where these settings are and their defaults).
4. **First (round 1):** a custom SMTP sender in Supabase → Authentication → Emails → SMTP Settings, or a paid plan. Supabase stopped template editing for Free projects created on or after 3 June 2026 that use the built-in sender, and the default template's link does not work with this sign-in (Open question 2). Turn the SMTP provider's click tracking off (a tracking redirect can drop the link's fragment). Then, Supabase → Authentication → Emails → Templates: paste `supabase/templates/magic-link.html` into **Magic Link** and `supabase/templates/confirm-signup.html` into **Confirm signup**, with the subject from `supabase/templates/README.md`.
5. Supabase → Project Settings → Data API: confirm "Exposed schemas" still does not contain `app`. Supabase → Integrations → GitHub: confirm "Deploy to production" is still off.
6. Vercel → Project → Settings → Environment Variables, **Production**: `SUPABASE_URL` (Project URL) and `SUPABASE_PUBLISHABLE_KEY` (Project Settings → API keys → the publishable key; never the secret / service-role key).
7. (Answered in Review notes: the built-in sender sends 2 emails an hour, only to team addresses, and on this project cannot use our templates.)
8. Rollout, in this order: merge the pull request → GitHub → Actions → **DB migrate** on `main`, target `production`, confirm `migrate` → `npx vercel deploy --prod` (sign-in still off) → actions 2 to 4 → set the two variables (action 6) and redeploy → run the production checks in Verification with a real email, for a first-time and a returning address. Deploying before the variables are set is safe: the site runs with sign-in off. Do not set the variables before action 4 is done.
9. Before inviting anyone outside your team (not needed to ship 4a-1): a sending domain and a custom SMTP sender in Supabase → Authentication → SMTP (for example Resend's free tier; its limits and its requirement for a verified domain are **needs verification**). This is a purchase (the domain) and a new third party that receives email addresses: Open questions 2 and 3.
10. Rollback: redeploy the previous production deployment in Vercel. The three new tables are harmless to old code and are left in place.

**For 4a-2 (later)**

11. Google Cloud Console: create a project, configure the OAuth consent screen (external, scopes `email`, `profile`, `openid`), create an OAuth client of type "Web application" with authorised redirect URI `https://<project-ref>.supabase.co/auth/v1/callback`. Paste the client id and secret into Supabase → Authentication → Providers → Google only. (**Needs verification**: whether the consent screen needs Google's verification for these scopes, and that it will show the `supabase.co` domain unless a custom auth domain is bought.)
12. Supabase → Authentication → URL Configuration → Redirect URLs: add `https://coatshield.vercel.app/auth/callback`.
13. Vercel: `AUTH_GOOGLE=1` (Production). Run **DB migrate** before deploying 4a-2 (it adds `app.salon_members`).

## Out of scope

- Onboarding, claiming a slug, slug-driven intake and header, unknown slug → 404, inviting staff (4b).
- `salon_members`, the member desk and its API, Google sign-in (4a-2, outlined below).
- A runtime database role with forced RLS; `verify-full` TLS (Open question 6).
- A privacy policy page, account deletion and export (Phase 5).
- Password sign-in, MFA, "sign out everywhere" UI, an admin page.
- General rate limiting of the demo and AI routes (Phase 7). Only the auth routes are limited here.
- CAPTCHA on the login form (a new third party).
- Removing the deprecated `/api/*` aliases; file storage (3b).
- Locale-prefixed login URLs: `/login` uses the stored language choice, like the desk.

## Open questions

Owner decisions first; each has the default this plan uses.

1. **Auth provider.** Supabase Auth, or Clerk (a second vendor that receives users' emails, with a bill later). **Default: Supabase Auth**, behind a port so the choice can be revisited.
2. **Email delivery.** **Reopened in review round 1:** default (a), Supabase's built-in sender, cannot work on this project. Free projects created on or after 3 June 2026 cannot edit templates while using it, and its default link does not reach our `/auth/confirm`. Choices: (a') a custom SMTP sender without a domain, if the provider allows sending to your own address only (for example Resend's test sender; **needs verification**), which is enough for the owner-only 4a-1 check but adds a processor that receives email addresses; (b) buy a domain and add a custom SMTP sender (a purchase and a new processor); (c) Supabase Pro now, which allows template editing (built-in sender limits still apply); (d) ship 4a-1 with sign-in off in production and turn it on with 4a-2's Google sign-in. **No default: owner decision before sign-in is turned on in production.** The code does not depend on the choice.
3. **Domain.** Roadmap decision 6 kept `coatshield.vercel.app`. A custom sender (2b) needs a domain you control. **Default: no purchase in 4a.**
4. **Google sign-in timing.** In 4a-2 behind `AUTH_GOOGLE`, or dropped until a salon asks. **Default: 4a-2**, and it becomes the practical way in for outsiders if question 2 stays at (a).
5. **Supabase plan.** Sign-in stores real email addresses on the Free plan (no backups, pauses when idle). **Default: stay on Free through 4a; Pro before the first real salon**, as already decided.
6. **Second line of defence in the database.** A non-owner runtime role with forced RLS keyed on a per-transaction salon setting. **Default: not in 4a; plan it with 4b, before real salon data.** 4a keeps RLS on with no policies and no grants.
7. **Session length.** 30 days absolute, no idle timeout (a salon tablet stays signed in for a month). **Default: as stated.** Alternative: 7 days idle.
8. **Analytics on `/login`.** Report its page view (path only, no query) so the sign-up funnel is measurable, or treat it as private like the desk. **Default: report it.** `/demo`, `/dashboard` and `/auth/*` report nothing.
9. **Collecting emails before a privacy policy exists.** **Default: ship with the one-line purpose note on the login page; the policy page stays in Phase 5.** Alternative: hold sign-in off in production (do not set the two variables) until Phase 5.
10. **Translations.** The zh, ja and ko strings and the email text were written by the planner. **Default: ship them; a native read-through before the first real salon.**

Implementation defaults (no owner decision needed unless you disagree):

11. Sign-in email carries a link and a 6-digit code. Alternative: link only.
12. One salon per user in 4a-2 (unique `user_id` in `salon_members`); relaxed later if a groomer works at two salons.
13. Open sign-up: any address can create an account; an account without a salon sees only the no-salon page.
14. `/dashboard` for an old bookmark goes to `/login`, not straight to `/demo`.

## Phase 4a-2 outline: memberships, member desk, Google

Own plan, own branch (`feat/phase-4a2-members`), after 4a-1 is live. About 5 working days.

**Design**

- Migration `app.salon_members`: `salon_id uuid not null references app.salons(id) on delete cascade`, `user_id uuid not null references app.users(id) on delete cascade`, `role text not null check (role in ('owner','staff'))`, `created_at timestamptz not null default now()`, `primary key (salon_id, user_id)`, `unique (user_id)`. RLS on, no policies, no grants. Additive.
- `AccountRepo.findSessionUser` becomes `findSessionContext`: one query joining the membership and the salon, returning `{ user, membership: { salonId, slug, name, role } | null }`. `GET /api/v1/me` fills `salon`.
- A `SalonScope { salonId: string }` type, constructible only in `services/auth.ts` (`requireMember(cookies)` → 401 without a session, 403 `no_salon` without a membership). New repo interfaces `DeskIntakeRepo` (`list`, `update`, `remove`) and `DeskSalonRepo` (`get`, `updatePolicy`) that take a `SalonScope` and touch only rows with that `salon_id` and `sandbox_id is null`. Memory and Postgres implementations, shared contract test. The demo repos and the `{ sandboxId }` scopes are not modified.
- API, all requiring a session, all mutations with `assertSameOrigin`: `GET /api/v1/desk/intakes`, `PATCH` and `DELETE /api/v1/desk/intakes/[id]`, `GET` and `PUT /api/v1/desk/salon`. Same DTOs as the demo routes. A card id from another salon answers 404, exactly like an unknown id.
- UI: the desk's body is extracted from `src/app/(default)/demo/page.tsx` into `src/components/desk/DeskView.tsx`, parametrised by an API path set and a `mode` (`demo` shows the demo banner; `salon` shows the salon name, the signed-in email and Sign out). `/demo` and `/dashboard` both render it. New strings in four languages for the empty queue ("No check-ins yet") and the `no_salon` state.
- Until 4b's onboarding exists, a membership is created by a script, `scripts/db/grant-member.ts` (`--email`, `--salon-slug`, `--role`), run against production only through a new input on the `db-migrate` workflow. It lets the owner verify the member desk in production on a non-demo test salon. The intake form still writes only to the demo sandbox until 4b.
- Google: `GET /api/v1/auth/google/start?next=` (enabled only when `AUTH_GOOGLE=1`) creates a PKCE verifier, stores it with the validated `next` in an HttpOnly cookie for 10 minutes, and redirects to Supabase's authorize endpoint; `GET /auth/callback?code=` (a route handler) exchanges the code through the `IdentityProvider` port (`startOAuth`, `finishOAuth`), requires a verified email, creates the session exactly as `confirm` does, and redirects to `safeNextPath`. Endpoints and parameters are **needs verification**. `me.auth.methods` gains `"google"` and the login page shows the button.

**Tests**

- Isolation matrix (`tests/db`): two salons, a member of each, a signed-in user with no salon, an anonymous visitor, a demo visitor. For every desk route and method: A never sees or changes B's card (404), the no-salon user gets 403, anonymous gets 401, a demo cookie alone gets 401, and a demo sandbox row is never returned by the desk API nor a salon row by the demo API.
- Removing a membership row takes effect on the next request (no cached scope).
- `auditSecurity` still passes; CSRF probes on every desk mutation.
- Browser: sign in as a member in the `e2e-auth` suite and approve a seeded card; Google start and callback against an extended fake.

**Steps (outline)**: migration and repo change with contract tests → `requireMember` and `SalonScope` → desk repos → desk routes and handler tests → `DeskView` extraction → `grant-member` script and workflow input → Google routes and adapter methods → browser tests, CI, README → owner actions 11 to 13 and a production check with a test salon.

## Review notes

_Implementer, 2026-12-02._

**Step 5: Supabase Auth endpoints.** Checked against `supabase/auth` (`internal/api/otp.go`, `verify.go`, `openapi.yaml`), `supabase/auth-js` (`GoTrueClient.ts`, `lib/fetch.ts`), and Supabase's docs (passwordless email, email templates, API keys, rate limits, SMTP):

- `POST /auth/v1/otp` with `{ email, create_user }` answers 200, and 429 when rate limited. `POST /auth/v1/verify` takes `{ type: "email", token_hash }` (nothing else may accompany a token hash) or `{ type: "email", email, token }`, and answers 200 with `user` at the top level next to the session fields. An invalid, used or expired token gets **403**. All of these match the plan, and the adapter maps any other 4xx to `invalid_token`.
- **Changed from the plan:** the key is sent in the `apikey` header **only**, not also as `Authorization: Bearer`. The API keys docs say publishable and secret keys go in `apikey` because they are not JWTs.
- Not confirmed from source:
  - the exact error-code strings, which we do not rely on;
  - the token-hash format (`crypto/token.go` was unreachable). Moot after round 1: the link no longer uses it.
- Email: template variables `{{ .SiteURL }}`, `{{ .TokenHash }}`, `{{ .Token }}`, `{{ .Email }}` are confirmed (`.Email` added in round 1).
  - Which template a brand-new address gets is not confirmed. Both templates carry the same link and code.
  - The built-in sender is **confirmed**: 2 emails per hour, and it "will refuse to deliver messages to addresses that are not part of the project's team". 4a-1 in production lets only team members sign in (Open questions 2 and 4).
  - OTP expiry: the docs say the default is 1 hour.

**Deviations.**

- **Step 5:** `identity.ts` keeps its own three-name loopback list instead of importing `connection-options.ts`. Lint block 7 forbids `src/server/**` outside the repos from importing `repos/postgres/**`.
- **Step 7:** `limitKey` also takes `"confirm"` (the per-IP confirm counter has its own key, so it does not share the email-send counter).
- **Step 8:** a malformed `SUPABASE_URL` logs `auth.config_invalid` and leaves sign-in off. It no longer throws when the container loads, which would break every API route, demo included.
- **Step 13:** the server start in `tests/e2e/global-setup.ts` moved to `tests/e2e/server.ts`, shared with `tests/e2e-auth/global-setup.ts`, with no behaviour change. The auth setup runs `scripts/db/migrate.ts` and `seed-demo.ts` as child processes (`tsx`), so it does not import the Vitest-only `tests/db` modules. Each browser test sets its own `x-forwarded-for`, so per-IP limits never couple tests or retries.
- **Step 12:** the README in `supabase/templates/` names `ConfirmationURL` once, to forbid it. The HTML files contain no such link.

**Verification so far (local, Windows, no database: Docker Desktop is broken on this machine and WSL has no Postgres).**

- `npm run lint`: 0 errors. The 10 warnings are the existing `<img>` ones.
- `npm run typecheck`: clean.
- `npm run test`: 532 passed, 73 skipped (the database suites).
- `npm run build` and `npm run check:bundle`: clean (27 files).
- `npm run test:e2e`: 29 passed, including the new `auth-off.spec.ts`. That spec covers:
  - `/dashboard` → 307 `/login?next=%2Fdashboard`, query kept, `x-robots-tag` on the redirect;
  - the unavailable panel → `/demo`;
  - noindex on `/demo`, `/login`, `/auth/confirm`;
  - `/me` reporting off;
  - the navbar link.
- **Not run locally:** `tests/db/postgres-accounts.test.ts`, `tests/db/auth-api.test.ts` and `npm run test:e2e:auth`. They need Postgres and run in CI (`check` with `REQUIRE_DB_TESTS=1`; `e2e` now has a `postgres:17` service).

**Left for the owner.**

- Owner actions 2–8.
- After deploy, the production checks in Verification.
- The `x-forwarded-host` / `x-forwarded-for` behaviour on Vercel (Verification 6).
- Open question 2 (email delivery), now required before sign-in is turned on in production.
- In the first real email: that the link's `email` value arrives intact (Supabase may or may not percent-encode it; the page accepts both).

## Review log

_Filled in by the implementer after independent review._

### Round 1 (2026-12-02): Codex and Antigravity, both REQUEST_CHANGES

Reports: `.reviews/feat-phase-4a-auth/round-1/codex.md`, `agy.md`. Every finding was checked in the code first.

| # | Finding (reviewer, severity) | Decision | What changed / why |
| :--- | :--- | :--- | :--- |
| 1 | A Free project created after 3 June 2026 cannot install the templates with the built-in sender (codex P1) | **Fix (docs) + owner decision** | Confirmed from Supabase's changelog (3 June 2026: template editing off for new Free projects on the default sender; a custom SMTP sender lifts it). `coatshield-prod` was created after that date. Owner action 4 now requires custom SMTP or a paid plan first; action 8 orders the rollout so the variables are set only after the templates are in; Open question 2 reopened with no default. `supabase/templates/README.md` and the README say the same. No code change: the code does not depend on the sender. |
| 2 | The link's token hash bypasses the per-address code limit (codex P1, agy P2) | **Fix** | Confirmed: Supabase derives `token_hash` from the address and the 6-digit code with no secret, so it was a second, IP-limited-only way to guess the same code. The `{ tokenHash }` form is removed from `ConfirmRequestSchema`, `EmailProof`, the adapter and the stand-in. The email link now carries `#email={{ .Email }}&code={{ .Token }}`, the confirm page posts `{ email, code }`, and `CODE_PER_ADDRESS` applies to every confirmation. |
| 3 | DB tests depend on rows from other files (codex P1; also found by the implementer) | **Fix** | Test 9 finds its row by the hash of its own cookie. Test 13 checks its own hashed keys exist and that no key anywhere contains `@` (the contract's `test:` keys are allowed). The repo contract's `T0` is now the real clock, so its sign-in housekeeping (`window_start < now - 24h`) cannot delete the API suite's live counters. |
| 4 | React Strict Mode (`next dev`) turns a valid link into "invalid" (codex P2, agy P1) | **Fix** | The confirm page reads and scrubs the fragment once, into a ref. Checked in a real browser under `next dev`: a valid link shows Continue with the address bar scrubbed; an empty one shows the error. |
| 5 | Logout with the Supabase settings removed clears the cookie but leaves the row (codex P2) | **Fix** | The container passes the Postgres account repo whenever `DATABASE_URL` is set; sign-in is still enabled only with the identity provider too. `signOut` deletes the row in that case. Unit test added. |
| 6 | An over-long `?next=` makes every email request `invalid_body` (codex P2, agy P2) | **Fix** | The login page normalises `next` with `safeNextPath` and omits the default; the schema accepts up to 1,024 characters; `safeNextPath` also falls back when percent-encoding makes the result longer than 200. API and browser tests added. |
| 7 | An abandoned request's destination steers a later plain sign-in (codex P2, agy P3) | **Fix** | `requestEmail` clears `cs_login_next` (new `AuthCookies.clearNext`) when the destination is the default. Unit and API tests added. |
| 8 | Editing the address while the email is sending verifies the code against the wrong address (codex P2) | **Fix** | The field is read-only while sending, and the code phase verifies against the address that was actually submitted. |
| 9 | A misconfigured URL or key (404, 401) looks like a sent email (codex P2) | **Fix** | The adapter maps 401, 404 and 405 to `unavailable` (503 `service_unavailable`) for both calls; other 4xx on send stay a silent per-address refusal. The stand-in answers 401 without an `apikey` and gains `failNext("notFound")`; adapter and API tests added. |
| 10 | The sandbox test never creates a demo cookie (codex P2) | **Fix** | Test 14 creates a demo card first, signs in in the same browser, and checks the card, the email, and that another browser sees only the seeds. |
| 11 | The confirm page shows the generic error for 429 (agy P3) | **Fix** | A `rateLimited` state shows `errorRateLimited`. |
| 12 | The backslash case in `next-path.test.ts` had no backslash (agy P3) | **Fix** | Escaped, plus `/dashboard\evil` and a percent-encoding case. |

After the fixes: lint 0 errors (the 10 existing `<img>` warnings), typecheck clean, `npm run test` 536 passed / 73 skipped, build and bundle check clean, `npm run test:e2e` 29 passed. The database suites and `test:e2e:auth` (two new browser tests: a long `next`, an address with `+`) still run only in CI.

### Round 2 (2026-12-02): Codex REQUEST_CHANGES, Antigravity APPROVE_WITH_NITS

Reports: `.reviews/feat-phase-4a-auth/round-2/codex.md`, `agy.md`. Antigravity confirmed every round-1 fix. This was the last round (at most two); the findings below were checked in the code and fixed without a third.

| # | Finding (reviewer, severity) | Decision | What changed / why |
| :--- | :--- | :--- | :--- |
| 1 | Reloading `/login` strands a code already received (codex P1) | **Fix** | "I already have a code" (`#login-have-code`, new string `auth.haveCode` in four languages) opens the code form with the address editable, without sending another email. Browser test 13. |
| 2 | A second link opened in the same tab keeps the first link's proof (codex P2) | **Fix** | The confirm page reads and scrubs each new fragment on `hashchange` too, keeping the Strict Mode guard. Checked in a real browser under `next dev`: Continue posted the second link's pair. Browser test 14. |
| 3 | A late `/me` response can delete a cookie that another tab's sign-in just replaced (codex P2) | **Fix** | `currentUser` no longer clears an invalid cookie; only sign-in replaces it and sign-out clears it. The dashboard already sends a `user: null` visitor to `/login`. Unit and API tests updated. |
| 4 | A disabled email provider (422 `email_provider_disabled`) looks like a sent email (codex P2) | **Fix** | The adapter reads the send error's `error_code` (compared only, never logged) and maps `email_provider_disabled` to `unavailable` (503). Other 4xx stay a silent per-address refusal. Stand-in and adapter test added. |
| 5 | "Use a different email" stays active while a code is being verified (codex P2, agy P3) | **Fix** | Disabled while busy. |
| 6 | The SMTP setup omits turning click tracking off (codex P2) | **Fix (docs)** | `supabase/templates/README.md` and Owner action 4: turn tracking and link rewriting off, then check one delivered link before turning sign-in on. |
| 7 | The intake footer calls the public demo a "Private Groomer Desk" (codex P3) | **Fix** | Now "Open the demo Groomer Desk". It stays English like the two links next to it (that footer is not translated today). |
| 8 | The `+` browser test only covers a percent-encoded address (agy P3) | **Fix** | Test 12 also opens a link with a literal `+` and `@`, as Supabase may render `{{ .Email }}`. |

After the fixes: lint 0 errors (the 10 existing `<img>` warnings), typecheck clean, `npm run test` 537 passed / 73 skipped, build and bundle check clean, `npm run test:e2e` 29 passed. `tests/db/*` and `npm run test:e2e:auth` (now 14 browser tests) run only in CI: first run on the pull request.
