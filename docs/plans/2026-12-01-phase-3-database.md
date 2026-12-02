# Phase 3: Database and file storage

- Status: 3a merged (PRs #3 and #4, 2026-12-02; CI ran all 430 tests on `postgres:17`). Production database region changed to West US (Oregon), see Owner decision 2. 3b outlined below.
- Date: 2026-12-01
- Task: Roadmap Phase 3. Make Postgres (Supabase, behind our own server layer) a second implementation of the existing repo interfaces, with migrations in the repo and a real database in CI; then move photos, vaccine documents and signatures into a private storage bucket behind signed URLs. No salon logins yet: the public demo keeps its per-visitor sandbox.

This phase is split in two. **3a** (this document, full detail, about 5 to 6 working days): schema, migrations, Postgres repos, seed script, CI database, health check, production migration workflow. **3b** (detailed outline at the end, about 6 to 8 working days, gets its own plan run): file storage, signed upload and read URLs, intake and desk changes, file expiry.

## Goal

- A visitor who submits a demo intake sees the card on the Groomer Desk every time, whichever server instance answers, until the 24-hour sandbox ends. Cold starts and redeploys no longer lose cards.
- Nothing else changes for the visitor: three read-only sample cards, their own cards and policy edits visible only to their browser, everything gone after 24 hours.
- The owner can create the database by following a short list, never pastes a secret into chat or into the repo, and triggers production migrations with one button.
- A developer with no database still runs `npm run check` (JSON store). A developer with Docker runs the same tests against a real Postgres. CI always does.
- After 3b: a real phone photo uploads straight to private storage, and the desk shows photos through links that stop working after an hour.

## Context

What exists (all verified by reading the code on `feat/phase-2b-e2e` at `6afc67e`):

- **Repo interfaces**: `src/server/repos/types.ts:9-44`. `ReadScope { sandboxId: string | null }`, `WriteScope { sandboxId: string }`, `IntakeRepo` (`list`, `exists`, `add`, `update`, `remove`), `SalonRepo` (`get`, `updatePolicy`). All async.
- **Two implementations**: JSON sandbox store (`src/server/repos/json/store.ts`, wrapped by `json/index.ts`) and memory (`src/server/repos/memory.ts`).
- **Shared contract test**: `tests/unit/server/repo-contract.ts` (11 tests), run for both in `tests/unit/server/repos.test.ts`. It requires exact round trips (`toEqual(record)`, lines 38-42), scope isolation, deep copies, and that only policy fields / `status` + `internalGroomerNote` are ever stored.
- **Composition root**: `src/server/container.ts:10-19` passes `jsonRepos` to three services. The only switch point.
- **Env**: `src/server/config/env.ts` is the only file allowed to read `process.env` (lint block 10, `eslint.config.mjs:311-316`). `tests/setup.ts:13-24` deletes provider keys before every test file.
- **Sandbox semantics** (Phase 0, `store.ts:1-11`, `:339-352`, `:454-531`; `src/server/demo-sid.ts`): view = seed cards (with this visitor's patches, minus their deletions) + own cards; salon = default salon + own policy overrides; a sandbox lives 24 h from the time encoded in its id; at most 3 own cards per sandbox (`store.ts:48`, kept because `GET /intakes` returns photos inline and Vercel caps responses at 4.5 MB); at most 200 sandboxes.
- **Seed data** is private to the JSON store: `DEFAULT_SALON` (`store.ts:61-74`) and `SEED_INTAKES` (`store.ts:76-323`). The memory repos take seeds as a parameter.
- **Sessions**: `src/server/demo-session.ts` turns the `cs_demo_sid` cookie into a `VisitorSession`; services call `read()` for reads and `ensure()` immediately before a write (`src/server/services/intakes.ts:114`).
- **DTO mapper**: `src/server/dto.ts` names every field, so new record fields do not leak.
- **Photos today**: the browser downsizes to a JPEG data URL (`src/lib/image-downscale.ts:13-14`: coat 1280 px / 600k chars, vaccine 1600 px / 800k chars); the coat photo and the PNG signature travel inside the JSON body of `POST /api/v1/intakes` (cap 1.2 MB, `src/shared/schemas/common.ts:5-12`) and are stored inside the record. The vaccine document is sent only to `/api/v1/verify-vaccine` when a live AI provider is set (`intake/[slug]/page.tsx:442`) and is never stored.
- **CI**: `.github/workflows/ci.yml` runs lint, typecheck, test, build on every push. No services.
- **Local tools**: Node 24 (`.nvmrc`), Docker 27.2 is installed on the development machine (`docker --version`; whether the daemon is running was not checked).
- **docs/07 draft SQL** (`docs/07-handoff-roadmap-and-next-steps.md:86-146`): two tables, `owner_user_id`, public insert and public read policies. The roadmap rejects those policies (roadmap "Where this roadmap differs"). This plan follows the roadmap.

Constraints: the architecture is (a) from the roadmap: Supabase is managed Postgres/Auth/Storage behind `src/server`, never called from the browser with a key. Phase 4 (accounts) comes after this phase.

Next.js 16 guides consulted (`node_modules/next/dist/docs/01-app/`):

- `02-guides/data-security.md` (Data Access Layer; `server-only`; "only the Data Access Layer should access `process.env`").
- `02-guides/environment-variables.md` (only `NEXT_PUBLIC_*` is inlined into the browser bundle; `.env.local` is not loaded when `NODE_ENV=test`).
- `03-api-reference/05-config/01-next-config-js/serverExternalPackages.md` and `node_modules/next/dist/lib/server-external-packages.jsonc` (`pg` is on the automatic list at line 67; `postgres` is not).
- `03-api-reference/03-file-conventions/route.md` and `02-route-segment-config/runtime.md` (Node.js is the default runtime; Edge is deprecated), `preferredRegion.md` (deprecated: the region is set on the platform, not in route files), `maxDuration.md`.
- `02-guides/backend-for-frontend.md`, `02-guides/production-checklist.md`.

Facts about Supabase, Vercel and npm packages below come from memory, not from a check made today. Each is marked **needs verification** and has a step or an owner check that verifies it.

## Approach

### 1. Client library: `postgres` (postgres.js) over a pooled connection string

| | `postgres` (chosen) | `pg` | `@supabase/supabase-js` with the service key |
| :--- | :--- | :--- | :--- |
| Transport | TCP to the Supabase transaction pooler | Same | HTTPS to PostgREST |
| Transactions | `sql.begin` | Manual `BEGIN`/`COMMIT` on a checked-out client | None across calls (needs SQL functions) |
| Injection safety | Tagged templates: every value is a parameter by construction | Manual `$1` arrays | Query builder |
| CI without secrets | Plain `postgres` service container | Same | Needs the whole Supabase stack |
| Portability (Neon, RDS) | Any Postgres URL | Same | Supabase only |
| Next bundling | Not on Next's external list: add `serverExternalPackages: ["postgres"]` | Automatic | Bundles |

`@supabase/supabase-js` for data is rejected: it puts the sandbox rules into SQL functions (to get transactions), cannot be tested against a plain Postgres container, and ties the repos to one vendor. `pg` is a sound second choice; `postgres` wins on parameterised-by-construction queries and one dependency with built-in types (**needs verification** at install: current major version, zero runtime dependencies).

Serverless specifics:

- Runtime traffic uses the **transaction pooler** URL (Supavisor, port 6543, **needs verification**), so many short-lived function instances share few database connections. Transaction pooling cannot keep prepared statements, so the client sets `prepare: false`.
- One client per process, held on `globalThis` (same reason as `store.ts:52-59`), `max: 5`, `idle_timeout: 20`, `max_lifetime: 300`, `connect_timeout: 10`. The client connects lazily, so `next build` and cold starts that never query pay nothing.
- A suspended instance can wake up holding a dead socket. Reads retry once on a connection-class error; writes do not.
- Vercel functions run in `iad1` by default (**needs verification**); the database default is Canada. `vercel.json` pins functions to `yul1` so each query is one short hop.
- Migrations need a session (advisory lock), so they use a second URL: the **session pooler** (port 5432 on the pooler host, IPv4; the direct host is IPv6-only on the free tier, **needs verification**). That URL exists only as a GitHub environment secret.

### 2. Schema: build what is used now, in the shape Phase 4 extends

All tables live in a schema named `app`, not `public`. Supabase's Data API exposes only the schemas listed in its settings (`public` by default, **needs verification**), so tables in `app` are unreachable with the public key even before RLS is considered. RLS is still enabled on every table with no policies (deny by default), and all privileges are revoked from `anon`, `authenticated` and `service_role`. Our server connects as the database owner through the pooler and is the only reader and writer.

3a creates three tables: `salons`, `demo_sandboxes`, `intakes`. It deliberately does not create `salon_members`, `clients`, `pets`, `waivers`, `usage_events` or `files`:

- `salon_members` references `auth.users` and is meaningless before Phase 4.
- `clients` / `pets` / `waivers` are the identity graph and the evidence record (Phases 4b and 5). Until Phase 4 the database holds only one seed salon and 24-hour demo rows, so adding those tables later is an additive migration plus a change in one mapping file, with no real data to move. Creating them now means writing and testing code paths nothing uses.
- `files` is 3b. `usage_events` is Phase 7.

What makes Phase 4 a non-rewrite: `salon_id` is on every row from day one; the demo salon is an ordinary `salons` row; a real salon's data is simply rows with `sandbox_id is null`. Phase 4 adds `salon_members`, RLS policies keyed on it, and a `salonId` field on the scope. See Open question 7.

### 3. Demo sandboxes: copy the seeds on first write

A sandbox is a row in `app.demo_sandboxes`. `intakes.sandbox_id` is nullable:

- `sandbox_id is null` → the salon's real, shared rows. For the demo salon these are the three seed cards. No demo request ever writes them.
- `sandbox_id = X` → rows private to sandbox X.

On a visitor's first write the sandbox row is created and the seed cards are **copied** into it, in one transaction. From then on the visitor's view is exactly "rows where `sandbox_id` = mine", and patching or deleting a sample card is an ordinary update or delete of the visitor's own copy. A visitor with no live sandbox sees the shared rows. Policy overrides are a `jsonb` column on the sandbox row, merged over the salon row on read.

Rejected: overlay tables that mirror the JSON store (`seed_patches` with a `deleted` flag). Every read becomes a three-way merge in SQL, and a demo-only concept spreads into the query for real salons. With copies, the only demo-specific parts are one table and one nullable column, and `on delete cascade` from the sandbox row removes everything a visitor created.

Intake ids (`cs-…`) stay the public identifier. They must repeat across sandboxes (every sandbox has its own `cs-101`), so the primary key is a `uuid` and `public_id` is unique per scope.

The cookie value is a bearer secret, so the database stores `sha256(sid)` as the sandbox key, never the cookie itself. 3b reuses a prefix of that hash as the storage path scope.

Expiry: reads treat a sandbox as absent once `expires_at <= now()`. Rows are physically deleted when the next new sandbox is created (and by a daily job in 3b, which must also delete files). Caps carried over from the JSON store: 3 own cards per sandbox, 200 sandboxes per salon; plus a byte ceiling (150 MB of record payload per salon) because records still carry inline photos until 3b and the free database is small (500 MB, **needs verification**).

### 4. Migrations: SQL files in the repo, one small runner, never at request time

- Files: `supabase/migrations/<YYYYMMDDHHMMSS>_<name>.sql` (the Supabase CLI's naming, so the CLI can be adopted later). Forward-only; an applied file is immutable.
- Runner: `scripts/db/migrate.ts`, about 80 lines on the same `postgres` library. It takes an advisory lock, records each file with a SHA-256 checksum in `app.schema_migrations`, runs each file in a transaction, and fails if an applied file's checksum changed.
- The same runner is used locally, in CI, and for production. Rejected: the Supabase CLI (`supabase db push`): another binary to install in CI, its behaviour against a plain Postgres container is unverified, and it needs a Supabase access token or the database password in more places.
- **Production**: a manually triggered GitHub Actions workflow (`workflow_dispatch`) bound to a GitHub Environment that holds the migration URL as a secret. It migrates, seeds, and audits the real database's RLS and grants. Rejected: migrating automatically on merge (races the Vercel deploy; one owner can press a button) and migrating from the app at request time (DDL rights at runtime, cold-start latency, concurrent instances).
- Rule for every future migration: it must work with the code currently deployed (add first, deploy, remove later). The release order is always migrate, then deploy.
- `DATABASE_URL` is the feature switch. Unset → JSON store, exactly as today. Set → Postgres. If it is set and the database is unreachable the API answers 503; it does **not** fall back to the JSON store, because two stores that silently diverge is worse than an honest error.

### 5. Tests without secrets

- Local: `docker compose up -d --wait db` starts `postgres:17` on port 54329 with two databases, `coatshield` (dev) and `coatshield_test`.
- CI: a `services: postgres` container with throwaway credentials written in the workflow file.
- Tests read `TEST_DATABASE_URL`, never `DATABASE_URL`, and refuse any host that is not local or any database whose name does not end in `_test`. Without it, database tests are skipped; CI sets `REQUIRE_DB_TESTS=1`, which turns a skip into a failure.
- Each database test file creates its own salon row with a random id, so files run in parallel without truncating anything.
- Plain Postgres has no `anon` / `authenticated` / `service_role` roles. The first migration creates them as `NOLOGIN` if missing (a no-op on Supabase), so the same SQL and the same security test run everywhere.

## Steps (3a)

Work on a new branch `feat/phase-3a-database` cut from `main`. If `node_modules` is missing, run `npm ci` first.

1. **Dependencies and bundling**
   - Files: `package.json`, `package-lock.json`, `next.config.ts`.
   - Change: `npm install postgres`; `npm install -D tsx`. Record the installed versions in the Review notes. In `next.config.ts` add `serverExternalPackages: ["postgres"]` (guide: `serverExternalPackages.md`). Add scripts:
     - `"db:up": "docker compose up -d --wait db"`, `"db:down": "docker compose down"`
     - `"db:migrate": "tsx scripts/db/migrate.ts"`, `"db:seed": "tsx scripts/db/seed-demo.ts"`, `"db:audit": "tsx scripts/db/audit.ts"`
     - `"check:bundle": "node scripts/check-client-bundle.mjs"`, `"smoke:db": "node scripts/smoke-db.mjs"`
     - change `"check"` to `npm run lint && npm run typecheck && npm run test && npm run build && npm run check:bundle`.
   - Done when: `npm ls postgres tsx` lists both; `npm run build` exits 0.

2. **Local database**
   - Files: `compose.yaml`, `scripts/db/docker-init.sql`.
   - Change: `compose.yaml` with one service `db`: image `postgres:17`, `POSTGRES_PASSWORD=postgres`, `POSTGRES_DB=coatshield`, port `127.0.0.1:54329:5432`, healthcheck `pg_isready -U postgres`, a named volume, and `./scripts/db/docker-init.sql` mounted read-only at `/docker-entrypoint-initdb.d/10-test-db.sql`. The SQL file is one line: `create database coatshield_test;`.
   - Done when: `npm run db:up` exits 0 and `docker compose exec -T db psql -U postgres -Atc "select count(*) from pg_database where datname in ('coatshield','coatshield_test')"` prints `2`.

3. **Environment**
   - Files: `src/server/config/env.ts`, `tests/unit/server/env.test.ts`, `tests/setup.ts`, `.env.example`.
   - Change: add `databaseUrl(): string | undefined { return process.env.DATABASE_URL || undefined; }` to `serverEnv`. In `tests/setup.ts` add `DATABASE_URL` and `DATABASE_MIGRATION_URL` to the list of deleted variables. In `.env.example` add a "Database" section: `DATABASE_URL` (runtime, pooled; unset = JSON demo store), `DATABASE_MIGRATION_URL` (scripts only), both commented out with the local Docker value `postgres://postgres:postgres@127.0.0.1:54329/coatshield`; and a "Tests only" entry `TEST_DATABASE_URL=postgres://postgres:postgres@127.0.0.1:54329/coatshield_test` to be copied into `.env.test.local`. State in a comment that production values are entered only in Vercel and GitHub, never in a local file.
   - Done when: `npx vitest run tests/unit/server/env.test.ts` passes with a new test "databaseUrl is undefined when unset or empty, and read at call time".

4. **Shared demo seed data and limits (no behaviour change)**
   - Files: new `src/server/demo/seed-data.ts`, new `src/server/demo/limits.ts`; `src/server/repos/json/store.ts`.
   - Change: move `DEFAULT_SALON` and `SEED_INTAKES` out of `store.ts` verbatim into `seed-data.ts` as `export const DEMO_SALON: SalonConfig` and `export const DEMO_SEED_INTAKES: IntakeRecord[]`, plus `export const DEMO_SALON_ID = "00000000-0000-4000-8000-000000000001"`. `seed-data.ts` has no `server-only` import and imports only `@/lib/types` (as `import type`) and `@/lib/waiver-template`. `limits.ts` exports `MAX_INTAKES_PER_SANDBOX = 3`, `MAX_SANDBOXES = 200`, `PG_DEMO_MAX_BYTES = 150_000_000`. `store.ts` imports these names instead of declaring them (its own `STORE_MAX_BYTES` stays).
   - Done when: `npm run test` passes unchanged (notably `tests/unit/server/dto.test.ts`, `json-store.test.ts`, `tests/api/intakes.test.ts`); `git grep -n "Claire Henderson" src` shows one file.

5. **First migration**
   - Files: new `supabase/migrations/20261201000100_init_app_schema.sql`.
   - Change, in this order, in one file:
     1. `do $$` block: for each of `anon`, `authenticated`, `service_role`, `create role <name> nologin` if `pg_roles` has no such role.
     2. `create schema if not exists app;` then `revoke all on schema app from public, anon, authenticated, service_role;`
     3. `app.salons`: `id uuid primary key default gen_random_uuid()`, `slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 60)`, `name`, `city`, `address`, `phone` `text not null`, `currency text not null check (currency in ('CAD','USD'))`, `demat_rate_per_15_min numeric(8,2) not null check (>= 0)`, `cancellation_hours integer not null check (>= 0)`, `no_show_fee_percent integer not null check (between 0 and 100)`, `senior_surcharge numeric(8,2) not null check (>= 0)`, `three_strike_matting_rule boolean not null`, `languages text[] not null check (cardinality(languages) >= 1 and languages <@ array['en','zh','ja','ko']::text[])`, `plan text not null default 'free'`, `is_demo boolean not null default false`, `created_at` and `updated_at` `timestamptz not null default now()`.
     4. `app.demo_sandboxes`: `id text primary key check (id ~ '^[0-9a-f]{64}$')`, `salon_id uuid not null references app.salons(id) on delete cascade`, `salon_overrides jsonb not null default '{}'::jsonb check (jsonb_typeof(salon_overrides) = 'object')`, `issued_at timestamptz not null`, `expires_at timestamptz not null`, `updated_at timestamptz not null default now()`. Indexes on `(expires_at)` and `(salon_id, updated_at)`.
     5. `app.intakes`: `id uuid primary key default gen_random_uuid()`, `salon_id uuid not null references app.salons(id) on delete cascade`, `sandbox_id text references app.demo_sandboxes(id) on delete cascade`, `public_id text not null check (public_id ~ '^cs-[a-z0-9]{1,16}$')`, `source text not null default 'intake_form' check (source in ('intake_form','seed'))`, `external_ref text`, `status text not null check (status in ('pending','approved','quiet_slot','call_needed'))`, `client_locale text not null check (client_locale in ('en','zh','ja','ko'))`, `owner_name`, `owner_phone`, `owner_email`, `preferred_date`, `pet_name`, `pet_breed` `text not null`, `pet_weight_lbs`, `pet_age_years`, `weeks_since_last_groom` `double precision not null`, `brush_frequency text not null check (in ('daily','weekly','rarely'))`, `coat_photo_url text not null`, `assessment`, `temperament`, `style_spec`, `vaccine`, `waiver` `jsonb not null`, `internal_groomer_note text`, `payload_bytes integer not null check (>= 0)`, `created_at timestamptz not null`, `updated_at timestamptz not null default now()`.
        - `create unique index intakes_shared_public_id on app.intakes (salon_id, public_id) where sandbox_id is null;`
        - `create unique index intakes_sandbox_public_id on app.intakes (sandbox_id, public_id) where sandbox_id is not null;`
        - `create index intakes_scope_created on app.intakes (salon_id, sandbox_id, created_at desc);`
     6. `alter table … enable row level security` on `app.salons`, `app.demo_sandboxes`, `app.intakes` and `app.schema_migrations` (the runner creates that table before this file runs). No policies.
     7. `revoke all on all tables in schema app from public, anon, authenticated, service_role;` and `alter default privileges in schema app revoke all on tables from public, anon, authenticated, service_role;`
     8. A `comment on schema app` saying: server-only; never add to the Data API's exposed schemas.
   - `double precision` for the three pet numbers gives an exact round trip of JavaScript numbers, which the contract test requires. Only features available in Postgres 15 are used.
   - Done when: step 6's runner applies it to an empty database (checked there).

6. **Migration runner**
   - Files: new `scripts/db/lib/migrate.ts`, `scripts/db/lib/connect.ts`, `scripts/db/migrate.ts`.
   - Change:
     - `connect.ts`: `loadLocalEnv()` calls `process.loadEnvFile(".env.local")` inside try/catch (missing file is fine; variables already set win, **needs verification**, add a comment). `openScriptDb()` reads `process.env.DATABASE_MIGRATION_URL`, exits 1 with "DATABASE_MIGRATION_URL is not set" if empty, and returns `postgres(url, { max: 1, prepare: false, ssl: isLocalHost(url) ? false : "require", onnotice: () => {} })`. `isLocalHost(url)`: hostname is `localhost`, `127.0.0.1`, `::1`, `postgres` or `db`. `describeTarget(url)` returns `host:port/database` only. Scripts never print a URL, user name or password.
     - `lib/migrate.ts`: `export async function migrate(sql, opts: { dir: string; log: (line: string) => void; statusOnly?: boolean }): Promise<{ applied: string[]; pending: string[] }>`. Steps: `select pg_advisory_lock(727274001)`; `create schema if not exists app`; `create table if not exists app.schema_migrations (version text primary key, name text not null, checksum text not null, applied_at timestamptz not null default now())`; read `*.sql` in `dir` sorted by name; version = digits before the first `_`; for an applied version whose stored checksum differs from the file's SHA-256, throw `Migration <file> was changed after it was applied`; if `statusOnly`, return; otherwise for each pending file run `sql.begin(async (tx) => { await tx.unsafe(text); await tx\`insert into app.schema_migrations …\`; })` and log `applied <file>`; finally `select pg_advisory_unlock(727274001)` in a `finally`.
     - `migrate.ts` (CLI): `loadLocalEnv()`, open, log `target <host:port/db>`, call `migrate` with `dir = supabase/migrations` and `statusOnly` when `--status` is passed, log `up to date (<n> applied, <m> pending)`, `sql.end()`, exit 1 on any error printing only `error.message`.
   - Done when (with `npm run db:up` running and `DATABASE_MIGRATION_URL` pointing at the local `coatshield` database): `npm run db:migrate` prints `applied 20261201000100_init_app_schema.sql`; a second run prints `up to date (1 applied, 0 pending)`; `npm run db:migrate -- --status` exits 0; with the variable unset the command exits 1.

7. **Lint boundaries for the driver**
   - Files: `eslint.config.mjs`, `tests/unit/lint-boundaries.test.ts`.
   - Change:
     - `boundary()` gets an option `db = "deny"`. When `"deny"`, add `{ name: "postgres", message: "Only src/server/repos/postgres/** may import the database driver." }` to `paths` and a dynamic-import / `require` ban for `postgres` to the syntax list (same shape as `NO_DYNAMIC_FS`).
     - New block after block 9: `boundary(["src/server/repos/postgres/**"], { patterns: [...SERVER_UI, NEXT], syntax: [NO_USE_CLIENT, ...NO_DYNAMIC_UI, NO_SQL_UNSAFE], db: "allow" })`, where `NO_SQL_UNSAFE` is `{ selector: "CallExpression[callee.property.name='unsafe']", message: "No raw SQL strings in src: use the tagged template." }`.
     - Add `"@/server/repos/postgres"`, `"@/server/repos/postgres/**"`, `"**/repos/postgres"`, `"**/repos/postgres/**"` to `IMPLS.group`; extend `IMPLS_RELATIVE` and `NO_DYNAMIC_IMPLS` to cover `repos/postgres`.
     - Tests, must fail: `src/server/services/zz-probe.ts` importing `postgres`; `src/app/api/v1/zz/route.ts` importing `postgres`; `src/components/zz-probe.tsx` importing `postgres`; `src/server/services/zz-probe.ts` importing `@/server/repos/postgres`; `src/server/services/zz-probe.ts` with `import("../repos/postgres")`; `src/server/repos/postgres/zz-probe.ts` calling `sql.unsafe("x")`; `src/server/repos/postgres/zz-probe.ts` reading `process.env.DATABASE_URL`. Must pass: `src/server/repos/postgres/zz-probe.ts` importing `postgres`; `src/server/container.ts` importing `@/server/repos/postgres`.
   - Done when: `npx vitest run tests/unit/lint-boundaries.test.ts` passes; `npm run lint` reports 0 errors.

8. **Row mapping (pure)**
   - Files: new `src/server/repos/postgres/mapping.ts`, `tests/unit/server/postgres-mapping.test.ts`.
   - Change (no `server-only`, no driver import, types only):
     - `sandboxKey(sid: string): string` = hex SHA-256 of the sid (`node:crypto`).
     - `intakeToRow(record: IntakeRecord)` → an object of the data columns in step 5.5, field by field (`public_id: record.id`, `created_at: new Date(record.createdAt)`, the five nested objects unchanged, `internal_groomer_note: record.internalGroomerNote ?? null`, `payload_bytes: Buffer.byteLength(JSON.stringify(record), "utf8")`). It does not emit `salon_id`, `sandbox_id` or `source`; the repo sets those. `salonSlug` is not stored.
     - `rowToIntake(row, salonSlug: string): IntakeRecord`, field by field in the key order of `IntakeRecord`; `id: row.public_id`; `createdAt: row.created_at.toISOString()`; `internalGroomerNote` present only when the column is not null.
     - `rowToSalon(row): SalonConfig`, with `Number(row.demat_rate_per_15_min)` and `Number(row.senior_surcharge)` (the driver returns `numeric` as a string) and a copy of `languages`.
     - `salonToRow(salon: SalonConfig)` for the seed script.
     - `export const INTAKE_DATA_COLUMNS: readonly string[]` listing the data columns once (used for inserts and for the seed copy).
   - Tests: `rowToIntake(fakeRowFrom(intakeToRow(r)), r.salonSlug)` deep-equals `r` for `makeIntakeRecord()` and for each `DEMO_SEED_INTAKES` entry after normalising `createdAt` to `new Date(x).toISOString()`; a record without `internalGroomerNote` has no such key; `rowToSalon` returns numbers; `sandboxKey` is 64 hex characters and differs for different sids.
   - Done when: `npx vitest run tests/unit/server/postgres-mapping.test.ts` passes (no database needed).

9. **Database client**
   - Files: new `src/server/repos/postgres/client.ts`.
   - Change: first line `import "server-only";`. `export function getSql(): Sql` returns a client cached on `globalThis.__coatshieldSql`, created from `serverEnv.databaseUrl()` (throw `Error("DATABASE_URL is not set")` if empty) with `{ max: 5, idle_timeout: 20, max_lifetime: 300, connect_timeout: 10, prepare: false, ssl: local ? false : "require", onnotice: () => {} }`, where `local` is the same hostname test as step 6 (duplicate the five-name list; scripts cannot import this file). Declare the global in a `declare global` block as `store.ts` does. Nothing connects until the first query.
   - Done when: `npm run typecheck` passes.

10. **Postgres repos**
    - Files: new `src/server/repos/postgres/repos.ts`, `src/server/repos/postgres/errors.ts`, `src/server/repos/postgres/index.ts`; `src/server/errors.ts`; `src/shared/api/dto.ts`.
    - Change:
      - `src/server/errors.ts`: add `export const serviceUnavailable = () => new HttpError(503, "service_unavailable", "Service temporarily unavailable");`. `src/shared/api/dto.ts`: add `"service_unavailable"` to `ApiErrorCode`.
      - `errors.ts` (postgres): `isConnectionError(err)`: true when `err.code` is one of `CONNECTION_CLOSED`, `CONNECTION_ENDED`, `CONNECTION_DESTROYED`, `CONNECT_TIMEOUT`, `ECONNREFUSED`, `ECONNRESET`, `ENOTFOUND`, `ETIMEDOUT`, `EPIPE`, or a SQLSTATE starting with `08`, or `57P01`, `57P03`, `53300` (**needs verification** against the installed driver's error codes; adjust the list and say so in Deviations). `guard(op, fn, { retry })`: runs `fn`; on a connection error retries once when `retry` is true; on a final connection error logs `logEvent("error", "db.unavailable", { code, errName })` and throws `serviceUnavailable()`; any other error is rethrown unchanged (it becomes a 500 with the class name logged, as today).
      - `repos.ts`: `export function createPostgresRepos(opts: { sql: Sql; salonId: string; limits?: Partial<{ intakesPerSandbox: number; maxSandboxes: number; maxBytes: number }> }): Repos`. No `server-only` import (tests construct it directly). Internals:
        - `liveKey(scope)`: `scope.sandboxId ? sandboxKey(scope.sandboxId) : null`.
        - Visibility predicate used by `list` and `exists`: `i.salon_id = ${salonId} and case when exists (select 1 from app.demo_sandboxes d where d.id = ${key} and d.salon_id = ${salonId} and d.expires_at > now()) then i.sandbox_id = ${key} else i.sandbox_id is null end`.
        - `ensureSandbox(tx, sid)` (inside a transaction): `key = sandboxKey(sid)`; `issuedAt = parseDemoSid(sid, Date.now())?.issuedAt ?? Date.now()`; delete the row if it exists and is expired; `insert … values (key, salonId, issuedAt, issuedAt + DEMO_TTL_MS) on conflict (id) do nothing returning id`. If a row was inserted: copy the shared rows (`insert into app.intakes (salon_id, sandbox_id, <INTAKE_DATA_COLUMNS>, source) select salon_id, ${key}, <INTAKE_DATA_COLUMNS>, source from app.intakes where salon_id = ${salonId} and sandbox_id is null`); `delete from app.demo_sandboxes where expires_at <= now()`; then delete this salon's sandboxes beyond the `maxSandboxes` most recently updated, never the current one. Returns `key`.
        - `intakes.list(scope)`: select with the predicate, `order by created_at desc, public_id desc`, map with the salon's slug (one extra `select slug from app.salons where id = ${salonId}`, or a join). Retry: yes.
        - `intakes.exists(scope, id)`: `select 1 … and public_id = ${id} limit 1`. Retry: yes.
        - `intakes.add(scope, record)`: transaction: `ensureSandbox`; insert `intakeToRow(record)` with `salon_id`, `sandbox_id = key`, `source = 'intake_form'`; delete this sandbox's `source = 'intake_form'` rows beyond the newest `intakesPerSandbox` (by `created_at desc, public_id desc`); `update app.demo_sandboxes set updated_at = now()`. After the transaction: while `sum(payload_bytes)` over this salon's sandboxed rows exceeds `maxBytes` (at most 25 rounds), delete the least recently updated other sandbox. Return a deep copy of `record`.
        - `intakes.update(scope, id, patch)`: transaction: `ensureSandbox`; `update app.intakes set status = coalesce(${patch.status ?? null}, status), internal_groomer_note = coalesce(${patch.internalGroomerNote ?? null}, internal_groomer_note), updated_at = now() where salon_id = ${salonId} and sandbox_id = ${key} and public_id = ${id} returning *`; touch the sandbox. Return the mapped row or `null`. Only those two properties of `patch` are ever read.
        - `intakes.remove(scope, id)`: transaction: `ensureSandbox`; `delete … returning 1`; touch the sandbox. Return whether a row was deleted.
        - `salons.get(scope)`: select the salon row plus `(select salon_overrides from app.demo_sandboxes where id = ${key} and salon_id = ${salonId} and expires_at > now())`; throw `Error("Salon is not seeded")` if there is no salon row; return `{ ...rowToSalon(row), ...pickPolicyFields(overrides ?? {}) }`. Retry: yes.
        - `salons.updatePolicy(scope, patch)`: transaction: `ensureSandbox`; `update app.demo_sandboxes set salon_overrides = salon_overrides || ${sql.json(pickPolicyFields(patch))}, updated_at = now() where id = ${key}`; then return `salons.get(scope)`.
        - Every method body runs inside `guard`.
      - `index.ts`: `import "server-only";` `export const postgresRepos = (): Repos => createPostgresRepos({ sql: getSql(), salonId: DEMO_SALON_ID });` and `export async function pingDatabase(): Promise<boolean>`: `select 1 from app.salons where id = ${DEMO_SALON_ID}` returns one row → `true`; no row or any error → `false` (log `db.ping_failed` with the error class name).
    - Done when: `npm run typecheck` and `npm run lint` pass. Behaviour is proved in step 12.

11. **Seed function, seed script, audit script**
    - Files: new `src/server/repos/postgres/seed.ts`, `scripts/db/seed-demo.ts`, `scripts/db/lib/audit.ts`, `scripts/db/audit.ts`.
    - Change:
      - `seed.ts` (no `server-only`; imports only `./mapping`, `@/server/demo/seed-data`, types): `export async function seedDemo(sql, opts?: { salonId?: string; salon?: SalonConfig; intakes?: IntakeRecord[] }): Promise<{ salon: 1; intakes: number }>`. In one transaction: upsert the salon row by `id` with `is_demo = true` (`on conflict (id) do update` of every column); for each intake `insert … (salon_id, sandbox_id null, source 'seed', …) on conflict (salon_id, public_id) where sandbox_id is null do update set` every data column; delete shared `source = 'seed'` rows of that salon whose `public_id` is not in the list. Idempotent. Never touches sandboxed rows.
      - `seed-demo.ts`: `loadLocalEnv()`, `openScriptDb()`, log the target, call `seedDemo(sql)`, log `seeded 1 salon, 3 intakes`, end.
      - `lib/audit.ts`: `export async function auditSecurity(sql): Promise<string[]>` returns a list of problems (empty = pass): schema `app` exists; every table in it has `relrowsecurity = true`; no table in it has a policy in `pg_policies` (3a defines none); the schema's `nspacl` and every table's `relacl` grant nothing to any role other than the object's owner (read with `aclexplode`; this covers `PUBLIC` and every API role at once); and, for each of `anon`, `authenticated`, `service_role` that exists, `has_schema_privilege(role, 'app', 'USAGE')` is false. `audit.ts` (CLI) prints each problem and exits 1 if any.
    - Done when (local `coatshield` database migrated): `npm run db:seed` prints `seeded 1 salon, 3 intakes`, twice in a row; `docker compose exec -T db psql -U postgres -d coatshield -Atc "select count(*) from app.intakes where sandbox_id is null"` prints `3`; `npm run db:audit` exits 0.

12. **Database tests**
    - Files: `vitest.config.mts`; new `tests/db/env.ts`, `tests/db/global-setup.ts`, `tests/db/helpers.ts`, `tests/db/require.test.ts`, `tests/db/migrate.test.ts`, `tests/db/postgres-repos.test.ts`, `tests/db/security.test.ts`, `tests/db/unavailable.test.ts`.
    - Change:
      - `vitest.config.mts`: add `"tests/db/**/*.test.ts"` to `include`; add `globalSetup: ["tests/db/global-setup.ts"]`.
      - `env.ts`: loads `.env.test.local` with `process.loadEnvFile` in try/catch; exports `TEST_DB_URL = process.env.TEST_DATABASE_URL || undefined` and `assertLocalTestUrl(url)`, which throws unless the hostname is `localhost` / `127.0.0.1` / `::1` / `postgres` and the database name ends in `_test`.
      - `global-setup.ts` (imports the runner and `seedDemo` by relative path if the `@/` alias does not resolve in a global setup file, **needs verification**): if `TEST_DB_URL` is unset, return. Otherwise `assertLocalTestUrl`, connect (`max: 1`), `drop schema if exists app cascade`, run `migrate` from `scripts/db/lib/migrate.ts`, run `seedDemo(sql)`, end.
      - `helpers.ts`: `describeDb = TEST_DB_URL ? describe : describe.skip`; `openTestSql()` (asserts local, `prepare: false`, `max: 4`); `createTestSalon(sql, seeds: IntakeRecord[])` inserts `TEST_SALON` under `crypto.randomUUID()` via `seedDemo(sql, { salonId, salon: { ...TEST_SALON, slug: \`test-${salonId.slice(0, 8)}\` }, intakes: seeds })` and returns `{ salonId, slug }`; `afterAll` closes the client.
      - `require.test.ts` (always runs): when `process.env.REQUIRE_DB_TESTS === "1"`, expect `TEST_DB_URL` to be defined.
      - `migrate.test.ts` (`describeDb`; global setup has already migrated the schema): calling `migrate` again with the real directory returns `applied: []`; calling it with a temporary copy of the directory in which one byte of the applied file is changed rejects with "was changed after it was applied"; calling it with a temporary copy that contains one extra file and `statusOnly: true` returns that file under `pending` and leaves `app.schema_migrations` unchanged.
      - `postgres-repos.test.ts` (`describeDb`):
        - The shared contract: `repoContract("postgres", () => ({ repos, baseline: 2, scopeA: { sandboxId: newDemoSid(Date.now()) }, scopeB: { sandboxId: newDemoSid(Date.now()) } }))`, where the test salon was created with two seeds (`makeIntakeRecord` with ids `cs-seeda`, `cs-seedb`, `createdAt` in 2026, and `salonSlug` equal to the test salon's slug). **The contract file itself changes in one way only**: `ContractSubject` gains optional `salonSlug?: string`, and `newRecord()` becomes a function of the subject that passes `salonSlug` to `makeIntakeRecord` when given. JSON and memory subjects do not set it and behave exactly as before.
        - Seed copy: patching `cs-seeda` in scope A leaves it unchanged for scope B and for `{ sandboxId: null }`; removing it in A leaves it visible elsewhere; `select count(*)` of shared rows is still 2.
        - Cap: with `limits.intakesPerSandbox = 3`, four adds leave 3 own cards plus 2 seeds, and the oldest own card is gone.
        - Expiry: after `update app.demo_sandboxes set expires_at = now() - interval '1 minute' where id = sandboxKey(sid)`, `list` and `salons.get` for that scope equal the `null` scope's; after a write from a brand-new scope in the same salon the expired row no longer exists.
        - Sandbox cap: with `limits.maxSandboxes = 3`, writes from 5 new scopes leave 3 sandbox rows for that salon, and the latest scope still sees its card.
        - Byte cap: with `limits.maxBytes` set just above two records' `payload_bytes`, a third scope's add evicts the least recently updated other sandbox.
        - Concurrency: `Promise.all` of 5 `add` calls from one new scope → `list` has `baseline + ` min(5, cap) cards and exactly 2 seed copies.
        - Cascade: deleting the sandbox row deletes its intakes.
        - Unknown salon: `createPostgresRepos({ sql, salonId: crypto.randomUUID() }).salons.get(...)` rejects.
        - Stored key: no row in `app.demo_sandboxes` has `id` equal to the raw sid.
      - `security.test.ts` (`describeDb`): `auditSecurity(sql)` returns `[]`; inside a transaction `set local role anon` then `select * from app.intakes` rejects with SQLSTATE `42501`; same for `authenticated` and `service_role`, and for `insert into app.salons`.
      - `unavailable.test.ts` (no database needed): `createPostgresRepos` over `postgres("postgres://u:p@127.0.0.1:1/x", { connect_timeout: 2, max: 1 })` → `intakes.list({ sandboxId: null })` rejects with an `HttpError` whose `status` is 503 and `code` is `service_unavailable`.
    - Done when: with `npm run db:up` running and `.env.test.local` containing `TEST_DATABASE_URL`, `npx vitest run tests/db` passes with 0 skipped; with the variable removed, `npx vitest run tests/db` passes with the `describeDb` suites reported as skipped; `REQUIRE_DB_TESTS=1` without the variable fails `require.test.ts`.

13. **Health check and container switch**
    - Files: new `src/server/services/health.ts`, `src/app/api/v1/health/route.ts`; `src/server/container.ts`, `src/shared/api/dto.ts`, `src/shared/api/paths.ts`, `tests/unit/shared/paths.test.ts`, `tests/api/routes.ts`; new `tests/api/health.test.ts`.
    - Change:
      - `dto.ts`: `export interface HealthResponse { ok: true; store: "postgres" | "json"; }`. `paths.ts`: `health: \`${API_BASE}/health\``.
      - `health.ts`: `createHealthService({ store, ping }: { store: "postgres" | "json"; ping: () => Promise<boolean> })` with `async check(): Promise<HealthResponse>` that returns `{ ok: true, store }` when `ping()` is true and throws `serviceUnavailable()` otherwise.
      - `container.ts`: `const usePostgres = Boolean(serverEnv.databaseUrl()); const repos: Repos = usePostgres ? postgresRepos() : jsonRepos;` pass `repos` to the three services; `export const healthService = createHealthService({ store: usePostgres ? "postgres" : "json", ping: usePostgres ? pingDatabase : async () => true });`. Update the header comment.
      - `route.ts`: `export const dynamic = "force-dynamic";` `GET` → `handle("GET /api/v1/health", async () => jsonNoStore(await healthService.check() satisfies HealthResponse))`. No request data is read.
      - `tests/api/health.test.ts`: without `DATABASE_URL`, `GET` returns 200 `{ ok: true, store: "json" }` with `cache-control: private, no-store`.
    - Done when: `npx vitest run tests/api tests/unit` passes; `npm run lint` passes (the route imports only `@/server/container`, `@/server/http`, `@/shared/api/dto`).

14. **The API on Postgres, end to end at handler level**
    - Files: new `tests/db/api-postgres.test.ts`.
    - Change (`describeDb`): in `beforeAll`, `vi.stubEnv("DATABASE_URL", TEST_DB_URL)`, `vi.resetModules()`, then dynamically import `../api/routes`. Tests, using `tests/helpers/visitor.ts`:
      1. `GET /health` → 200 `{ ok: true, store: "postgres" }`.
      2. Anonymous `GET /intakes` → ids `cs-101`, `cs-102`, `cs-103`, no `Set-Cookie`.
      3. Visitor A submits `validIntakeBody()` → 201; A lists 4 cards, visitor B and an anonymous visitor list 3.
      4. A patches `cs-101` to `approved` and deletes `cs-102`; B still sees `cs-101:pending` and `cs-102`.
      5. A `PUT /salon { dematRatePer15Min: 33 }`; A reads 33, B reads 20; `slug` is `kumo-atelier` for both.
      6. B patching A's card id → 404.
      7. A second module instance sees A's card: `vi.resetModules()`, re-import the routes, list as A → still 4 cards (this is the cross-instance property the JSON store lacks).
    - Done when: `npx vitest run tests/db/api-postgres.test.ts` passes against the local database.

15. **Bundle check and production-build smoke test**
    - Files: new `scripts/check-client-bundle.mjs`, `scripts/smoke-db.mjs`.
    - Change:
      - `check-client-bundle.mjs`: walk `.next/static/**/*.js`; exit 1 and print the file name if any file contains one of `DATABASE_URL`, `DATABASE_MIGRATION_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `service_role`, `app.demo_sandboxes`, `postgres://`, `postgresql://`. Print `client bundle clean (<n> files)` otherwise. Exit 1 if `.next/static` does not exist.
      - `smoke-db.mjs`: requires `TEST_DATABASE_URL` (exit 1 if unset; refuses non-local hosts with the same rule as the tests). Spawns `next start -p 3100` with `DATABASE_URL` set to it and `AI_PROVIDER=demo`; polls `http://127.0.0.1:3100/api/v1/health` for up to 30 s until it returns `{ ok: true, store: "postgres" }`; then `GET /api/v1/intakes` and expects 3 intakes; kills the server; exits non-zero on any mismatch. This is the only check that the driver works inside Next's production server build.
    - Done when: after `npm run build`, `npm run check:bundle` prints `client bundle clean`; with the local test database migrated and seeded, `npm run smoke:db` exits 0.

16. **CI**
    - Files: `.github/workflows/ci.yml`.
    - Change: in job `check`: `timeout-minutes: 15`; add
      ```yaml
      services:
        postgres:
          image: postgres:17
          env:
            POSTGRES_PASSWORD: postgres
            POSTGRES_DB: coatshield_test
          ports: ["5432:5432"]
          options: >-
            --health-cmd "pg_isready -U postgres" --health-interval 5s
            --health-timeout 5s --health-retries 10
      ```
      and job env `TEST_DATABASE_URL: postgres://postgres:postgres@localhost:5432/coatshield_test`, `REQUIRE_DB_TESTS: "1"` (throwaway credentials for a container that lives for one job; no GitHub secret is used). Steps after `npm ci`: `npm run db:migrate` twice, `npm run db:seed`, `npm run db:audit`, each with `env: DATABASE_MIGRATION_URL: ${{ env.TEST_DATABASE_URL }}`; then the existing lint, typecheck, test, build; then `npm run check:bundle`; then `npm run smoke:db` (the test run's global setup leaves the schema migrated and seeded).
    - Done when: the pushed branch's run is green and its log shows `up to date (1 applied, 0 pending)`, the `tests/db` files as passed (not skipped), `client bundle clean`, and the smoke step passing. `gh run view --log` shows them.

17. **Production migration workflow**
    - Files: new `.github/workflows/db-migrate.yml`.
    - Change: `on: workflow_dispatch` with inputs `target` (choice: `production`, `preview`; default `production`) and `confirm` (string). `permissions: contents: read`. `concurrency: { group: db-migrate-${{ inputs.target }}, cancel-in-progress: false }`. One job, `environment: ${{ inputs.target }}`, `timeout-minutes: 10`, `if: inputs.confirm == 'migrate' && (inputs.target != 'production' || github.ref == 'refs/heads/main')`. Steps: checkout, setup-node (`.nvmrc`, npm cache), `npm ci`, `npm run db:migrate -- --status`, `npm run db:migrate`, `npm run db:seed`, `npm run db:audit`, all with `env: DATABASE_MIGRATION_URL: ${{ secrets.DATABASE_MIGRATION_URL }}`. No step echoes the variable.
    - Done when: `gh workflow view db-migrate.yml` shows the workflow after merge; running it without the secret configured fails at the first `db:migrate` with "DATABASE_MIGRATION_URL is not set" (proves it cannot run against nothing). The real run is an owner action.

18. **Function region**
    - Files: `vercel.json`.
    - Change: add `"regions": ["yul1"]` (Montreal, next to Supabase `ca-central-1`). **Needs verification** by the implementer in Vercel's documentation: the key name, that `yul1` is a valid region, and that the Hobby plan allows choosing it. If the owner picked another database region (Open question 2), use the nearest Vercel region instead (`us-east-1` → `iad1`, `us-west-1` → `sfo1`). If it cannot be verified, leave `vercel.json` unchanged and list "set the function region in Vercel → Settings → Functions" under Owner actions in the Review notes.
    - Done when: the preview deployment for the branch builds; `curl -sI https://<preview-url>/api/v1/health` shows an `x-vercel-id` header whose function region segment is `yul1` (the owner or the orchestrator can run this; it sends no data).

19. **Documentation**
    - Files: `README.md`, `docs/07-handoff-roadmap-and-next-steps.md`, `.claude/agents/planner.md` is **not** touched.
    - Change: README: replace the "Instance-local storage" bullet with the two modes (JSON when `DATABASE_URL` is unset; Postgres when set), add a "Database" section: `npm run db:up`, `.env.local` / `.env.test.local` values for local Docker, `npm run db:migrate`, `npm run db:seed`, how production is migrated (Actions → DB migrate), the release order (migrate, then deploy), and the rule that applied migration files are never edited. Add the new layer row `src/server/repos/postgres/**` to the layers table. docs/07: one line above the draft SQL saying it is superseded by `supabase/migrations/` and this plan.
    - Done when: `git grep -n "Instance-local storage" README.md` returns nothing; `git grep -n "db:migrate" README.md` returns at least one line.

20. **Full verification**
    - Run the Verification section. Record command output summaries, the installed versions of `postgres` and `tsx`, and every "needs verification" item's outcome in a "Review notes" section.

## Data, API & i18n changes

- **Storage**: new schema `app` with `salons`, `demo_sandboxes`, `intakes`, `schema_migrations` (step 5). Seed: one salon (`kumo-atelier`, fixed id `00000000-0000-4000-8000-000000000001`) and three shared intakes.
- **Types**: `IntakeRecord`, `SalonConfig` and the repo interfaces are unchanged. `ApiErrorCode` gains `"service_unavailable"`. New `HealthResponse`.
- **API**: new `GET /api/v1/health` → 200 `{ ok: true, store: "postgres" | "json" }`, or 503 `{ error, code: "service_unavailable" }` when Postgres is configured and unreachable or unseeded. Existing routes: same shapes; they can now answer 503 with that code. One visible difference on Postgres: seed cards' `createdAt` is returned in UTC form (`2026-11-30T17:15:00.000Z` instead of `…09:15:00-08:00`); the instant is the same and the desk formats it with `Date`.
- **Env vars**:

  | Name | Read by | Where it is set | Secret |
  | :--- | :--- | :--- | :--- |
  | `DATABASE_URL` | `src/server/config/env.ts` only | Vercel (Production, optionally Preview); `.env.local` for local Docker | Yes |
  | `DATABASE_MIGRATION_URL` | `scripts/db/*` only | GitHub Environment secret; `.env.local` for local Docker | Yes |
  | `TEST_DATABASE_URL`, `REQUIRE_DB_TESTS` | `tests/db/*`, `scripts/smoke-db.mjs` | `.env.test.local`; CI workflow file | No (local container only) |

- **i18n**: no new user-visible strings in 3a.

## Security & privacy

- **Tenant isolation**: every query filters by `salon_id` and by the sandbox predicate; the contract test and step 12's tests prove scope isolation. Seed rows are never written by a demo request (shared rows are only written by `seedDemo`).
- **No browser access to the database**: tables are in a schema the Data API does not expose; RLS is on with no policies; privileges are revoked from `anon`, `authenticated`, `service_role`; `auditSecurity` checks this in tests, in CI and against the real database on every migration run. No `NEXT_PUBLIC_*` variable is added.
- **Secrets**: the two URLs are read only in `env.ts` and in scripts; lint blocks `process.env` everywhere else in `src`; `server-only` guards `client.ts` and `index.ts`; `check:bundle` fails the build if a secret name or a connection string reaches `.next/static`. Scripts print only `host:port/database`. Neither the implementer nor the orchestrator is given a production value.
- **Injection**: all SQL in `src` is tagged-template; `.unsafe(` is lint-banned in `src`. The runner's `unsafe` call executes only files from the repo.
- **Cookie secrecy**: the database holds `sha256(sid)`, not the cookie.
- **PII**: demo rows still contain whatever a visitor typed (name, phone, signature image, inline photo). They are unreachable after 24 h and deleted at the next sandbox creation. No PII is logged: new log events carry only `code` and `errName`.
- **Transport**: `ssl: "require"` encrypts but does not verify the server certificate. Verifying it needs Supabase's CA certificate in the repo; left as a follow-up (Open question 8).
- **Abuse**: the per-sandbox, per-salon and byte caps bound database growth. Rate limiting remains Phase 7.
- **Input**: unchanged zod validation. Its `text()` helper already rejects NUL characters, which Postgres `text` / `jsonb` cannot store.

## Verification

- `npm run check` passes without a database (database suites skipped) and with one (0 skipped).
- With `npm run db:up`: `npm run db:migrate`, `npm run db:seed`, `npm run db:audit`, `npx vitest run tests/db`, `npm run build`, `npm run check:bundle`, `npm run smoke:db` all exit 0.
- CI run on the branch is green with the database steps visible in the log.
- Manual, local (`DATABASE_URL` set to the local `coatshield` database in `.env.local`, `npm run dev`):
  1. `/intake/kumo-atelier` → submit the sample dog → `/dashboard` shows 4 cards.
  2. Stop and restart `npm run dev` → the card is still there (it was not with the JSON store on Vercel).
  3. A private window shows 3 cards.
  4. Change the demat rate on the desk → the intake waiver shows the new rate in this browser only.
  5. Remove `DATABASE_URL` → restart → the app runs on the JSON store; `/api/v1/health` says `"store":"json"`.
- After the owner actions (production): `curl -s https://coatshield.vercel.app/api/v1/health` → `{"ok":true,"store":"postgres"}`; submit on a phone, open the desk on the same phone twice a few minutes apart → the card is there both times.

## Owner actions

Nothing below is done by the implementer or the orchestrator. Do not paste any value into chat, an issue, or a file in the repo.

**For 3a**

1. Decide Open questions 1 to 5 (defaults apply if no answer).
2. Create a Supabase project: name `coatshield-prod`, region **Canada (Central)** (done 2026-12-02 in **West US (Oregon)** instead; see Owner decision 2), a generated database password kept in your password manager. Note the Postgres major version shown in Project Settings → Infrastructure; if it is not 17, tell the implementer (CI should match).
3. In Supabase → Project Settings → Data API: confirm "Exposed schemas" does **not** contain `app` (leave the default). Never add it.
4. In Supabase → Connect, copy two connection strings (with the password filled in):
   - **Transaction pooler** (port 6543) → Vercel → Project → Settings → Environment Variables → `DATABASE_URL`, environment **Production** only, marked Sensitive. Do not add it yet; see step 7.
   - **Session pooler** (port 5432) → GitHub → repo → Settings → Environments → new environment `production`. **Before adding any secret:** under "Deployment branches and tags" choose "Selected branches and tags" and add exactly one rule, the branch `main`, with no tag rule. Any workflow on any branch can name an environment, so this rule is what keeps the database-owner credential away from code that is not yet on `main`; the `main` check inside `db-migrate.yml` protects only that one workflow. Then add the secret `DATABASE_MIGRATION_URL`. Optionally add yourself as a required reviewer for that environment.
5. If you want previews on a real database (Open question 4): create a second project `coatshield-dev` the same way; its transaction-pooler string goes to Vercel `DATABASE_URL` for **Preview**; its session-pooler string goes to a GitHub environment `preview` as `DATABASE_MIGRATION_URL`, after restricting that environment's deployment branches the same way (only `main`, no tag rule). Otherwise do nothing: previews keep using the JSON store.
6. Merge the 3a pull request. With no `DATABASE_URL` in Vercel, production keeps running on the JSON store.
7. GitHub → Actions → **DB migrate** → Run workflow on `main`, target `production`, confirm `migrate`. When it is green, add `DATABASE_URL` in Vercel (step 4) and redeploy production.
8. Check: open `https://coatshield.vercel.app/api/v1/health` (expect `"store":"postgres"`), then in a terminal run `curl -i "https://<project-ref>.supabase.co/rest/v1/intakes" -H "apikey: <publishable/anon key>"` and confirm it does **not** return rows (expect an error such as 404 or "schema must be one of…").
9. Local development needs no production value. `.env.local` only ever contains the Docker URL from `.env.example`.
10. Optional, free tier: point a free uptime monitor at `/api/v1/health` every 5 to 10 minutes. It alerts you if the project is paused and its queries count as activity (**needs verification** that this prevents pausing).

**For 3b (later)**

11. Supabase → Storage → New bucket `intake-files`: **Public off**, file size limit 2 MB, allowed MIME types `image/jpeg, image/png, image/webp`. Same in `coatshield-dev` if it exists.
12. Vercel env vars, Sensitive, Production (and Preview from the dev project): `SUPABASE_URL` (the project URL), `SUPABASE_SERVICE_ROLE_KEY` (Project Settings → API keys → the secret / service-role key; never the publishable one), `CRON_SECRET` (a random string of 32+ characters you generate). `SUPABASE_STORAGE_BUCKET` only if the bucket is not named `intake-files`.
13. Run **DB migrate** again (3b adds the `files` table) before deploying 3b.

## Out of scope

- Accounts, `salon_members`, RLS policies for logged-in users, slug-driven tenancy, `/demo` route (Phase 4).
- `clients`, `pets`, `waivers`, `usage_events` tables; waiver text snapshot and hash; retention rules for real salons; delete/export per client (Phases 4b, 5, 7).
- File storage and any change to `src/app/**` pages (3b).
- Rate limiting, quotas, live AI (Phase 7).
- A dedicated least-privilege database role; certificate verification for the database connection (Open question 8).
- Supabase branching, point-in-time recovery, read replicas.
- Playwright (Phase 2b, separate plan). If 2b's e2e job exists when 3a merges, it keeps running on the JSON store; pointing it at the CI database is a follow-up.
- Removing the JSON store. It stays as the no-database fallback.

## Owner decisions (2026-12-01)

| # | Question | Decision |
| :- | :--- | :--- |
| 1 | Provider | **Supabase** (Postgres + private Storage behind our server layer). |
| 2 | Region | **Changed 2026-12-02: West US (Oregon, `us-west-2`)**, because the `coatshield-prod` project was created there and the owner chose to keep it. Vercel functions are pinned to `pdx1` (Portland, `us-west-2`, verified on vercel.com/docs/regions, last updated 2026-08-11). Client data is therefore stored in the US. Revisit before the first real Canadian salon (Phase 4) if Canadian residency becomes a requirement. The original decision was Canada (Central) with `yul1`; the steps below that mention Canada describe that original decision. |
| 3 | Tier | **Free now** with a free uptime monitor on `/api/v1/health`; **Pro before the first real salon (Phase 4)**. |
| 12 | Demo vaccine documents (3b) | **Not stored in demo mode**: as today, a demo visitor's vaccine document never leaves the browser. Vaccine-document storage starts with real salon accounts (Phase 4+). Coat photos and signatures are stored for the demo as planned. This overrides the planner's default. |
| — | Local database | Owner approved starting Docker Desktop on the development machine for the local `postgres:17` container. |

Other open questions: defaults stand.

## Open questions

Owner decisions first; each has the default this plan uses.

1. **Provider.** Supabase (Postgres + Auth + Storage, one vendor) or Neon/Vercel Postgres plus separate storage and auth. **Default: Supabase** (roadmap decision 3). The repos need only a Postgres URL and 3b's storage sits behind a port, so changing provider later is contained.
2. **Region.** **Default: Supabase Canada (Central) with Vercel functions pinned to Montreal (`yul1`).** Whether Canadian residency is legally required for BC private-sector data is unverified (roadmap decision 8); it removes a sales objection either way. Needs verification: the region is offered on the free tier.
3. **Free or paid tier.** From memory, unverified: the free tier pauses a project after about a week without activity, allows two projects, 500 MB database, 1 GB storage, and has no backups; Pro is about US$25 per month with daily backups and no pausing. A paused project means every demo request answers 503 until you press Restore in the dashboard. **Default: free tier now, with the uptime monitor from Owner action 10; move to Pro before the first real salon (Phase 4).**
4. **Previews.** Preview deployments (a) keep the JSON store, (b) use a second free project `coatshield-dev`, or (c) share production. **Default: (b) if the free tier allows a second project, otherwise (a). Never (c).**
5. **Backups.** **Default: none before Phase 4** (the database holds only seed data that `npm run db:seed` recreates and demo rows that expire in 24 h); daily backups (Pro) from Phase 4; point-in-time recovery not before paying salons.
6. **Production migration trigger.** Manual workflow, automatic on merge to `main`, or run from your laptop. **Default: manual workflow.**
7. **Deferring tables.** The roadmap lists `clients`, `pets`, `waivers`, `files`, `salon_members`, `usage_events` under Phase 3. This plan creates only what the code uses (`salons`, `demo_sandboxes`, `intakes`; `files` in 3b) and leaves the others to the phase that first writes them. **Default: defer.** The alternative adds about three days to 3a for tables nothing reads.
8. **Database hardening.** A dedicated least-privilege role for the app instead of the owner role, and `verify-full` TLS with Supabase's CA. **Default: not in Phase 3; do both in Phase 4, before real data.**
9. **Database down.** Answer 503, or silently fall back to the JSON store. **Default: 503.**
10. **Postgres version in CI.** **Default: 17**; change the image tag if the Supabase project shows another major version.
11. **Inline photos until 3b.** After 3a, photos still travel as data URLs and are stored inside `intakes` rows, so the 3-card cap and the 1.2 MB body cap stay. **Default: accept; 3b follows immediately.**
12. **3b: vaccine documents on the demo.** Today a vaccine document never leaves the browser in demo mode. Storing it (as the roadmap asks) means strangers' vet records sit in the bucket for up to 24 h. **Default: store it, delete with the sandbox, and say so in the demo banner in four languages.** Alternative: store vaccine documents only for real salons (Phase 4).
13. **3b: when the photo is uploaded.** At photo selection (one upload, but data leaves the browser before the waiver is signed and abandoned intakes leave orphans) or at submit. **Default: at submit; the AI check routes keep their small inline copy until Phase 7 revisits it.**
14. **3b: signed read link lifetime.** **Default: 1 hour.**

## Phase 3b outline: file storage

Own plan, own branch (`feat/phase-3b-files`), after 3a is live. Estimated 6 to 8 working days.

**Design**

- A `FileStore` port in `src/server/files/types.ts`: `createUpload({ path, contentType, maxBytes }) → { url, method, headers, expiresAt }`, `stat(path)`, `signRead(paths[], ttlSeconds) → Map<path, url>`, `put(path, bytes, contentType)` (server-side, for signatures), `remove(paths[])`, `removePrefix(prefix)`.
  - `supabase` implementation: plain `fetch` to the Storage REST API with the service-role key (no SDK in the browser, none needed on the server; **needs verification** of the endpoints for signed upload, signed read, object info and delete, of whether a signed upload link's lifetime is configurable (from memory it is fixed at 2 hours), and of upsert on signed uploads). Lint: the Supabase host and key are reachable only from `src/server/files/supabase/**`.
  - `local` implementation: files under the JSON store's data directory, served by our own routes (`PUT /api/v1/uploads/[id]/blob`, `GET /api/v1/files/[id]` with a signed, expiring token). Used when `SUPABASE_URL` is unset (local dev, tests, previews on the JSON store), so the browser has one code path.
  - A shared `FileStore` contract test, run against `local` always and against a local Supabase stack (`npx supabase start`, storage only) in a separate CI job (**needs verification**: start time and which services can be excluded). If that job is impractical, the fallback is a recorded-HTTP test of the adapter plus an owner-run check on `coatshield-dev`.
- A `FileRepo` added to `Repos` (`files`): JSON, memory and Postgres implementations with their own contract test. Migration `app.files`: `id uuid`, `salon_id`, `sandbox_id` (cascade), `intake_public_id`, `kind` (`coat_photo`, `vaccine_doc`, `signature`), `storage_path` unique, `content_type`, `size_bytes`, `status` (`pending`, `ready`), `created_at`, `delete_after`. RLS on, no grants, same audit.
- **Paths**: `{scope}/{intake}/{kind}`, where scope is `demo-<first 32 hex of the sandbox key>` for sandboxes and the salon id for real salons (Phase 4). One object per kind per intake (re-selecting a photo replaces it). The bucket is private; no object ever has a public URL.
- **Upload flow** (at submit, Open question 13): the browser keeps a downsized `Blob` in memory. On submit it calls `POST /api/v1/uploads` once with `[{ kind, contentType, sizeBytes }]`; the server ensures the session, allocates the intake id, inserts `pending` file rows and returns one short-lived upload target per file; the browser `PUT`s each blob straight to storage; then `POST /api/v1/intakes` sends `{ draftId, coatPhotoFileId, vaccineFileId? }` plus the signature inline. The service checks that each file row belongs to this scope and draft, calls `stat` to confirm the object exists and is within the size limit, checks the first bytes are a JPEG/PNG/WebP header, uploads the signature server-side with `put`, marks rows `ready`, and stores file ids on the intake instead of data URLs. Sample photos (`/images/*.jpg`) stay as paths.
- **Read flow**: `intakeService.list` collects the file paths of the cards it returns, calls `signRead` once, and the DTO's `coatPhotoUrl` and `waiver.signatureDataUrl` carry signed links (the DTO shape and the desk's `<img>` tags do not change). Storage paths never leave the server (`toIntakeDTO` already names every field).
- **What changes in browser downsizing** (`src/lib/image-downscale.ts`): output a JPEG `Blob` (`canvas.toBlob`) with a byte ceiling instead of a data URL with a character ceiling; coat photo long edge 1280 → 1600 px, ceiling 1.2 MB; vaccine document 1600 → 2000 px, ceiling 1.5 MB. The 640 px breed-detection copy and the small inline copy for the AI check routes stay data URLs. `BODY_LIMITS.intakeCreate` drops from 1.2 MB to about 350 KB (signature only); the coat-photo data-URL branch of `CoatPhotoSchema` is removed.
- **Retention for demo files**: `delete_after` = the sandbox's `expires_at`; `pending` rows never attached to an intake get 2 hours. A cleanup service removes storage objects first, then rows, then expired sandboxes. It runs from `GET /api/v1/internal/cleanup`, protected by `CRON_SECRET`, scheduled daily by Vercel Cron in `vercel.json` (**needs verification**: Hobby-plan cron limits and the header Vercel sends), and opportunistically on sandbox creation. A weekly sweep lists `demo-*` prefixes with no live sandbox and removes them, so a failed delete cannot leave files behind. Retention for real salons is Phase 5.
- **Env** (all read in `env.ts`, none public): `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET` (default `intake-files`), `CRON_SECRET`. `check:bundle` already fails on the key's name.
- **Caps after 3b**: list responses no longer carry images, so `MAX_INTAKES_PER_SANDBOX` can rise (proposed 10) and `PG_DEMO_MAX_BYTES` can drop; a storage byte cap per salon replaces it.

**Steps (outline; each gets files and a "Done when" in the 3b plan)**

1. `FileStore` port, `local` implementation, contract test. Done when: `npx vitest run tests/unit/server/file-store.test.ts` passes.
2. `app.files` migration, `FileRepo` in three implementations, contract test. Done when: `npx vitest run tests/db tests/unit/server/repos.test.ts` passes; `npm run db:audit` exits 0.
3. Env additions and the Supabase `FileStore` adapter with lint boundary. Done when: lint-boundary tests pass; adapter tests pass against the local stack or recorded HTTP.
4. Upload service and `POST /api/v1/uploads` (+ local blob routes), schemas, DTOs, paths. Done when: route tests cover wrong scope, wrong kind, oversize, wrong magic bytes, expired draft, replay.
5. Intake create with file ids; signature stored server-side; record and DTO mapping; signed links on list. Done when: a handler-level test shows no `data:` URL and no storage path in `GET /intakes` for an uploaded card, and a second visitor cannot obtain a link for it.
6. Browser: `Blob` downsizing, upload-on-submit with progress and retry, error strings in en / zh / ja / ko, demo banner sentence about 24-hour deletion in four languages. Done when: `npm run check` passes and the Playwright intake test (if 2b has landed) uploads a 4000×3000 fixture.
7. Cleanup service, cron route, `vercel.json` cron entry. Done when: a test with a fake clock shows objects, rows and sandboxes removed in that order, and the route answers 401 without the secret.
8. Remove inline-photo paths and tighten body caps; raise the per-sandbox cap. Done when: `git grep -n "coatPhotoChars" src` returns nothing.
9. CI job for storage; README; verification on `coatshield-dev`, then production (owner actions 11 to 13). Done when: a real phone photo submitted on production appears on the desk, and its link returns 400/403 after the lifetime passes (`curl -I`).

## Deviations

Implementation of 3a (steps 1 to 20) on `feat/phase-3a-database`, 2026-12-01, Node v24.15.0, Windows 11. 3b is not implemented.

1. **Versions.** `postgres` resolved to **4.2.0** (`npm ls postgres tsx`) and `tsx` to **4.23.15**. Plan assumptions checked: `postgres` has no runtime dependencies (no `dependencies` field in its `package.json`) and ships its own types. `tsx` was already in the tree through `vite`, and is now a direct dev dependency.
2. **postgres.js 4 is not the v3 the plan had in mind.** It is ES-module-only, and the server (not JavaScript) decides parameter types (`infer: false` by default). Where the query does not fix a type, there is a cast:
   - `${key}::text` in the seed-copy `insert … select`;
   - `${tx.json(picked)}::jsonb` in the overrides merge;
   - `${ids}::text[]` in the seed cleanup and the audit (`sql.array()` no longer exists).

   The driver's README says Supavisor before 2.10 (the transaction pooler on port 6543) hangs on pipelined queries. So the runtime client also sets `max_pipeline: 1` and `query_timeout: 15`.
3. **Connection-error list** (`src/server/repos/postgres/errors.ts`), checked against the installed driver's source (`src/errors.js`, `pool.js`, `startup.js`, `query.js`). It is the plan's list plus:
   - `QUEUE_TIMEOUT` and `QUERY_TIMEOUT` (driver codes);
   - `EAI_AGAIN`, `EHOSTUNREACH` and `ENETUNREACH` (Node socket errors);
   - SQLSTATE `57P02`.

   `guard(fn, { retry })` takes no `op` name, because `LogFields` has no field for one. `db.unavailable` logs `code` (only if it looks like a code) and `errName`.
4. **Step 1 pulled one file forward.** `scripts/check-client-bundle.mjs` (step 15) was written in step 1, because step 1 adds `check:bundle` to `npm run check` and `check` must pass after every step.
5. **Step 4's "Done when".** `grep -rn "Claire Henderson" src` lists two files, not one:
   - `src/lib/waiver-template.ts`, which already had the name before this work (the demo signature);
   - the new `src/server/demo/seed-data.ts`.

   `store.ts` no longer contains it. `git grep` sees `seed-data.ts` only once the file is added to git.
6. **Migration runner.** Beyond the plan:
   - The checksum is taken after normalising CRLF to LF, so a Windows checkout and CI agree. A test covers this.
   - `migrate()` throws unless the client has `max: 1`, because the session lock needs one connection.
   - A failing unlock in `finally` is swallowed, so it cannot hide the real error.
   - Duplicate versions and badly named files are rejected.
   - With pending files, `--status` prints `not up to date (n applied, m pending)` and lists them; with none, it prints `up to date (…)`.
7. **Postgres repos: what differs from the plan.**
   - **Sandbox row lock.** `ensureSandbox` also locks the sandbox row (`select … for update`) and checks that it belongs to this salon. Without the lock, parallel adds to one sandbox could each keep three cards, so the per-sandbox cap would not hold (covered by the concurrency test).
   - **Sandbox cap.** It keeps the `maxSandboxes - 1` most recently updated other sandboxes, ordered by `updated_at desc, id desc`.
   - **Byte ceiling.** It is enforced after the add has committed, on a best-effort basis. A failure is logged as `db.cleanup_failed` (warn) and never turns a saved card into a 503.
   - **Salon slug.** It is read with a scalar subquery in the same statement, not with an extra query.
   - **Local host list.** It also includes `[::1]`, the form `URL.hostname` gives for IPv6.
8. **Database test plumbing.**
   - **`TEST_DATABASE_URL` only.** `tests/db/env.ts` takes only `TEST_DATABASE_URL` from `.env.test.local`, using `util.parseEnv`, not `process.loadEnvFile`. So a `DATABASE_URL` in that file cannot reach the test process. An environment variable that is set (even to `""`) wins over the file.
   - **Paths.** The tests use `import.meta.url`, not `__dirname`.
   - **Global setup imports.** `tests/db/global-setup.ts` imports the runner and `seedDemo` by relative path. `seed.ts`'s own `@/` imports resolved there; this was confirmed by the PGlite runs (item 15).
   - **Security test.** It switches role with `select set_config('role', $1, true)`, which is the parameterised form of `set local role`.
9. **`tests/db/api-postgres.test.ts`.**
   - **Test 7** expects **3** cards for visitor A, not 4: in test 4, A deleted `cs-102`.
   - **Module reset.** After `vi.resetModules()`, the `next/headers` stand-in is a new module instance. So each loaded "instance" also imports `call()` from the same fresh module graph; a `FakeVisitor` is a plain cookie jar shared by reference.
10. **Tests beyond the plan:**
    - `tests/unit/server/health-service.test.ts`;
    - migration runner: a line-ending test and the `max: 1` refusal;
    - `unavailable.test.ts`: a write case and an exact check of the log fields (no URL);
    - mapping: field order and the exact column set;
    - lint probes: `require("postgres")` in the JSON repo, `import("postgres")` in a service, `fs` inside `repos/postgres`, a relative import inside `repos/postgres`;
    - lint rules: `postgres/*` subpaths are banned too.
11. **`tests/setup.ts`.** The temp data directory is now created in `beforeEach`, not at import. A file whose tests are all skipped (the four database suites without `TEST_DATABASE_URL`) runs no `afterAll`, so each run leaked four `coatshield-test-*` directories. The 28 left by this session's runs were deleted. After the fix, `npm run check` leaves none.
12. **`tests/e2e/global-setup.ts`** sets `DATABASE_URL: ""` for the server it starts. The browser suite then stays on the JSON store even if a developer's `.env.local` points at a database (Next does not reload a variable that is set to `""`).
13. **`scripts/smoke-db.mjs`** also refuses to run without a build (`.next/BUILD_ID`) or with port 3100 taken. It ends with `process.exitCode`, not `process.exit()`, because on Windows `process.exit()` while fetch sockets were closing tripped a libuv assertion (`UV_HANDLE_CLOSING`) and gave exit code 127.
14. **Function region: verified** on vercel.com/docs (pages last updated 2026-08-11):
    - the `vercel.json` key is `"regions"`;
    - `yul1` is "ca-central-1, Montréal, Canada";
    - Hobby allows a "Single region";
    - the default is `iad1`.

    `vercel.json` now has `"regions": ["yul1"]`. The preview-deployment `x-vercel-id` check is not done, because nothing was pushed.
15. **Docker never became ready, so no local `postgres:17` run.** `docker version` kept answering "Internal Server Error for API route" for more than 15 minutes; Docker Desktop was left alone. These were **not run**: `npm run db:up`, the `psql` checks of steps 2 and 11, and the `tests/db` suites, `npm run check` and `smoke:db` against Docker. CI (`services: postgres`) is the first real `postgres:17` run.

    **Ad-hoc substitute:** PGlite 0.6.1, which reports "PostgreSQL 19.0 (PGlite 0.6.1)" (Postgres in WASM), was served over the wire protocol by `@electric-sql/pglite-socket` 0.3.1 on 127.0.0.1:54330, database name `coatshield_test`. Both packages were installed in a scratch directory outside the repo and are not in `package.json`. Against it:
    - **Migration scripts:** `db:migrate` printed `applied 20261201000100_init_app_schema.sql`. A second run and `--status` printed `up to date (1 applied, 0 pending)` (exit 0).
    - **Seed:** `db:seed` printed `seeded 1 salon, 3 intakes` twice. 3 shared intakes for the demo salon.
    - **Audit:** `db:audit` printed `audit passed`.
    - **Full Vitest suite, one file at a time:** `TEST_DATABASE_URL=… REQUIRE_DB_TESTS=1 npx vitest run --no-file-parallelism` gave **34 files / 359 tests passed, 0 skipped**, 3 runs in a row. That includes all `tests/db` suites: the repo contract on Postgres, seed copies, caps, expiry, concurrency, cascade, security with the three roles, migrate and the API on Postgres.
    - **Production server:** `npm run smoke:db` passed (`health: ok, store postgres`, `intakes: 3 sample cards`).
    - **Files in parallel** (the default, which is what `npm run check` does): `api-postgres` and `postgres-repos` failed with `unnamed prepared statement does not exist` and permission errors. This fits pglite-socket multiplexing every client connection onto PGlite's single session: another connection's unnamed statement, or a `set_config('role')`, leaks across. Nothing indicates a fault in our code, but the parallel case is **unverified until CI runs** on a real Postgres.

    PGlite is not Postgres 17 on Linux, so this does not replace the plan's checks.
16. **The driver inside Next's production server, without a database:** checked after `npm run build`:
    - `next start` with `DATABASE_URL=postgres://u:p@127.0.0.1:1/x_test` answered **503** `{"error":"Service temporarily unavailable","code":"service_unavailable"}` for `/api/v1/health`, `/api/v1/intakes` and `/api/v1/salon`. That shows `postgres` loads as a server external; a load failure would have been a 500.
    - The log lines were `db.ping_failed` (`errName`) and `db.unavailable` (`code: "ECONNREFUSED"`, `errName`), and the credentials never appeared.
    - `.next/server/app/api/v1/*/route.js.nft.json` traces `node_modules/postgres`.
    - `smoke:db` against the same unreachable database: `health check did not answer 200 within 30 s (last: 503)`, exit 1.
17. **Other "needs verification" items:**
    - **`process.loadEnvFile`:** checked on Node 24. A variable that is already set wins, even when it is `""`.
    - **Next 16:** `serverExternalPackages` is still current (guide read). `pg` is on the automatic list and `postgres` is not.
    - **Not verifiable without Supabase access, left to the owner:** the pooler ports (6543 transaction, 5432 session) and IPv4 support, whether the direct host is IPv6-only, "Exposed schemas" defaults to `public`, the free-tier limits and pausing, and the Supavisor version (which decides whether `max_pipeline: 1` can go).
18. **Not verified:**
    - the CI run, step 16 (`gh run view --log`): not pushed;
    - `db-migrate.yml` failing without its secret, step 17: not merged or run;
    - the preview region, step 18;
    - the manual `npm run dev` checks in Verification.

    Both workflow files parse (`js-yaml`). The CI `check` job runs, in order: migrate, migrate again, seed, audit, lint, typecheck, test, build, `check:bundle`, `smoke:db`.
19. **Small additions:**
    - `compose.yaml`: health check every 2 s with 30 retries.
    - The migration's role block loops over the three names with `format('%I')`.
    - The README "Deploys" rollback note now describes rollback on Postgres too.
    - `.env.example`: a "Database" section and a `TEST_DATABASE_URL` line, all commented out, local Docker values only.

### Verification (step 20, 2026-12-01, Node v24.15.0, Windows)

_The latest results are at the end of "Review round 2 fixes" below; this section is the state before review._

- `npm run check` after every step, all exit 0. Final run: lint 0 errors (the 10 known `<img>` warnings); typecheck OK; Vitest **30 files passed, 4 skipped / 322 passed, 37 skipped** (the four `describeDb` files, no database); build OK; `client bundle clean (24 files)`.
- `npm run test:e2e` (after the last source change): **12 passed** (11.5 s).
- `npx vitest run tests/db` without a database: 2 files passed, 4 skipped (3 passed, 37 skipped). With `REQUIRE_DB_TESTS=1`: `require.test.ts` fails, as intended.
- `npm run db:migrate` with `DATABASE_MIGRATION_URL` empty: `DATABASE_MIGRATION_URL is not set`, exit 1.
- `npx vitest run tests/unit/lint-boundaries.test.ts`: 94 passed.
- `npx vitest run tests/unit/server/postgres-mapping.test.ts`: 9 passed.
- `npx vitest run tests/unit/server/env.test.ts`: 5 passed.
- `git grep -n "Instance-local storage" README.md` prints nothing; `db:migrate` appears in README.
- Database runs: only against PGlite (item 15), not Docker.
- Afterwards: no server on 3100 or 54330, no `coatshield-test-*` or `coatshield-e2e-*` directory left in `%TEMP%`, `data/` unchanged.

### Review round 1 fixes

All 15 findings (codex 1 to 10, agy 11 to 15) are fixed. This section lists what was done and anything done differently from the requested fix.

1. **Test database target (P0).**
   - **One checker for tests and smoke.** New `scripts/lib/test-database.mjs` is used by `tests/db/env.ts` and `scripts/smoke-db.mjs`. `parseTestDatabaseUrl` refuses:
     - any query string or fragment (so `?host=`, `?database=`, `?dbname=`, `?options=`, `?sslmode=` and a bare `?` all fail);
     - more than one host, a host that is not local, or a database name that is not `[A-Za-z0-9_]+_test`;
     - any scheme but `postgres:` / `postgresql:`.
   - **Clients from checked fields.** Test clients are built from the checked fields (`connectTestDb`), never from the URL. The API test's `DATABASE_URL` and the smoke server get `testDatabaseUrlOf(target)`: the same fields as a URL without options.
   - **Database check before use.** `assertTestDatabase` runs `select current_database()` on the same connection before global setup's `drop schema`, and in every suite's `beforeAll`.
   - **Tests:** `tests/unit/test-database-url.test.ts` (17 tests, including that no error message contains the URL, password or host).
   - **Side effect on the stand-in.** The guard rejected the first PGlite stand-in, whose `current_database()` is always `postgres`. The stand-in now creates and opens a real `coatshield_test` database.
2. **Intake page (P1).**
   - The page tracks the salon load as loading, ready or error. Until it succeeds, the waiver box shows a loading or error text, not terms built from defaults, and the clause checkboxes and Submit are disabled; `handleSubmitAll` also returns early.
   - A failed load (non-2xx, or no `salon` in the body) shows `#salon-load-error` with a retry button. The waiver is generated from the loaded salon.
   - **New strings** `demo.loadError`, `demo.retry` and `demo.loading`, in en / zh / ja / ko.
   - **Test:** `tests/e2e/load-errors.spec.ts`. The first `GET /api/v1/salon` answers 503 through `page.route`; then retry, and the waiver shows "Kumo Pet Atelier" and Submit is enabled.
3. **Groomer Desk (P1).**
   - Both responses must be OK and well-formed. A failed load shows `#dash-load-error` with a retry, and the tab count and the four stat tiles show "—" instead of 0.
   - **Test:** the same spec. The first `GET /api/v1/intakes` answers 503; after retry the total is 3.
4. **Sandbox cap under concurrency (P2).**
   - Creating a sandbox takes `select … from app.salons … for no key update` first, so first writes in one salon create sandboxes one at a time. FOR NO KEY UPDATE does not conflict with the foreign-key checks of other writes.
   - **Test:** two sandboxes, then three new scopes at once with `maxSandboxes: 3`; the result is 3 rows.
5. **Expired ids (P2).**
   - `ensureSandbox` uses the issue and expiry times encoded in the id. An id that `parseDemoSid` rejects, or an existing row that the database's clock says has expired, is never written under: the repo throws the new `sessionExpired()`, a 409 with code `session_expired` (added to `ApiErrorCode`).
   - The browser's cookie has expired by then too (its max-age is the remaining lifetime), so the visitor's retry gets a fresh session.
   - The JSON store keeps its old behaviour.
   - **Tests:** an expired cookie value (`add`, `updatePolicy`) gets 409 and creates no row; a write under a sandbox whose row has expired gets 409.
6. **Byte sizes (P2).**
   - `update` rewrites `payload_bytes` (from `payloadBytes(record)`, now shared with `intakeToRow`) in the same transaction.
   - Every write path (add, update, remove, updatePolicy) runs the best-effort byte-ceiling eviction after commit. That covers notes that grow and the seed copies a first write makes.
   - **Test:** a 5,000-character note gets the right `payload_bytes` and evicts the other sandbox.
7. **Migration lock (P2).**
   - `migrate()` reserves one connection (`sql.reserve()`). The session lock, the history reads and every file's transaction (manual `begin` / `commit` on that connection) run on it; a lost connection makes every later query reject.
   - Inside each file's transaction the runner also checks two things: that `pg_locks` still shows this session holding the advisory lock, and that the version is still unapplied. An applied version is skipped and logged.
   - The `max: 1` requirement and its test are gone.
   - **New test** `tests/db/migrate.test.ts`: "two runners at once: the file is applied exactly once". It **fails on the PGlite stand-in**: "bind message supplies 1 parameters, but prepared statement "" requires 0". The stand-in multiplexes both connections onto one session, so the advisory lock is shared and their messages interleave. It needs a real Postgres (CI) to pass.
8. **Missing files (P2).**
   - Status and migrate both compare in both directions. An applied version with no file fails with `Migration <version>_<name>.sql was applied but its file is missing`.
   - **Test:** a copy of the directory without the applied file is rejected by both.
9. **Queue timeout (P2).** The app client sets `queue_timeout: 5` (seconds; it covers `sql.begin` waiting for a connection). `QUEUE_TIMEOUT` was already a connection error.
   - **New unit test** `tests/unit/server/postgres-errors.test.ts` (14 tests): `QUEUE_TIMEOUT` becomes a 503 that logs only `code` and `errName`; a read retries once; other errors pass through unchanged.
10. **Read-only status (P3).**
    - In `--status` mode, `to_regclass('app.schema_migrations')` decides: no table means zero applied, and nothing is created. The CLI counts the history only if the table exists.
    - **Tests:** a recording stand-in for the driver in `tests/unit/migrate-status.test.ts`. On the PGlite stand-in, after `drop schema app cascade`, `db:migrate -- --status` printed `pending …` and `not up to date (0 applied, 1 pending)` (exit 0), and schema `app` still did not exist.
11. **Disappearing sandbox row (P2).**
    - `ensureSandbox` is now a loop of at most 3 passes:
      1. `select … for update` the row;
      2. if there is none, take the salon lock and `insert … on conflict do nothing`;
      3. if the insert did nothing, go round again.
    - Only an existing row of another salon throws "Sandbox belongs to another salon".
    - **Test:** a sandbox deleted under a visitor is recreated on their next write.
12. **`pingDatabase` (P2)** runs its query in `guard(…, { retry: true })`, so a dead socket is retried once before the health check reports unhealthy.
13. **Smoke script (P3).** The stop timer is cleared, and SIGKILL is sent only if the 10-second wait actually expires. A passing run now takes about 1 s in total, with no wait after the server stops.
14. **`pg_isready` (P3).** `compose.yaml` and the CI service use `pg_isready -U postgres -h 127.0.0.1 -d coatshield_test`.
15. **Route-handler lint (P3).** `@/server/demo` and `@/server/demo/**`, the relative regex (`…server/(…|demo)(/.*)?`) and `import()` (`server[/]demo([/].*)?$`) are now banned in `src/app/api/**`. There are 3 new must-fail probes (static, relative, dynamic).

**Results after the fixes**
- `npm run check`: exit 0.
  - Lint: 0 errors (the 10 known `<img>` warnings).
  - Vitest: **33 files passed, 4 skipped / 357 tests passed, 42 skipped** (no database).
  - Build and `client bundle clean (24 files)`.
- `npm run test:e2e`: **14 passed** (12 before, plus the 2 load-error tests).
- **PGlite stand-in** (`coatshield_test`, one file at a time):
  - `TEST_DATABASE_URL=… REQUIRE_DB_TESTS=1 npx vitest run --no-file-parallelism` gave **36 files passed and 1 failed / 398 tests passed and 1 failed**. The failure is the two-runner migration test (item 7).
  - Without that test: `tests/db` **6 files, 44 passed** (1 skipped by the filter).
- **Scripts on the stand-in:**
  - `db:migrate -- --status` on an empty schema, as in item 10;
  - `db:migrate` printed `applied …`, then `up to date (1 applied, 0 pending)` twice;
  - `db:seed` and `db:audit` passed;
  - after `npm run build`, `smoke:db` passed in about 1 s;
  - `smoke:db` with `?host=127.0.0.1` appended failed with "must not have query options", exit 1.
- Not run: Docker `postgres:17` (still unavailable) and running database files in parallel on a real server. Both are left to CI.

### Review round 2 fixes

All 13 findings (codex 1 to 11, agy 12 and 13; agy's P3 on `updatePolicy` is item 8) are fixed. This section lists what was done and anything that differs from the requested fix.

1. **Signature before the terms load (P1).**
   - **No pad until the terms load.** The signature pad is not mounted until the salon's terms have loaded; until then `#signature-unavailable` shows the loading or error text.
   - **Signature cleared on every load.** Every successful load clears the stored signature and remounts the pad (`key={termsVersion}`), so its internal state is cleared too.
   - **Acceptances cleared when the terms change.** If a load brings terms that differ from the ones shown before, the three clause acceptances are cleared and must be ticked again.
   - **Why not on the first load:** the checkboxes start ticked, as before Phase 3, and are disabled until the terms load, so no acceptance can be given against terms that are not on screen.
   - **Terms-change path untested in a browser.** The current UI cannot reach it: a retry is offered only after a failure.
   - **E2E:** before the retry there is no `#waiver-signature-canvas` and `#signature-unavailable` is visible; after it the canvas is there and nothing is signed.
2. **Environment branch rule (P1).** Owner action 4 now requires, before the secret is added, that the GitHub `production` environment allows only the branch `main`, with no tag rule ("Selected branches and tags"), and says why. Owner action 5 says the same for `preview`. The rule is restated in the README "Database" section and in a comment at the top of `db-migrate.yml`.
3. **TLS (P1).**
   - New pure module `src/server/repos/postgres/connection-options.ts`, used by `client.ts` and `scripts/db/lib/connect.ts`. It replaces the two copies of the local-host list.
   - **When the URL decides:** a URL with `sslmode=verify-ca` / `verify-full` or any `sslrootcert` gets no `ssl` option, so the driver uses the URL's own setting. The same applies to a local host with an explicit `sslmode`.
   - **Otherwise:** remote URLs get `require`, even with `sslmode=disable` or `prefer`; local ones get no TLS.
   - **Tests:** `tests/unit/server/connection-options.test.ts` (14 tests, no database). They check the rule and also what the installed driver resolves: `verify-full` stays `verify-full`, and `disable` on a remote host becomes `require`. They also check both real clients: `getSql()` with `DATABASE_URL`, and `openScriptDb()` with `DATABASE_MIGRATION_URL`.
4. **AI mode unknown (P2).**
   - **Retry on every salon-dependent step.** The salon error and its retry (`#salon-load-error`, one shared element) now show on steps 1, 3 and 4.
   - **Waiting for the AI mode:** the coat-photo input, step 1's Continue (which runs the coat check) and the real vaccine-document input stay disabled until the AI mode is known. Both file handlers also return early.
   - The explicit sample-receipt button keeps working.
   - **E2E:** two new tests, one for step 1 and one for step 3; on step 3 the sample still works and the input is enabled after the retry.
5. **Migration order (P2).**
   - The history must be a prefix of the files in name order, in both status and migrate. Otherwise: `Migration <file> sorts before the already applied <file>: give it a version later than every applied migration`.
   - The re-check inside each file's transaction now compares only that file's checksum. Re-running the full comparison there would wrongly trip the new prefix rule.
   - **Tests:** with the database (`tests/db/migrate.test.ts`), and without one (`tests/unit/migrate-status.test.ts`, recording stand-in; no file is applied and no `begin` is sent).
6. **CLI arguments (P2).**
   - `db:migrate` accepts no option (apply) or exactly `--status`. Anything else exits **2** with a usage message, before reading `.env.local` or connecting.
   - **Tests:** `tests/unit/migrate-cli.test.ts` (5 tests, runs the real CLI through tsx). `--stats`, `--status --force`, `status` and `--status=1` are refused, and nothing prints `target`. No option and `--status` both get as far as connecting.
7. **Expiry after a lock wait (P2).** `ensureSandbox` re-reads expiry with `clock_timestamp()` after the row lock (existing sandbox) and after the salon lock (new sandbox), before any change.
   - **Test:** one connection holds the sandbox row lock and moves its expiry to 300 ms ahead. A write waits about 900 ms for the lock and gets 409; the sandbox's card count is unchanged.
   - **Not shown by the stand-in:** the test passes on PGlite, but there the waiting write's whole transaction appears to queue behind the holder, so the old `now()` would likely pass too. Only a real Postgres (CI) shows the difference.
8. **`updatePolicy` (P2, and agy P3).** The salon is read on `tx` inside the write transaction (`getSalon(q, scope)` now takes a connection) and returned after commit. The byte-ceiling cleanup runs after commit and never throws.
   - **Test:** the returned salon has the saved values and equals a later `get`.
   - **Not covered:** a connection drop between commit and response.
9. **Probe table without RLS (P2).** The two-runner probe migration enables RLS in the same file, so a parallel `security.test.ts` audit never sees a table without it. Both runner connections are kept.
10. **Lone surrogates (P2).** The shared `text()` validator rejects an unpaired UTF-16 surrogate ("Contains invalid characters"), so both stores answer the same 400.
    - **Tests:**
      - schema tests: three cases rejected (high surrogate in a nested field, low surrogate, reversed pair); emoji and CJK text accepted;
      - JSON-store route test: 400 `invalid_body` with the path `temperament.medicalNotes`, and no cookie set;
      - the same 400 on Postgres (`api-postgres` test 8).
11. **Smoke deadlines (P3).**
    - Each health request, including reading its body, is aborted when the remaining startup time runs out.
    - The intake request has its own 10 s timeout.
    - Checked with a throwaway local server: a request that is never answered, and one whose body stalls after the headers, both abort at about 700 ms with a 700 ms signal.
12. **Expired-sandbox delete scoped (P2).** The delete now has `salon_id = ${salonId}`, `id <> ${key}` and `expires_at <= clock_timestamp()`. Test: a new sandbox in one salon leaves another salon's expired sandbox alone; the other salon's next new sandbox removes it.
13. **Clock skew when creating (P2).** After the salon lock, `${expiresAt}::timestamptz > clock_timestamp()` is checked on the database before the insert. Not live: `sessionExpired()`, and no row and no seed copies are written.
    - **Test:** `Date.now` runs 5 s behind, and the id expired 1 s ago by the database clock. The result is 409, with no sandbox row and no intakes.

**Results after round 2**
- `npm run check`: exit 0.
  - Lint: 0 errors (the 10 known `<img>` warnings).
  - Vitest: **35 files passed, 4 skipped / 382 tests passed, 48 skipped** (no database).
  - Build and `client bundle clean (24 files)`.
- `npm run test:e2e`: **16 passed** (4 load-error tests: waiver and signature, step 1, step 3, desk).
- **PGlite stand-in** (database `coatshield_test`, one file at a time, `REQUIRE_DB_TESTS=1`):
  - Full Vitest: **38 files passed and 1 failed / 429 tests passed and 1 failed**. The failure is still only the two-runner migration test ("bind message supplies 1 parameters…", the stand-in's shared session).
  - `tests/db` without that test: **6 files, 50 passed**.
  - Scripts: `db:migrate -- --stats` printed the usage message (exit 2, as the CLI test shows); `db:migrate` and `--status` printed `up to date (1 applied, 0 pending)`; `db:seed` and `db:audit` passed; after `npm run build`, `smoke:db` passed in 2 s.
- **Only CI (real `postgres:17`, files in parallel) can show:**
  - the two-runner migration test;
  - item 7 against real row locks;
  - parallel files not interfering (items 9 and 12);
  - the Docker health check (item 14 of round 1).

## Review log

### Round 1 (codex: REQUEST_CHANGES, agy: REQUEST_CHANGES)

| # | Source | Sev | Finding | Decision | Reason / evidence |
| - | ------ | --- | ------- | -------- | ----------------- |
| 1 | codex | P0 | Test-DB guard validates the URL but postgres.js query options can retarget it before `DROP SCHEMA` | Fix | Shared strict validator rejects any query string; clients built from validated fields; `current_database()` checked before every destructive step (17 tests). |
| 2 | codex | P1 | Intake renders the waiver from defaults when the salon load fails | Fix | Load state; waiver, clauses and submit only after a successful load; localized error + retry; e2e. |
| 3 | codex | P1 | Desk shows an empty queue on a 503 | Fix | Status-checked loads, error + retry, counts show "—"; e2e. |
| 4 | codex | P2 | Concurrent first writes exceed the sandbox cap | Fix | Salon row lock for creation + count eviction; concurrency test. |
| 5 | codex | P2 | Expired ids renewed at the boundary | Fix | Encoded issue/expiry kept; 409 `session_expired`, nothing written. |
| 6 | codex | P2 | `payload_bytes` stale after edits | Fix | Recomputed in the same transaction; ceiling enforced after every write. |
| 7 | codex | P2 | Migration lock can be lost between files | Fix | One reserved connection; lock and version re-checked in each file's transaction; two-runner test (CI-only). |
| 8 | codex | P2 | Applied versions missing on disk not detected | Fix | Two-way comparison; status and migrate fail. |
| 9 | codex | P2 | No pool queue timeout | Fix | `queue_timeout: 5`; `QUEUE_TIMEOUT` → 503 tested. |
| 10 | codex | P3 | `--status` creates schema objects | Fix | `to_regclass` check; creates nothing. |
| 11 | agy | P2 | Concurrent eviction makes `ensureSandbox` throw 500 | Fix | Bounded retry loop; throws only for another salon's row. |
| 12 | agy | P2 | Health ping has no reconnect retry | Fix | One retry on connection errors. |
| 13 | agy | P3 | Smoke script stalls 10 s | Fix | Timer cleared; SIGKILL only on expiry. |
| 14 | agy | P3 | `pg_isready` can report healthy too early | Fix | `-h 127.0.0.1 -d coatshield_test` in compose and CI. |
| 15 | agy | P3 | Handler lint misses `src/server/demo/**` | Fix | Static, relative, dynamic bans + probes. |

### Round 2 (codex: REQUEST_CHANGES, agy: REQUEST_CHANGES)

| # | Source | Sev | Finding | Decision | Reason / evidence |
| - | ------ | --- | ------- | -------- | ----------------- |
| 1 | codex | P1 | Signature can be collected before terms load and survives a retry | Fix | Pad mounted only after load; cleared on every load; acceptances cleared when terms change; e2e. |
| 2 | codex | P1 | Owner instructions omit the `production` environment branch restriction | Fix | Owner actions, README and `db-migrate.yml`: restrict to `main`, no tags, before adding the secret. |
| 3 | codex | P1 | Explicit `verify-full`/`verify-ca` silently downgraded to `require` | Fix | Shared pure connection-options module keeps stronger modes; 14 resolution tests against the installed driver. |
| 4 | codex | P2 | Failed load turns a real vaccine upload into the sample | Fix | Real-document and photo inputs disabled until the provider mode is known; retry on steps 1, 3, 4; e2e. |
| 5 | codex | P2 | Out-of-order migrations accepted | Fix | History must be a prefix of sorted files; offender named. |
| 6 | codex | P2 | Mistyped `--status` applies migrations | Fix | Only no args or `--status`; anything else exits 2 before connecting. |
| 7 | codex | P2 | Sandbox can expire during a lock wait (`now()` is transaction start) | Fix | Re-check with `clock_timestamp()` after the lock (real lock behaviour: CI). |
| 8 | codex, agy | P2/P3 | Committed policy save can report failure / read stale state | Fix | Result assembled inside the transaction; cleanup best-effort. |
| 9 | codex, agy | P2 | Two-runner probe table without RLS races the security audit | Fix | Probe migration enables RLS. |
| 10 | codex | P2 | Lone surrogates pass validation but break `jsonb` (500) | Fix | Shared `text()` rejects them; same 400 on both stores. |
| 11 | codex | P3 | Smoke deadline not enforced during a stalled fetch | Fix | Abort signals on every request and body read. |
| 12 | agy | P2 | Expired-sandbox delete is not scoped to the salon | Fix | `salon_id` filter and current sandbox excluded; cross-salon test. |
| 13 | agy | P2 | Clock skew can create and delete an already-expired sandbox | Fix | Liveness checked on the database clock before creating; 409. |

No third round (dev-loop rule). Orchestrator re-run: `npm run check` exit 0 (35 files / 382 tests passed, 48 database tests skipped without a database; client bundle clean), `npm run test:e2e` 16 passed, `data/` clean.
Docker Desktop never became ready on the development machine, so Postgres checks ran on a PGlite stand-in one file at a time (429/430 passing; the failure is the two-runner migration test, which needs separate real sessions). **Only CI's `postgres:17` service can confirm:** parallel database test files, the two-runner migration test, row-lock timing (round 2 item 7), and the compose/CI health check.
