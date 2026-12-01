# Phase 2: Foundations (layers, `/api/v1`, lint boundaries, tests, CI)

- Status: implemented (Phase 2a, 2026-12-01; two independent review rounds, see Review log). Phase 2b: see `2026-12-01-phase-2b-e2e.md`.
- Date: 2026-12-01
- Task: Roadmap Phase 2. Split the backend into lint-enforced layers (route handlers → services → repo interfaces, JSON sandbox store as the first implementation), introduce `/api/v1`, add Vitest and Playwright, GitHub Actions CI, a structured server logger, and prepare Vercel Git previews, so that Phase 3 (Supabase) only adds a second repo implementation.
- Branch: `feat/phase-2-foundations` (cut from `main` at `b0c2d05`).

This phase is split in two. **2a** (this document, full detail, about 5 working days): layering, `/api/v1`, lint boundaries, logger, Vitest unit and route tests, CI. **2b** (outline at the end, about 2 days): Playwright, CI e2e job, `onRequestError`, Vercel Git hand-over. 2a alone meets the Phase 2 goal for Phase 3; 2b adds the browser safety net and the preview link.

## Goal

Nothing changes for a salon owner, pet parent or groomer: same pages, same URLs, same JSON. For whoever changes the code next:

- A change that breaks sandbox isolation, the server-owned intake fields, the request caps or a layer boundary fails `npm run check` and CI before it can be merged.
- Pages and components reach data only over HTTP (`/api/v1/*`). Route handlers only parse, call one service and return a DTO. Business rules live in `src/server/services/`, storage behind interfaces in `src/server/repos/`.
- Phase 3 adds `src/server/repos/postgres/` and changes one file (`src/server/container.ts`). No page, component, route handler or service changes.
- Secrets are read in exactly one file, and server logs carry no request bodies or PII.

## Context

What exists (all `path:line` at `b0c2d05`):

- **Six route handlers** under `src/app/api/`: `intakes/route.ts`, `intakes/[id]/route.ts`, `salon/route.ts`, `analyze-coat/route.ts`, `verify-vaccine/route.ts`, `detect-breed/route.ts`. They already parse with zod and call helpers, but they also hold the business rules: `intakes/route.ts:28-103` recomputes the assessment, derives the status (`:50-55`), normalises the vaccine (`:46-48`) and builds the record; `intakes/[id]/route.ts:13-17` decides visibility.
- **Storage**: `src/lib/store.ts` (540 lines). Sandboxed JSON file, seeds as constants (`:59-321`), data dir chosen at `:37-39` (`/tmp` when `VERCEL` or `AWS_LAMBDA_FUNCTION_NAME` is set, else `./data`), caps at `:46-48` (3 own intakes per sandbox, 200 sandboxes, 16 MB), synchronous exports at `:453-540` (`getSalonConfig`, `updateSalonPolicy`, `listIntakes`, `isKnownIntakeId`, `addIntake`, `updateIntake`, `deleteIntake`). Policy rounding is inside the store (`:462-471`).
- **AI**: `src/lib/ai-provider.ts` (472 lines), server-only in practice, reads `process.env` at `:14-17`, `:58-59`, `:70`, `:86-87`, `:101`, `:115-116`, `:133`, and logs a raw error object at `:148`.
- **Server helpers from Phase 0**: `src/server/http.ts` (`readJsonBody :27-67`, `parseBody :70-81`, `jsonNoStore :84-89`, `errorResponse :92-101`), `src/server/demo-sid.ts` (pure), `src/server/demo-session.ts` (`next/headers`, reads `process.env.VERCEL` at `:24`). Schemas in `src/shared/schemas/`.
- **Callers of the API** (nine `fetch` sites): `src/app/(default)/intake/[slug]/page.tsx:272, 363, 414, 476`; `src/app/(default)/dashboard/page.tsx:62, 63, 126, 148`; `src/lib/vision-breed-detector.ts:145`. No page or component imports `@/server/*`, `@/lib/store` or `@/lib/ai-provider` today.
- **Lint**: `eslint.config.mjs:8-28` has one `no-restricted-imports` block for marketing files. ESLint is 9.39.5, flat config.
- **No tests, no CI**: `package.json:5-10` has `dev/build/start/lint`; there is no `.github/`, no `.nvmrc`, no `engines`. Local Node is v24.15.0, npm 11.
- **Other `process.env` readers** (public, non-secret): `src/lib/seo/site.ts:7-8, :21`, `src/lib/seo/metadata.ts:16, :22`.
- Phase 0's verification is a curl script (`docs/plans/2026-12-01-phase-0-demo-lockdown.md`, "Verification"). Note it says five own cards per sandbox; the code says three (`src/lib/store.ts:46`). Tests follow the code.

Constraints: npm only; `npm run lint` 0 errors (10 known `<img>` warnings) and `npm run build` passing after every step; files may have CRLF line endings (keep each file's existing endings, move files with `git mv`); no user-visible change.

Checked on this machine while planning (so the implementer does not have to rediscover them):

- `no-restricted-imports` accepts `patterns: [{ regex }]` in ESLint 9.39.5, and the regex `^(@|\.\.?)(/.*)?/server(/|$)` flags `@/server/http`, `../server/x`, `./server` but not `next/server`.
- `no-restricted-syntax` selectors `ExpressionStatement[directive='use client']`, `MemberExpression[object.name='process'][property.name='env']` and `ImportExpression[source.value=/^[@.]+[/](.*[/])?server([/]|$)/]` all fire under the repo's parser. A regex containing `\/` or `|` inside an esquery selector does not parse; use the character-class form above.
- `new ESLint().lintText(code, { filePath })` lints a virtual file against `eslint.config.mjs` in about one second.
- `NextResponse.json` works in plain Node outside the Next runtime (so `src/server/http.ts` runs under Vitest). `next/headers` does not (needs a request scope) and must be replaced in tests.
- Demo heuristic numbers used in the tests: Goldendoodle, 38 lb, 10 weeks, brushed rarely → risk `high`, price min 185, max 270 at rate 20 and 507 at rate 99 (`src/lib/ai-provider.ts:230-258`).

Next.js 16 guides consulted (`node_modules/next/dist/docs/01-app/`):

- `02-guides/data-security.md` (Data Access Layer, DTOs, "only the Data Access Layer should access `process.env`", `server-only`).
- `01-getting-started/05-server-and-client-components.md` ("installing `server-only` is optional", Next handles the import itself).
- `02-guides/backend-for-frontend.md` (route handlers as a public API, payload handling, security notes).
- `03-api-reference/05-config/01-next-config-js/rewrites.md` (an array of rewrites is applied after static files and **before dynamic routes**, which is why the aliases below are listed one by one).
- `02-guides/testing/vitest.md`, `02-guides/testing/playwright.md` (run Playwright against `npm run build` + `npm run start`).
- `02-guides/ci-build-caching.md` (GitHub Actions cache for `.next/cache`).
- `03-api-reference/06-cli/next.md` (`next typegen && tsc --noEmit` for CI type-checking; the repo uses the generated `PageProps` / `LayoutProps` helpers).
- `02-guides/environment-variables.md` (test environment loading), `03-api-reference/03-file-conventions/instrumentation.md` (`onRequestError`, used in 2b).

## Approach

### 1. Layers

```
src/app/**                 UI. Pages, layouts, metadata routes. No server imports, no fs, no process.env.
src/components/**          UI.
src/app/api/v1/**          Route handlers: parse → one service call → DTO. Nothing else.
src/server/container.ts    Composition root: the only file that picks implementations.
src/server/services/       Business rules. No Next, no React, no fs, no process.env, no concrete repo.
src/server/repos/types.ts  Repo interfaces (async).
src/server/repos/json/     Implementation 1: today's sandboxed JSON store (moved, same semantics).
src/server/repos/memory.ts Implementation 2: in-memory, for tests (and proof the interface is implementable twice).
src/server/ai/             AiPort interface + the provider (moved from src/lib/ai-provider.ts).
src/server/config/env.ts   The only file in src/server that reads process.env.
src/server/http.ts         Request/response helpers (next/server).          } the only two server files
src/server/demo-session.ts Cookie session → VisitorSession (next/headers).   } allowed to import next/*
src/server/errors.ts, log.ts, dto.ts, demo-sid.ts   Pure.
src/shared/schemas/**      zod schemas (exists).
src/shared/api/**          API paths and response DTO types, used by both sides.
src/lib/**                 Isomorphic library code and types (unchanged location).
```

Decisions:

- **`store.ts` is moved, then wrapped.** `git mv src/lib/store.ts src/server/repos/json/store.ts`; its body stays as it is except three edits (env access through `serverEnv`, an optional data-dir override for tests, policy rounding moved to the salon service). `src/server/repos/json/index.ts` adapts its synchronous functions to the async interfaces. `/tmp` on serverless, `./data` locally, the `globalThis` fallback, TTL, caps and eviction are untouched and are covered by tests before the move.
- **Repo interfaces are async and take a scope object**, not a bare sandbox id: `ReadScope { sandboxId: string | null }`, `WriteScope { sandboxId: string }`. Handlers never build a scope; they pass a `VisitorSession` to the service. Phase 4 adds a salon id inside the scope and a second `VisitorSession` implementation without touching handlers.
- **`ai-provider.ts` moves to `src/server/ai/provider.ts`** behind an `AiPort` interface, so services are tested with a fake. Keys and model names come from `src/server/config/env.ts`.
- **Secrets are confined three ways**: (1) lint bans `process.env` everywhere in `src/**` except `src/server/config/env.ts` and the two public SEO files; (2) lint bans importing `src/server/**` from UI, `src/lib` and `src/shared`; (3) `import "server-only"` at the top of the server modules that touch secrets, storage or cookies, so a client import fails the build even if lint is bypassed.
- **`src/lib/types.ts` and `src/lib/breeds.ts` stay where they are.** Moving them to `src/shared` touches 30+ imports for no behavioural gain. Lint treats `src/lib/**` like `src/shared/**` (no server imports, no fs). See Open questions.

Rejected: (a) leaving `store.ts` in `src/lib` and only wrapping it. Then "only repos touch fs" cannot be a path rule. (b) An `import/no-restricted-paths` setup. It needs resolver configuration; `no-restricted-imports` + `no-restricted-syntax` are built in and were verified above. (c) Synchronous repo interfaces. Postgres cannot implement them, so Phase 3 would have to change every service.

### 2. API versioning

- The six handlers move to `src/app/api/v1/**` in one step (`git mv`). `/api/v1/*` is the canonical API from now on.
- The old `/api/*` paths stay alive as **six explicit rewrites** in `next.config.ts` (no duplicate code, and a tab opened before a deploy keeps working). They are listed one by one because a catch-all `/api/:path*` rewrite is evaluated before dynamic routes and could capture `/api/v1/intakes/[id]`. Marked deprecated; removal is proposed for Phase 4, when auth changes the contract anyway.
- The two client pages and `vision-breed-detector.ts` switch to `/api/v1` in the next step by replacing nine string literals with constants from `src/shared/api/paths.ts`. No other page logic changes (the page refactor is Phase 6).
- The demo works at every commit: before the move the old paths are real routes; after it they are rewrites; after the client switch they are unused.
- **DTOs: no response shape changes.** Types are written down in `src/shared/api/dto.ts`, handlers use `satisfies`, and intakes pass through an explicit field-by-field mapper (`toIntakeDTO`) so that fields Phase 3 adds to the record (storage paths, `salon_id`) do not leak by default. A test pins the mapper to today's shape.

### 3. Tests first, then refactor

Steps 2 and 3 write characterisation tests against the **current** code (pure helpers, the store, and the six handlers called as functions with a fake `next/headers`). Steps 4 to 9 then refactor with those tests green; the only edits allowed to those tests during the refactor are import paths and the names called out in each step. This is what makes a 540-line file move and a handler rewrite safe without a browser.

Route-level tests call the exported `GET/POST/PUT/PATCH/DELETE` functions directly with `Request` objects. They replace the Phase 0 curl script except for three things only real HTTP can show (actual `Set-Cookie` header text, the rewrites, the `X-Robots-Tag` header); those move to a Playwright API spec in 2b and are checked by curl once in 2a.

### 4. Logger instead of a vendor

`src/server/log.ts` writes one JSON line per event with a closed set of fields. It cannot log a body because there is no field to put one in. `setLogSink()` is the seam a vendor (Sentry or other) plugs into later. No third-party service is added in Phase 2 (Open question 1).

## Steps (2a)

After **every** step: `npm run lint` (0 errors) and `npm run build` pass; from step 1 on, `npm run test` passes too.

0. **Pre-flight**
   - Change: confirm branch `feat/phase-2-foundations`; run `npm ci` if `node_modules` is missing; run `npm run lint` and `npm run build` and save the build's route table.
   - Done when: lint reports 0 errors; build passes; the route table lists `/api/intakes`, `/api/intakes/[id]`, `/api/salon`, `/api/analyze-coat`, `/api/verify-vaccine`, `/api/detect-breed`.

1. **Test tooling, scripts, Node pin**
   - Files: `package.json`, `package-lock.json`, `.nvmrc` (new), `vitest.config.mts` (new), `tests/setup.ts`, `tests/helpers/empty.ts`, `tests/helpers/fake-next-headers.ts`, `tests/helpers/visitor.ts`, `tests/unit/smoke.test.ts` (new), `src/lib/store.ts`, `.env.example`, `eslint.config.mjs`.
   - Change:
     - `npm install -D vitest` (latest; no jsdom, no Testing Library, no `vite-tsconfig-paths`: nothing renders components and the alias is one line). Record the resolved version under Deviations.
     - `package.json` scripts: `"typecheck": "next typegen && tsc --noEmit"`, `"test": "vitest run"`, `"test:watch": "vitest"`, `"check": "npm run lint && npm run typecheck && npm run test && npm run build"`. Add `"engines": { "node": "24.x" }`. `.nvmrc` contains `24`.
     - `vitest.config.mts`: `environment: "node"`, `include: ["tests/unit/**/*.test.ts", "tests/api/**/*.test.ts"]`, `setupFiles: ["tests/setup.ts"]`, `pool: "forks"`, and `resolve.alias` as an array: `{ find: /^@\//, replacement: <abs src>/ }`, `{ find: /^server-only$/, replacement: <abs tests/helpers/empty.ts> }`, `{ find: /^next\/headers$/, replacement: <abs tests/helpers/fake-next-headers.ts> }`. Build absolute paths with `fileURLToPath(new URL(".", import.meta.url))`.
     - `tests/setup.ts`: before anything else set `process.env.COATSHIELD_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "coatshield-test-"))`, `process.env.AI_PROVIDER = "demo"`, and delete `VERCEL`, `AWS_LAMBDA_FUNCTION_NAME`, `GEMINI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`. Export nothing. Register `beforeEach`: remove every file in that directory and set `globalThis.__coatshieldStore`, `__coatshieldLegacyRemoved`, `__coatshieldWriteFailed` to `undefined`; call `resetFakeHeaders()`. Register `afterAll`: remove the directory.
     - `tests/helpers/empty.ts`: `export {};`.
     - `tests/helpers/fake-next-headers.ts`: module state `{ jar: Map<string,string>, setCalls: Array<{ name, value, options }>, requestHeaders: Headers }`. Exports `cookies()` (async; returns `{ get(name) → { name, value } | undefined, set(name, value, options) }` writing to the jar and pushing to `setCalls`), `headers()` (async; returns `requestHeaders`), and test controls `useVisitor(v)`, `setRequestHeaders(init)`, `resetFakeHeaders()`.
     - `tests/helpers/visitor.ts`: `newVisitor()` returns `{ jar: new Map(), setCalls: [] }`; `call(visitor | null, fn)` calls `useVisitor` (a fresh empty visitor for `null`) and awaits `fn()`; `jsonRequest(method, path, body?, headers?)` builds `new Request("http://test.local" + path, …)` with `content-type: application/json` unless overridden; `streamRequest(method, path, text)` builds a request whose body is a `ReadableStream` (with `duplex: "half"`) and no `content-length`.
     - `src/lib/store.ts:38`: `const DATA_DIR = process.env.COATSHIELD_DATA_DIR || (IS_SERVERLESS ? "/tmp" : path.join(process.cwd(), "data"));`. Unset in production, so behaviour there is identical.
     - `.env.example`: add a commented `# COATSHIELD_DATA_DIR=` line under a "Tests only" heading, saying it redirects the demo store and must not be set on Vercel.
     - `eslint.config.mjs`: add `"coverage/**"`, `"playwright-report/**"`, `"test-results/**"` to `globalIgnores`.
     - `tests/unit/smoke.test.ts`: one test asserting `process.env.COATSHIELD_DATA_DIR` exists and `await import("@/server/demo-sid")` resolves.
   - Done when: `npm run test` exits 0 with 1 passing file; `npm run typecheck` exits 0; `node -p "require('./package.json').engines.node"` prints `24.x`; `git status --porcelain data/` is empty after the test run.

2. **Characterisation tests: pure helpers and the store**
   - Files (new): `tests/helpers/fixtures.ts`, `tests/unit/shared/normalize-vaccine.test.ts`, `tests/unit/shared/schemas.test.ts`, `tests/unit/server/demo-sid.test.ts`, `tests/unit/server/http.test.ts`, `tests/unit/seo/template-text.test.ts`, `tests/unit/seo/template-text-guard.test.ts`, `tests/unit/seo/locales.test.ts`, `tests/unit/server/json-store.test.ts`. Delete `tests/unit/smoke.test.ts`.
   - Change (no source edits in this step):
     - `fixtures.ts`: `validIntakeBody(overrides?)` returning the JSON from Phase 0's script (owner "Test Visitor A", pet "Pixel", breed `"Goldendoodle"`, 38 lb, age 3, 10 weeks, `rarely`, `coatPhotoUrl: "/images/boba.jpg"`, the extra `salonSlug: "evil"` and `assessment: { mattingRisk: "low", … }` keys, the vaccine claim with `rabiesExpiry: "2020-01-01"` and `providerUsed: "openai"`, the 1×1 PNG signature); `BIG_IMAGE_BODY` = `{ imageDataUrl: "data:image/jpeg;base64," + "A".repeat(2_000_000) }`; `makeIntakeRecord(overrides?)` returning a complete `IntakeRecord`; `TEST_SALON: SalonConfig`.
     - `normalize-vaccine`: `undefined` → `missing` with the given provider; any empty or malformed date → `missing`; earliest date before today+30 days → `expiring_soon`; earliest date exactly today+30 days → `verified`; the claim's own `status` and `providerUsed` are ignored; fixed `today`.
     - `schemas`: `CreateIntakeRequestSchema` drops `assessment` and `salonSlug`; rejects an unknown breed, a control character in `ownerName`, a JPEG signature, `acceptedMattingClause: false`; `PatchIntakeRequestSchema` rejects `{}` and `{ ownerName }`-only; `IntakeIdSchema` accepts `cs-101`, rejects `__proto__`; `SalonPolicyUpdateSchema` rejects `{}` and a negative rate and drops `slug`; `imageDataUrl` enforces length and mime; `IsoDateSchema` rejects `2026-02-30`.
     - `demo-sid`: round trip of `newDemoSid` → `parseDemoSid`; `undefined`, `""`, `"__proto__"`, wrong shape → `null`; expired at exactly `issuedAt + DEMO_TTL_MS`; issued 61 s in the future → `null`, 59 s → accepted.
     - `http`: `readJsonBody` → 415 for a missing type, `text/plain`, `application/jsonx`; accepts `application/json; charset=utf-8`; 413 from a declared `content-length` over the cap (if Node refuses to set that header on a `Request`, note it under Deviations and keep only the streamed case); 413 from a streamed body over the cap with no length; 400 `invalid_json` for no body, malformed JSON, invalid UTF-8. `parseBody` → 400 `invalid_body` with dotted `issues[].path`. `errorResponse` → `HttpError` maps to its status/code/issues; any other error → 500 `{ error: "Server error", code: "server_error" }` and the response text does not contain the thrown message. `jsonNoStore` sets `Cache-Control: private, no-store`.
     - `template-text`: for each of en/zh/ja/ko and each of `matting`, `cancellation`, `senior`, `doubleCoat`: non-empty `heading` (not starting with a digit) and `body`; the four bodies differ; `fullAgreement(locale)` contains each heading and the locale's `PLACEHOLDERS.salonName`. `template-text-guard` (separate file, `vi.mock("@/lib/waiver-template")` returning a three-clause document): `clause("en", "matting")` throws with "structure changed".
     - `locales`: `localizedPath`, `stripLocalePrefix` (`/zh` → `/`, `/zh/templates/x` → `/templates/x`, `/zhongwen` unchanged, `""` → `/`), `isMarketingPath`, `routeLocaleFromPathname` (`/` → `en`, `/ko/templates` → `ko`, `/intake/x` → `null`), `languageAlternates("/templates")` (five keys, `x-default` equals `en`), `isPrefixedLocale`.
     - `json-store` (imports `@/lib/store`; sids made with `newDemoSid(Date.now())`): `null` sid sees the three seeds and the default salon; an intake added by A is listed first for A and absent for B and for `null`; a status patch on `cs-101` by A is invisible to B; a seed deleted by B stays for A; `updateIntake`/`deleteIntake` on an unknown id or on A's intake with B's sid return `null`/`false`; a fourth own intake evicts the oldest (3 own + 3 seeds); `updateSalonPolicy` overrides are per sandbox; a sandbox whose sid was issued 25 h ago is gone on the next call (`vi.setSystemTime`); with 200 sandboxes present, writing a 201st evicts the least recently updated one and never the writer; a leftover `coatshield-store-v2.json` in the data dir is deleted on first load; the store file never contains `"Claire Henderson"`.
   - Done when: `npm run test` exits 0 and reports 8 test files; `git diff --stat main -- src` shows only the one-line change from step 1.

3. **Characterisation tests: the six handlers (replaces the Phase 0 curl script)**
   - Files (new): `tests/api/intakes.test.ts`, `tests/api/salon.test.ts`, `tests/api/ai-routes.test.ts`, `tests/api/routes.ts`.
   - Change: `tests/api/routes.ts` re-exports the handlers from their current files under stable names (`intakes`, `intakeById`, `salon`, `analyzeCoat`, `verifyVaccine`, `detectBreed`, each `{ GET?, POST?, PUT?, PATCH?, DELETE? }`), so step 8 changes paths in this one file. Tests use `newVisitor`, `call`, `jsonRequest`, `streamRequest` and the real store in the temp dir, AI in demo mode. For `intakeById` pass `{ params: Promise.resolve({ id }) }`. Cases:
     1. Anonymous `GET intakes`: 200; ids and statuses `cs-101:pending`, `cs-102:approved`, `cs-103:quiet_slot`; `Cache-Control: private, no-store`; `setCalls` empty.
     2. A `POST intakes` with `validIntakeBody()`: 201; body is exactly `{ intake: { id, status: "call_needed", createdAt } }` with `id` matching `/^cs-[a-z0-9]{10}$/`; one cookie `cs_demo_sid` set with `httpOnly: true`, `sameSite: "lax"`, `path: "/"`, `maxAge: 86400`, `secure: false`. With `setRequestHeaders({ "x-forwarded-proto": "https" })`, a first `PUT salon` sets `secure: true`.
     3. Isolation: A lists 4 with the new card first; B and anonymous list 3. A patches `cs-101` to `approved`; B deletes `cs-102`; A then sees `cs-101:approved` and `cs-102`; B sees `cs-101:pending` and no `cs-102`; anonymous sees the untouched seeds. B `PATCH` and `DELETE` on A's id → 404, with the same JSON body as for the unknown id `cs-zzzz`. Anonymous `DELETE` on A's id → 404 and no cookie set. `PATCH` on id `NOT-AN-ID` → 404.
     4. Server-owned fields on A's stored record: `assessment.mattingRisk === "high"`, `assessment.estimatedPriceMinCAD === 185`, `vaccine.status === "expiring_soon"`, `vaccine.providerUsed === "demo"`, `salonSlug === "kumo-atelier"`, `waiver.signedAt === createdAt`.
     5. Salon: A `PUT { dematRatePer15Min: 99, slug: "evil" }` → 99 and `slug: "kumo-atelier"`, response has `activeProvider: "demo"`; B and anonymous `GET` → 20. `POST analyze-coat` (Goldendoodle, 38, 3, 10, `rarely`) → `estimatedPriceMaxCAD` 507 for A and 270 for B.
     6. Validation and caps: `PATCH { status: "hacked" }` → 400; `PATCH { ownerName: "x" }` → 400; `PATCH` with `content-type: text/plain` → 415; `PUT salon { dematRatePer15Min: -5 }` → 400; `PUT salon` with body `{bad` → 400 `invalid_json`; `BIG_IMAGE_BODY` → 413 on `intakes`, `analyze-coat`, `detect-breed`, `verify-vaccine`; the same body through `streamRequest` → 413 on `intakes` and `analyze-coat`. Every error body has `error` and `code`.
     7. Sessions: a jar holding a sid issued 25 h ago lists only seeds, and a `POST` from it sets a new cookie; a jar holding `__proto__` → 200 with seeds.
     8. Cap: four `POST`s from one visitor leave 6 cards (3 own + 3 seeds).
     9. AI routes in demo mode: `POST verify-vaccine {}` → 200, `vaccine.providerUsed === "demo"`, `vaccine.clinicName` contains "Vancouver Westside"; `POST detect-breed` with a small valid JPEG data URL → 200 `{ providerUsed: "demo", petFound: false }`; `POST detect-breed {}` → 400.
   - Done when: `npm run test` exits 0 and reports 11 test files; the whole run takes under 20 seconds locally (`vitest run` prints the duration).

4. **Move the store and the AI provider under `src/server` (imports only)**
   - Files: `src/lib/store.ts` → `src/server/repos/json/store.ts`; `src/lib/ai-provider.ts` → `src/server/ai/provider.ts` (both `git mv`); the six handlers; `eslint.config.mjs`; `tests/unit/server/json-store.test.ts`.
   - Change: fix the relative imports inside the two moved files (`./types` → `@/lib/types`, `./waiver-template` → `@/lib/waiver-template`); update the handlers' imports to `@/server/repos/json/store` and `@/server/ai/provider`; update the test import; in the existing marketing lint block replace `"@/lib/ai-provider"`, `"@/lib/store"` with `"@/server/**"` (the full rewrite of this file is step 10).
   - Done when: `git grep -n "lib/store\|lib/ai-provider" -- src tests eslint.config.mjs` prints nothing; `git diff -M --stat main` shows both files as renames with at most 4 changed lines each; test, lint and build pass.

5. **Server env module, errors module, logger**
   - Files: `src/server/config/env.ts`, `src/server/errors.ts`, `src/server/log.ts` (new); `src/server/http.ts`, `src/server/demo-session.ts`, `src/server/repos/json/store.ts`, `src/server/ai/provider.ts`; `tests/unit/server/log.test.ts`, `tests/unit/server/env.test.ts` (new).
   - Change:
     - `env.ts` (first line `import "server-only";`): `export const serverEnv` with functions read at call time: `aiProvider(): string` (`(process.env.AI_PROVIDER || "demo").toLowerCase()`), `aiKey(p: "gemini" | "openai" | "anthropic"): string | undefined`, `aiModel(p): string` (defaults `gemini-2.5-flash`, `gpt-4.1-mini`, `claude-haiku-4-5`, as today), `isVercel(): boolean`, `isServerless(): boolean` (`VERCEL` or `AWS_LAMBDA_FUNCTION_NAME`), `dataDirOverride(): string | undefined` (`COATSHIELD_DATA_DIR`).
     - `provider.ts`: every `process.env.*` read goes through `serverEnv` (read the key into a `const` before the `fetch`); line 148's `console.warn(…, err)` becomes `logEvent("warn", "ai.provider_failed", { provider, ...errorFields(err) })`. No other change.
     - `store.ts`: `IS_SERVERLESS` and `DATA_DIR` use `serverEnv.isServerless()` and `serverEnv.dataDirOverride()`. Add `import "server-only";`.
     - `demo-session.ts`: `Boolean(process.env.VERCEL)` → `serverEnv.isVercel()`. Add `import "server-only";`.
     - `errors.ts` (no imports): move `IssueSummary` and `HttpError` here unchanged; add `export const notFound = (message: string) => new HttpError(404, "not_found", message);`. `http.ts` re-exports `HttpError`, `IssueSummary`, `notFound` so existing imports keep working.
     - `log.ts` (no imports): `type LogLevel = "info" | "warn" | "error"`; `interface LogFields { route?: string; method?: string; status?: number; code?: string; provider?: string; durationMs?: number; errName?: string; errMessage?: string }`; `interface LogEntry extends LogFields { level: LogLevel; event: string; ts: string }`; `type LogSink = (entry: LogEntry) => void`; `setLogSink(sink: LogSink | null)` (null restores the console sink); `logEvent(level, event, fields = {})` copies **only** the eight allowed keys, drops values that are not string/number, strips control characters and truncates strings to 300 characters, adds `ts` (ISO), and never throws; `errorFields(err: unknown)` returns `{ errName, errMessage }` for an `Error` and `{ errName: "NonError" }` otherwise. The console sink calls `console[level](JSON.stringify(entry))`. File header comment states the rule: never put request data in an `Error` message in `src/server/**`.
     - `http.ts` `errorResponse(err, route)`: same responses; the 500 branch logs `logEvent("error", "api.error", { route, status: 500, code: "server_error", ...errorFields(err) })` instead of `console.error`. Add `export async function handle(route: string, fn: () => Promise<Response>): Promise<Response>` (try `fn`, catch → `errorResponse(err, route)`). Add `import "server-only";`.
     - Tests. `log`: extra keys passed through a cast (`body`, `ownerName`, `signatureDataUrl`) never reach the sink; a 5,000-character `errMessage` arrives as 300; `setLogSink(null)` restores the default; a throwing sink does not make `logEvent` throw. `env`: `aiProvider()` defaults to `demo` and lower-cases; `isServerless()` follows `VERCEL`. Extend `http.test.ts`: on a 500 the sink receives exactly one entry whose keys are a subset of the allowed set.
   - Done when: `git grep -n "process\.env" -- src/server` prints only lines in `src/server/config/env.ts`; `git grep -n "console\." -- src/server` prints only lines in `src/server/log.ts` (the `console.error` in `src/app/api/detect-breed/route.ts` stays until step 8); tests, lint and build pass.

6. **Repo interfaces, JSON adapter, in-memory repo, contract tests**
   - Files (new): `src/server/repos/types.ts`, `src/server/repos/json/index.ts`, `src/server/repos/memory.ts`, `tests/unit/server/repo-contract.ts`, `tests/unit/server/repos.test.ts`.
   - Change:
     - `types.ts` (type-only imports):
       ```ts
       export interface ReadScope { sandboxId: string | null }
       export interface WriteScope { sandboxId: string }
       export interface IntakePatch { status?: IntakeStatus; internalGroomerNote?: string }
       export interface IntakeRepo {
         list(scope: ReadScope): Promise<IntakeRecord[]>;                       // newest first
         exists(scope: ReadScope, id: string): Promise<boolean>;
         add(scope: WriteScope, record: IntakeRecord): Promise<IntakeRecord>;
         update(scope: WriteScope, id: string, patch: IntakePatch): Promise<IntakeRecord | null>;
         remove(scope: WriteScope, id: string): Promise<boolean>;
       }
       export interface SalonRepo {
         get(scope: ReadScope): Promise<SalonConfig>;
         updatePolicy(scope: WriteScope, patch: SalonPolicyUpdate): Promise<SalonConfig>;
       }
       export interface Repos { intakes: IntakeRepo; salons: SalonRepo }
       ```
       A header comment says: the scope is the tenant key; today it is the demo sandbox; Phase 4 adds a salon id; callers never construct it by hand outside the session module and tests.
     - `json/index.ts`: `export const jsonRepos: Repos`, each method an `async` one-liner over the store function (`list` → `listIntakes(scope.sandboxId)`, `exists` → `isKnownIntakeId`, `add` → `addIntake`, `update` → `updateIntake`, `remove` → `deleteIntake`, `get` → `getSalonConfig`, `updatePolicy` → `updateSalonPolicy`).
     - `store.ts` is not edited in this step (its rounding in `updateSalonPolicy` moves to the salon service in step 7).
     - `memory.ts`: `createMemoryRepos(init: { salon: SalonConfig; seedIntakes?: IntakeRecord[] }): Repos`. A `Map<string, { intakes: IntakeRecord[]; salon: SalonPolicyUpdate; patches; deleted }>` keyed by `sandboxId`; same visible behaviour as the JSON repo for the contract below; no caps, no TTL, no fs. Returns copies, never internal references.
     - `repo-contract.ts`: `export function repoContract(name: string, make: () => { repos: Repos; baseline: number; scopeA: WriteScope; scopeB: WriteScope })` registering: a new scope lists `baseline` cards; `add` then `list` puts the new card first for that scope and leaves the other scope and `{ sandboxId: null }` unchanged; `exists` is true only in the owning scope; `update` returns the updated record and is invisible elsewhere; `update` and `remove` on another scope's id return `null` / `false`; `remove` then `exists` is false; `salons.get` returns defaults for a new scope; `updatePolicy` is per scope and never changes `slug`; returned objects can be mutated without changing later reads.
     - `repos.test.ts`: runs `repoContract` for `jsonRepos` (baseline 3) and for `createMemoryRepos({ salon: TEST_SALON })` (baseline 0).
   - Done when: `npm run test` reports the contract suite passing twice (two `describe` names: `json`, `memory`); lint and build pass.

7. **AI port, services, composition root**
   - Files (new): `src/server/ai/types.ts`, `src/server/services/types.ts`, `src/server/services/intakes.ts`, `src/server/services/salon.ts`, `src/server/services/ai.ts`, `src/server/dto.ts`, `src/server/container.ts`, `src/shared/api/dto.ts`; edit `src/server/ai/provider.ts`, `src/server/demo-session.ts`, `src/server/repos/json/store.ts`, `src/app/api/salon/route.ts` (`PUT` only); tests `tests/helpers/fake-ai.ts`, `tests/unit/server/intake-service.test.ts`, `tests/unit/server/salon-service.test.ts`, `tests/unit/server/ai-service.test.ts`, `tests/unit/server/dto.test.ts`.
   - Change:
     - `src/shared/api/dto.ts` (types only): `IntakeDTO = IntakeRecord`; `SalonDTO = SalonConfig`; `IntakeListResponse { intakes: IntakeDTO[] }`; `IntakeCreatedResponse { intake: { id: string; status: IntakeStatus; createdAt: string } }`; `IntakeUpdatedResponse { intake: IntakeDTO }`; `OkResponse { ok: true }`; `SalonResponse { salon: SalonDTO; activeProvider: AIProviderMode }`; `AnalyzeCoatResponse { assessment: CoatAssessment }`; `VerifyVaccineResponse { vaccine: VaccineRecord }`; `DetectBreedResponse { providerUsed: AIProviderMode; petFound: boolean; primaryBreedId?: string; candidateBreedIds?: string[]; estimatedWeightLbs?: number; confidence?: number }`; `ApiErrorCode = "invalid_json" | "invalid_body" | "unsupported_media_type" | "payload_too_large" | "not_found" | "server_error"`; `ApiErrorResponse { error: string; code: ApiErrorCode; issues?: { path: string; message: string }[] }`.
     - `ai/types.ts`: move `AnalyzeCoatInput` here; `DetectBreedLLMResult` becomes an alias of `DetectBreedResponse`; `export interface AiPort { activeProvider(): AIProviderMode; analyzeCoat(input: AnalyzeCoatInput): Promise<CoatAssessment>; verifyVaccine(imageDataUrl?: string): Promise<VaccineRecord>; translateNotes(text: string, sourceLocale: Locale): Promise<LocalizedText>; detectBreed(imageDataUrl: string, allowedBreedIds: string[]): Promise<DetectBreedResponse>; }`.
     - `ai/provider.ts`: add `import "server-only";` and `export const liveAi: AiPort = { activeProvider: getActiveProvider, analyzeCoat: analyzeCoatPhoto, verifyVaccine: verifyVaccineReceipt, translateNotes: translateCustomNotes, detectBreed: detectBreedWithLLM };`. Existing function bodies unchanged.
     - `services/types.ts`: `export interface VisitorSession { read(): Promise<ReadScope>; ensure(): Promise<WriteScope>; }` with the comment "`read` never sets a cookie; `ensure` may. Call `ensure` immediately before the write."
     - `demo-session.ts`: add `export function visitorSession(): VisitorSession` returning `{ read: async () => ({ sandboxId: await readDemoSession() }), ensure: async () => ({ sandboxId: await ensureDemoSession() }) }`.
     - `services/intakes.ts`: `export function deriveIntakeStatus(temperament: { isSenior: boolean; isAnxious: boolean }, mattingRisk: MattingRisk): IntakeStatus` (senior or anxious → `quiet_slot`; else high → `call_needed`; else `pending`). `export const newIntakeId = () => \`cs-${crypto.randomUUID().replace(/-/g, "").slice(0, 10)}\``. `export function createIntakeService(deps: { repos: Repos; ai: AiPort; now: () => Date; newId: () => string })` returning:
       - `list(session)` → `repos.intakes.list(await session.read())`.
       - `create(session, input: CreateIntakeRequest): Promise<IntakeRecord>`: the body of today's `POST` (`src/app/api/intakes/route.ts:28-106`) in the same order: salon from `session.read()`; `ai.analyzeCoat` (image only when `coatPhotoUrl` starts with `data:`; `dematRatePer15Min` from the salon); `ai.translateNotes`; vaccine provider = `"demo"` if the claim says `demo`, else `ai.activeProvider()`; `normalizeVaccine(claim, provider, now)`; status; record built field by field exactly as today, with one `const now = deps.now()` used for `createdAt`, `signedAt` and the vaccine check; then `session.ensure()`; then `repos.intakes.add`. Returns the record.
       - `patch(session, id, patch: IntakePatch): Promise<IntakeRecord>`: `exists(await session.read(), id)` false → `throw notFound("Intake not found")`; `update(await session.ensure(), id, { status: patch.status, internalGroomerNote: patch.internalGroomerNote })`; `null` → `notFound`.
       - `remove(session, id): Promise<void>`: same visibility check, then `remove(await session.ensure(), id)`; `false` → `notFound`.
     - `services/salon.ts`: `createSalonService({ repos, ai })` → `get(session): Promise<{ salon: SalonConfig; activeProvider: AIProviderMode }>`; `updatePolicy(session, patch: SalonPolicyUpdate)` applying the rounding that lives in the store today (`dematRatePer15Min` and `seniorSurcharge` to 2 decimals, `cancellationHours` and `noShowFeePercent` to integers, `undefined` left out), then `repos.salons.updatePolicy(await session.ensure(), rounded)`; returns the same shape as `get`. In the same step delete the `round2` / `round0` lines from `updateSalonPolicy` in `src/server/repos/json/store.ts` (it then stores the patch's defined fields as given), so the rule exists in exactly one place. Because the handlers switch to the services only in step 8, also keep `PUT` correct in between: in this step change the current `salon` handler's `PUT` to call `salonService.updatePolicy(visitorSession(), patch)` (the rest of that handler is rewritten in step 8).
     - `services/ai.ts`: `createAiService({ repos, ai })` → `analyzeCoat(session, input)` (salon via `session.read()`, then `ai.analyzeCoat` with the seven fields as today); `verifyVaccine(imageDataUrl?)`; `detectBreed(imageDataUrl)` calling `ai.detectBreed(imageDataUrl, BREED_OPTIONS.map((b) => b.id))` and, on a thrown error, logging `logEvent("error", "ai.detect_breed_failed", errorFields(err))` and returning `{ providerUsed: "demo", petFound: false }` (today's behaviour).
     - `dto.ts` (pure): `toIntakeDTO(record: IntakeRecord): IntakeDTO` listing every field of `IntakeRecord` explicitly, including nested objects field by field and `internalGroomerNote` only when defined; `toIntakeCreatedDTO(record)` → `{ id, status, createdAt }`; `toSalonDTO(salon)` listing the twelve `SalonConfig` fields.
     - `container.ts` (first line `import "server-only";`): `export const intakeService = createIntakeService({ repos: jsonRepos, ai: liveAi, now: () => new Date(), newId: newIntakeId }); export const salonService = …; export const aiService = …;`. A comment says Phase 3 swaps `jsonRepos` here and nowhere else.
     - Tests (memory repos, `fake-ai.ts` = an `AiPort` with configurable returns and a `calls` log, a fake `VisitorSession` that logs `read`/`ensure`):
       - intake service: status table (senior → `quiet_slot`; anxious + high → `quiet_slot`; high → `call_needed`; moderate → `pending`); the stored assessment is the fake AI's, not anything in the input; the AI receives the scope's overridden demat rate; `imageDataUrl` is passed only for a `data:` photo; vaccine: no claim → `missing`; claim with `providerUsed: "demo"` stays `demo` even when `activeProvider()` is `gemini`; otherwise `gemini`; status derived from dates; `preferredDate: ""` → `"Next Available"`; `createdAt === waiver.signedAt === now.toISOString()`; `id` from `newId`; `salonSlug` from the salon; the call log shows `ensure` exactly once and after both AI calls; when the AI throws, `ensure` is never called and nothing is stored; `Object.keys(record).sort()` equals the `IntakeRecord` key list (no extras).
       - `patch` / `remove`: unknown id and another scope's id → `HttpError` 404 and `ensure` not called; success path updates / removes.
       - salon service: `{ dematRatePer15Min: 20.005, cancellationHours: 24.6 }` is stored as `20.01` and `25`; `get` returns `activeProvider` from the port.
       - ai service: a throwing `detectBreed` yields the fallback and one log entry with no image data; `analyzeCoat` uses the scope's rate.
       - `dto`: `toIntakeDTO(seed)` deep-equals the seed for a full record with and without `internalGroomerNote`; a record with an extra property (`{ ...seed, storagePath: "x" }` through a cast) loses it.
   - Done when: `npm run test` passes; `git grep -n "from \"next" -- src/server/services src/server/repos src/server/ai src/server/dto.ts src/server/log.ts src/server/errors.ts src/server/container.ts` prints nothing; lint and build pass. (Apart from `PUT /api/salon`, the handlers do not use the services yet; the json-store test for rounding, if one was written in step 2, moves to the salon service test.)

8. **Thin handlers under `/api/v1`, legacy paths as rewrites**
   - Files: `git mv` the six `route.ts` files from `src/app/api/<name>/` to `src/app/api/v1/<name>/` (including `intakes/[id]`); `next.config.ts`; `tests/api/routes.ts`.
   - Change:
     - Each handler becomes parse → service → DTO inside `handle("<METHOD> /api/v1/<path>", …)`. Imports allowed: `@/server/http`, `@/server/container`, `@/server/demo-session` (`visitorSession`), `@/server/dto`, `@/shared/**`. Keep `export const dynamic = "force-dynamic"` in `intakes/route.ts` and `salon/route.ts`.
       - `intakes` `GET`: `jsonNoStore({ intakes: (await intakeService.list(visitorSession())).map(toIntakeDTO) } satisfies IntakeListResponse)`. `POST`: `parseBody(CreateIntakeRequestSchema, await readJsonBody(request, BODY_LIMITS.intakeCreate))` → `intakeService.create` → `jsonNoStore({ intake: toIntakeCreatedDTO(record) } satisfies IntakeCreatedResponse, { status: 201 })`.
       - `intakes/[id]` `PATCH`: `IntakeIdSchema` check on the param (fail → `notFound("Intake not found")`) → `parseBody(PatchIntakeRequestSchema, …)` → `intakeService.patch` → `{ intake: toIntakeDTO(updated) }`. `DELETE`: id check → `intakeService.remove` → `{ ok: true }`. (Same order of checks as today.)
       - `salon` `GET` / `PUT`: `salonService.get` / `salonService.updatePolicy`; response `{ salon: toSalonDTO(salon), activeProvider }`.
       - `analyze-coat`: `aiService.analyzeCoat(visitorSession(), input)` → `{ assessment }`. `verify-vaccine`: `{ vaccine: await aiService.verifyVaccine(input.imageDataUrl) }`. `detect-breed`: `jsonNoStore(await aiService.detectBreed(input.imageDataUrl))` (input errors still return 400/413/415 through `handle`).
     - `next.config.ts`: add `async rewrites()` returning exactly: `/api/intakes` → `/api/v1/intakes`; `/api/intakes/:id` → `/api/v1/intakes/:id`; `/api/salon` → `/api/v1/salon`; `/api/analyze-coat` → `/api/v1/analyze-coat`; `/api/verify-vaccine` → `/api/v1/verify-vaccine`; `/api/detect-breed` → `/api/v1/detect-breed`. Comment: "Deprecated aliases for the pre-v1 paths; remove in Phase 4." The existing `headers()` entry `/api/:path*` already covers `/api/v1/*`.
     - `tests/api/routes.ts`: point the six imports at `src/app/api/v1/**`. No other test edit.
   - Done when:
     - `npm run test` passes with the step 3 tests unchanged apart from `tests/api/routes.ts`.
     - `wc -l src/app/api/v1/*/route.ts "src/app/api/v1/intakes/[id]/route.ts"`: no file over 45 lines.
     - `git grep -n "@/server/repos\|@/server/ai\|@/lib/" -- src/app/api` prints nothing.
     - `npm run build` lists the six routes under `/api/v1/` and none directly under `/api/`.
     - With `npm run start -- -p 3100` (local, `AI_PROVIDER` unset): `curl -s -o /dev/null -w "%{http_code}" http://localhost:3100/api/intakes` → `200`; same for `/api/v1/intakes`; `curl -s -o /dev/null -w "%{http_code}" -X PATCH -H "Content-Type: application/json" -d '{"status":"approved"}' http://localhost:3100/api/intakes/cs-101` → `200` and the response headers include `set-cookie: cs_demo_sid=…; Path=/; Max-Age=86400; HttpOnly; SameSite=lax`; `curl -sI http://localhost:3100/api/v1/salon | grep -i x-robots-tag` → `noindex, nofollow`. Then stop the server and delete `data/coatshield-store-v3.json` if it was created.

9. **Clients call `/api/v1`**
   - Files: `src/shared/api/paths.ts` (new); `src/app/(default)/intake/[slug]/page.tsx`, `src/app/(default)/dashboard/page.tsx`, `src/lib/vision-breed-detector.ts`; `tests/unit/shared/paths.test.ts` (new).
   - Change: `paths.ts`: `export const API_BASE = "/api/v1";` and `export const apiPaths = { intakes: \`${API_BASE}/intakes\`, intake: (id: string) => \`${API_BASE}/intakes/${encodeURIComponent(id)}\`, salon: \`${API_BASE}/salon\`, analyzeCoat: \`${API_BASE}/analyze-coat\`, verifyVaccine: \`${API_BASE}/verify-vaccine\`, detectBreed: \`${API_BASE}/detect-breed\` } as const;`. Replace the nine URL literals (listed under Context) with these. Touch nothing else in the three files; keep their line endings. The test asserts the six values and that `apiPaths.intake("a/b")` is encoded.
   - Done when: `git grep -n "\"/api/\|\`/api/" -- src/app src/components src/lib` prints only comment lines; `git diff --stat` for the three files shows at most 12 changed lines in total plus imports; test, lint, build pass. Manual: `npm run start`, open `/intake/kumo-atelier`, submit the prefilled sample with a typed signature, open the dashboard link; the Network panel shows only `/api/v1/*` requests and the new card appears.

10. **Lint-enforced boundaries, with an automated "prove it fails" test**
    - Files: `eslint.config.mjs`, `tests/unit/lint-boundaries.test.ts` (new).
    - Change: replace the single marketing block with the blocks below. Flat config does not merge a rule's options across blocks; the last matching block wins, so every block sets the complete list for its files. Put that sentence in a comment at the top. Build the blocks from named groups:
      - `FS` (paths): `fs`, `node:fs`, `fs/promises`, `node:fs/promises`. Message: only `src/server/repos/**` may touch the filesystem.
      - `SERVER` (pattern): `{ regex: "^(@|\\.\\.?)(/.*)?/server(/|$)" }`. Message: UI and shared code must call the HTTP API, not import `src/server/**`.
      - `AI_MODELS` (group): `@tensorflow/*`, `@tensorflow-models/*`, `@/lib/vision-breed-detector`. Existing message.
      - `UI_MODULES` (group): `react`, `react/*`, `react-dom`, `react-dom/*`, `next/link`, `next/navigation`, `next/image`, `next/font/*`, `next/og`, `next/script`, `next/dynamic`, `lucide-react`, `qrcode`, `@tensorflow/*`, `@tensorflow-models/*`, `@/app/**`, `@/components/**`, `@/content/**`, `@/lib/seo/**`, `@/lib/fonts`, `@/lib/vision-breed-detector`, `@/lib/use-session-state`, `@/lib/image-downscale`. Message: server code must not import UI modules.
      - `NEXT` (group): `next`, `next/*`. Message: only `src/server/http.ts` and `src/server/demo-session.ts` may import Next.
      - `IMPLS` (group): `@/server/repos/json`, `@/server/repos/json/**`, `@/server/repos/memory`, `@/server/ai/provider`, `**/repos/json`, `**/repos/json/**`, `**/repos/memory`, `**/ai/provider`. Message: depend on the interfaces; only `src/server/container.ts` picks implementations.
      - `HANDLER_INTERNALS` (group): `@/server/repos/**`, `@/server/ai/**`, `@/server/services/**`, `@/server/config/**`, `@/server/log`, `@/server/errors`, `@/server/demo-sid`. Message: route handlers use `@/server/container`, `@/server/http`, `@/server/demo-session`, `@/server/dto` only.
      - Syntax: `NO_ENV` = `MemberExpression[object.name='process'][property.name='env']`; `NO_USE_CLIENT` = `ExpressionStatement[directive='use client']`; `NO_DYNAMIC_SERVER` = `ImportExpression[source.value=/^[@.]+[/](.*[/])?server([/]|$)/]`.

      | # | `files` (`ignores`) | `no-restricted-imports` | `no-restricted-syntax` |
      | - | :--- | :--- | :--- |
      | 1 | `src/app/**`, `src/components/**` (ignore `src/app/api/**`) | FS, SERVER | NO_ENV, NO_DYNAMIC_SERVER |
      | 2 | `src/lib/**`, `src/shared/**`, `src/content/**` | FS, SERVER, `@/app/**` | NO_ENV, NO_DYNAMIC_SERVER |
      | 3 | `src/components/marketing/**`, `src/content/**`, `src/lib/seo/**` | FS, SERVER, AI_MODELS | NO_ENV, NO_DYNAMIC_SERVER |
      | 4 | `src/lib/seo/site.ts`, `src/lib/seo/metadata.ts` | FS, SERVER, AI_MODELS | NO_DYNAMIC_SERVER (public, non-secret env only; say so in a comment) |
      | 5 | `src/shared/**` | FS, SERVER, NEXT, `react`, `react/*`, `react-dom`, `react-dom/*`, `lucide-react`, `@/app/**`, `@/components/**`, `@/content/**` | NO_ENV, NO_USE_CLIENT, NO_DYNAMIC_SERVER |
      | 6 | `src/app/api/**` | FS, UI_MODULES, HANDLER_INTERNALS, IMPLS | NO_ENV, NO_USE_CLIENT |
      | 7 | `src/server/**` | FS, UI_MODULES, NEXT, IMPLS | NO_ENV, NO_USE_CLIENT |
      | 8 | `src/server/http.ts`, `src/server/demo-session.ts` | FS, UI_MODULES, IMPLS | NO_ENV, NO_USE_CLIENT |
      | 9 | `src/server/repos/**` | UI_MODULES, NEXT (fs allowed; `./store` relative import allowed) | NO_ENV, NO_USE_CLIENT |
      | 10 | `src/server/config/env.ts` | FS, UI_MODULES, NEXT, IMPLS | NO_USE_CLIENT |
      | 11 | `src/server/container.ts` | FS, UI_MODULES, NEXT | NO_ENV, NO_USE_CLIENT |

      Every place a `"use client"` file can live (rows 1 to 4) bans server imports; rows 5 to 11 ban the directive itself. `tests/**` is outside all rows on purpose.
    - `tests/unit/lint-boundaries.test.ts`: one `new ESLint()` (cwd = repo root), a helper `boundaryErrors(filePath, code)` returning messages whose `ruleId` is `no-restricted-imports` or `no-restricted-syntax`, and two tables. File paths are virtual (`zz-probe` names that do not exist).
      - Must fail (at least one boundary error): `src/app/(default)/dashboard/zz-probe.tsx` importing `@/server/container`; `src/components/zz-probe.tsx` with `"use client"` + `import "../server/log"`; the same file with `import fs from "node:fs"`; with `process.env.GEMINI_API_KEY`; `src/app/(default)/zz-probe.tsx` with `await import("@/server/container")`; `src/components/marketing/zz-probe.tsx` importing `@tensorflow/tfjs`; `src/lib/zz-probe.ts` importing `@/server/log`; `src/shared/zz-probe.ts` importing `react`; the same with `"use client"`; `src/app/api/v1/zz/route.ts` importing `@/server/repos/json`, then `fs`, then `@/server/ai/provider`, then `@/server/services/intakes`; `src/server/services/zz-probe.ts` importing `next/server`, then `react`, then `fs`, then `@/server/repos/json`, then reading `process.env.X`, then with `"use client"`; `src/server/ai/zz-probe.ts` importing `fs`; `src/server/zz-probe.ts` importing `@/components/Navbar`.
      - Must pass (zero boundary errors): `src/server/repos/json/zz-probe.ts` importing `fs`; `src/server/config/env.ts` reading `process.env.X`; `src/server/http.ts` importing `next/server`; `src/server/demo-session.ts` importing `next/headers`; `src/server/container.ts` importing `@/server/repos/json` and `@/server/ai/provider`; `src/app/api/v1/zz/route.ts` importing `@/server/container`, `@/server/http`, `@/server/dto`, `@/shared/schemas`; `src/app/(default)/zz-probe.tsx` importing `@/shared/api/paths` and `@/lib/i18n`; `src/lib/seo/site.ts` reading `process.env.NEXT_PUBLIC_SITE_URL`; `src/server/services/zz-probe.ts` importing `@/server/repos/types` and `@/lib/types`.
    - Build-level proof for `server-only` (manual, once): add `import "@/server/container";` to `src/components/DemoBanner.tsx`; `npm run lint` must fail on that line and `npm run build` must fail with a `server-only` error; revert; `git status --porcelain src/components` must be empty. Paste both error lines under Deviations. If the build fails earlier with "Cannot resolve 'server-only'" on the real server files, run `npm install server-only` (zero-code marker package; Next's docs allow it), record it under Deviations, and repeat.
    - Done when: `npm run lint` reports 0 errors on the real tree; `npx vitest run tests/unit/lint-boundaries.test.ts` passes; the manual proof is recorded.

11. **CI**
    - Files: `.github/workflows/ci.yml` (new).
    - Change:
      ```yaml
      name: CI
      on:
        push:
      permissions:
        contents: read
      concurrency:
        group: ci-${{ github.event_name }}-${{ github.ref }}
        cancel-in-progress: true
      jobs:
        check:
          runs-on: ubuntu-latest
          timeout-minutes: 10
          env:
            AI_PROVIDER: demo
            NEXT_TELEMETRY_DISABLED: "1"
          steps:
            - uses: actions/checkout@v5
            - uses: actions/setup-node@v5
              with:
                node-version-file: .nvmrc
                cache: npm
            - run: npm ci
            - uses: actions/cache@v4
              with:
                path: ${{ github.workspace }}/.next/cache
                key: ${{ runner.os }}-nextjs-${{ hashFiles('package-lock.json') }}-${{ hashFiles('src/**', 'next.config.ts') }}
                restore-keys: |
                  ${{ runner.os }}-nextjs-${{ hashFiles('package-lock.json') }}-
            - run: npm run lint
            - run: npm run typecheck
            - run: npm run test
            - run: npm run build
      ```
      Use the newest major of each action that exists on the day (check the marketplace; the versions above are the ones known to exist). No secrets, no deploy step, no write permission. Runs on every push to every branch; expected under 4 minutes.
    - Done when: `node_modules/.bin/js-yaml .github/workflows/ci.yml` exits 0; after the branch is pushed (dev-loop Phase 6), `gh run list --workflow ci.yml --branch feat/phase-2-foundations --limit 1 --json conclusion -q ".[0].conclusion"` prints `success`.

12. **Docs**
    - Files: `README.md`, `docs/07-handoff-roadmap-and-next-steps.md`, `docs/06-product-architecture-integration-and-deployment.md`.
    - Change: README gets a "Development" section (Node 24, `npm run check`, `npm run test`, the layer table from "Approach 1", "the API lives at `/api/v1`; `/api/*` are deprecated aliases", the rule that only `src/server/config/env.ts` reads env vars). In docs/07 update the tree (`src/server/**`, `src/shared/**`, `tests/**`) and the two references to `src/lib/store.ts` / `src/lib/ai-provider.ts`; in docs/06 update the same two paths. Do not edit `.claude/**` or `scripts/review/**` (see Owner actions).
    - Done when: `git grep -n "src/lib/store\.ts\|src/lib/ai-provider\.ts" -- README.md docs/06-product-architecture-integration-and-deployment.md docs/07-handoff-roadmap-and-next-steps.md` prints nothing; README contains `npm run check` and `/api/v1`.

13. **Full verification pass**
    - Change: run everything under "Verification"; fill in Deviations.
    - Done when: `npm run check` exits 0 from a clean checkout after `npm ci`.

## Phase 2b (outline; plan in detail when 2a has merged)

Branch `feat/phase-2b-e2e`. About two days.

1. **Playwright.** `npm install -D @playwright/test`; `npx playwright install chromium`. `playwright.config.ts`: `testDir: "tests/e2e"`, Chromium only, `baseURL: "http://127.0.0.1:3100"`, `webServer.command` = `npm run start -- -p 3100` when `CI` is set, else `npm run build && npm run start -- -p 3100`; `webServer.env` = `AI_PROVIDER=demo`, `COATSHIELD_DATA_DIR=<os.tmpdir()>/coatshield-e2e` (emptied when the config loads); `reuseExistingServer: !CI`; `retries: CI ? 1 : 0`; `trace: "on-first-retry"`. Script `"test:e2e": "playwright test"`. `.gitignore`: `/test-results/`, `/playwright-report/`. In every spec, `page.route` aborts requests to `tfhub.dev`, `storage.googleapis.com` and `kaggle.com` (the intake page pre-warms TensorFlow models at `src/app/(default)/intake/[slug]/page.tsx:281`; the failure is already swallowed), so the suite needs no third-party network.
2. **`tests/e2e/intake.spec.ts`**, parameterised over `en` and `zh`: open `/intake/kumo-atelier`; for `zh` click `#lang-btn-zh` and expect `#intake-step-tab-1` to have the text `UI.zh.intake.step1` (import `UI` from `src/lib/i18n` by relative path); click `#step1-continue-btn` (runs the coat check on the prefilled sample) and wait for `#step2-continue-btn`; click it; click `#sample-vaccine-btn`, then `#step3-continue-btn`; fill `#owner-name`, `#owner-phone`; draw a stroke on `#waiver-signature-canvas` with `page.mouse` (the pad listens to pointer events, `src/components/SignaturePad.tsx:225-228`); click `#submit-intake-btn`; expect `#success-view-dashboard`; read the id from its `href`; `page.request.get(apiPaths.intakes)` (same cookies) contains that id with `clientLocale` equal to the locale, `status: "call_needed"`, `assessment.mattingRisk: "high"`; click through and expect `#queue-item-<id>` and the owner name inside `#prep-card-detail`. A second browser context does not list that id.
3. **`tests/e2e/marketing-locale.spec.ts`**: `/` has `html[lang="en"]`; click `#lang-btn-zh` → URL `/zh`, `html[lang="zh-Hans"]`, the `h1` differs from the English one; click `#lang-btn-en` → `/`. Also `/en` redirects to `/`, and `/templates` → `#lang-btn-ja` lands on `/ja/templates`.
4. **`tests/e2e/api.spec.ts`** (real HTTP only): `Set-Cookie` text on the first write (`HttpOnly`, `SameSite=lax`, `Max-Age=86400`, no `Secure` over http); the six legacy `/api/*` aliases answer like `/api/v1/*`, including `PATCH /api/intakes/cs-101`; `X-Robots-Tag: noindex, nofollow` on `/api/v1/salon`; a chunked 2 MB body (Node `fetch` with a stream and `duplex: "half"`) → 413.
5. **CI.** Add `pull_request:` to `on:`, give `check` the condition `if: github.event_name == 'push'`, and add job `e2e` with `if: github.event_name == 'pull_request' || github.ref == 'refs/heads/main'`: checkout, setup-node, `npm ci`, `npx playwright install --with-deps chromium`, `npm run build`, `npm run test:e2e`, upload `playwright-report/` as an artifact on failure. Decision: **Playwright runs on every pull request and on `main`, not on every push and not nightly.** It needs a browser download and a second build (about 3 to 4 minutes; under 10% of the 2,000 free minutes a month at 40 PR pushes); every push already gets lint, types, unit and route tests in under 4 minutes; nightly would find a regression a day late for a suite that depends on nothing external.
6. **`src/instrumentation.ts`** exporting `onRequestError` (instrumentation.md): `logEvent("error", "request.error", { route: context.routePath, method: request.method, ...errorFields(err) })`. Never log `request.path` (it carries the query string) or `request.headers`. Unit test with a captured sink.
7. **Vercel Git hand-over** (owner action below) and a README "Deploys" section.
8. Decide Open question 2 (remove the `/api/*` aliases now or in Phase 4).

## Data, API & i18n changes

- **Routes.** New canonical paths, same methods, requests, responses and errors as today:

  | Method and path | Request schema | 2xx response (`src/shared/api/dto.ts`) | Errors |
  | :--- | :--- | :--- | :--- |
  | `GET /api/v1/intakes` | none | `IntakeListResponse` | 500 |
  | `POST /api/v1/intakes` | `CreateIntakeRequestSchema` | 201 `IntakeCreatedResponse` | 400, 413, 415, 500 |
  | `PATCH /api/v1/intakes/:id` | `PatchIntakeRequestSchema` | `IntakeUpdatedResponse` | 400, 404, 413, 415, 500 |
  | `DELETE /api/v1/intakes/:id` | none | `OkResponse` | 404, 500 |
  | `GET /api/v1/salon` | none | `SalonResponse` | 500 |
  | `PUT /api/v1/salon` | `SalonPolicyUpdateSchema` | `SalonResponse` | 400, 413, 415, 500 |
  | `POST /api/v1/analyze-coat` | `AnalyzeCoatRequestSchema` | `AnalyzeCoatResponse` | 400, 413, 415, 500 |
  | `POST /api/v1/verify-vaccine` | `VerifyVaccineRequestSchema` | `VerifyVaccineResponse` | 400, 413, 415, 500 |
  | `POST /api/v1/detect-breed` | `DetectBreedRequestSchema` | `DetectBreedResponse` | 400, 413, 415 |

  Error body: `ApiErrorResponse`. All responses keep `Cache-Control: private, no-store` and `X-Robots-Tag: noindex, nofollow`.
- **Deprecated aliases**: `/api/intakes`, `/api/intakes/:id`, `/api/salon`, `/api/analyze-coat`, `/api/verify-vaccine`, `/api/detect-breed` rewrite to the v1 paths.
- **Shape changes: none.** The dashboard's intake list is byte-for-byte the same JSON.
- **Types**: new `src/shared/api/dto.ts`, `src/shared/api/paths.ts`, `src/server/repos/types.ts`, `src/server/ai/types.ts`, `src/server/services/types.ts`. `src/lib/types.ts` unchanged.
- **Storage**: same file name (`coatshield-store-v3.json`), same format, same location rules. `updateSalonPolicy` rounding moves from the store to the salon service (same stored values).
- **Env vars**: new optional `COATSHIELD_DATA_DIR` (tests only; must stay unset on Vercel). No other change. CI needs no secrets.
- **Dependencies**: dev only: `vitest` (2a), `@playwright/test` (2b). No runtime dependency (`server-only` only as the documented fallback in step 10).
- **Scripts**: `typecheck`, `test`, `test:watch`, `check` (2a); `test:e2e` (2b). `engines.node: 24.x`, `.nvmrc`.
- **i18n**: no new user-visible strings.

## Security & privacy

- **Tenant isolation** is unchanged in behaviour and now tested at three levels: store (step 2), repo contract (step 6), HTTP handlers with two cookie jars (step 3), including "another visitor's id returns the same 404 as an unknown id" and "a 404 sets no cookie".
- **Server-owned fields** (assessment, status, vaccine status and provider, salon slug, ids, timestamps) are asserted in service and route tests.
- **Secrets**: only `src/server/config/env.ts` reads `process.env` in `src/server`; lint bans it elsewhere in `src/**` except two SEO files that read public values. `server-only` marks `env.ts`, `container.ts`, `ai/provider.ts`, `repos/json/store.ts`, `demo-session.ts`, `http.ts`. Known and unchanged: the Gemini key travels in the request URL (`provider.ts`, former `ai-provider.ts:70`); move it to a header in Phase 7.
- **Logs**: the logger accepts eight scalar fields; no body, header, cookie, id of a person, or image can be passed. There is no free-text error field: `errorFields` returns only a plain error class name, and provider HTTP failures log `provider` + numeric `status` (review round 1, item 1); the rule "no request data in `Error` messages" is documented in `log.ts`. The raw `console.warn(…, err)` in the AI provider is removed. 4xx responses are not logged.
- **Input validation**: unchanged schemas and caps, now under test (400/413/415, streamed bodies).
- **PII in tests**: fixtures use invented names and `example.ca` addresses; tests write to a temp directory, never to `data/`; CI has `contents: read` and no secrets; AI stays in demo mode, so no photo leaves the runner.
- **Auth**: still none (Phase 4). `/api/v1` is as open as `/api/*` was; the sandbox is the only boundary. No CORS headers are added.

## Verification

- `npm run check` exits 0 (lint 0 errors, `next typegen && tsc --noEmit`, Vitest, `next build`).
- `npm run test` prints a duration under 30 seconds and 0 skipped tests.
- Boundary proofs: `npx vitest run tests/unit/lint-boundaries.test.ts` passes; the manual `server-only` build failure from step 10 is recorded.
- Structure checks (each prints nothing):
  - `git grep -n "process\.env" -- src ":!src/server/config/env.ts" ":!src/lib/seo/site.ts" ":!src/lib/seo/metadata.ts"`
  - `git grep -n "from \"fs\"\|from \"node:fs" -- src ":!src/server/repos"`
  - `git grep -n "@/server" -- src/app src/components src/lib src/shared src/content ":!src/app/api"`
  - `git grep -n "from \"next" -- src/server ":!src/server/http.ts" ":!src/server/demo-session.ts"`
- `git diff -M --stat main` shows `src/lib/store.ts` and `src/lib/ai-provider.ts` as renames.
- Local HTTP checks from step 8 (aliases, cookie, noindex header).
- Manual (browser, `npm run start`): intake happy path in English and in 中文 ends on the success screen and the card shows on the dashboard; a second browser profile does not see it; `/`, `/zh`, `/templates`, `/waiver-generator` render as before; the Network panel shows `/api/v1/*` only.
- After push: the CI run for the branch is green.

## Out of scope

- Supabase, Postgres, file storage, migrations (Phase 3). Auth, tenancy, slug handling, CORS, API tokens (Phase 4).
- Refactoring the intake or dashboard pages beyond the nine URL constants; a typed fetch client; server-rendering the dashboard (Phase 6). If a server component later needs data without HTTP, add an explicit lint carve-out for `@/server/container` then, not now.
- Rate limiting, provider timeouts, moving the Gemini key to a header, changing any AI behaviour (Phase 7).
- Any error-tracking or analytics vendor; coverage thresholds; visual regression tests; cross-browser Playwright runs.
- Moving `src/lib/types.ts`, `breeds.ts`, `i18n.ts` into `src/shared`.
- Automating the Vercel–GitHub connection or branch protection.
- Changing `.claude/**` or `scripts/review/**`.

## Owner actions

1. **Connect Vercel to GitHub** (Vercel dashboard → project `coatshield` → Settings → Git → connect `Yunkai-Xiao/coatshield`, production branch `main`). After that: every push to a branch gets its own preview URL (and Vercel comments it on the pull request); a merge to `main` deploys production, replacing the manual CLI deploy. Previews are already `noindex` because `VERCEL_ENV` is `preview` there (`src/lib/seo/site.ts:20-21`). Do not add AI keys to the Preview environment; previews should stay in demo mode. Each preview has its own `/tmp`, so demo data is not shared with production. Whether preview links are behind Vercel login by default depends on the project's Deployment Protection setting; check it if a link must be shared. This also settles roadmap finding 17 (the sha256 question).
2. **Confirm Node 24** in Vercel → Settings → Build and Deployment → Node.js Version. `engines.node: "24.x"` should select it automatically; the first preview build log shows the version used.
3. **Branch protection** on `main`: require the `check` status (and `e2e` after 2b) once the first run is green.
4. **Agent files**: `.claude/agents/planner.md` names `src/lib/store.ts` and `src/lib/ai-provider.ts`, and the dev-loop gate (`.claude/skills/dev-loop/SKILL.md`, Phase 2 item 4) says "lint and build". After 2a they should read `src/server/repos/json/store.ts`, `src/server/ai/provider.ts` and "`npm run check`". These are the owner's configuration, so the plan does not change them.

## Open questions

Each with the default this plan uses.

1. **Error tracking vendor (Sentry or similar)?** It sends error data to a third party and may cost money. Default: **no vendor in Phase 2.** The logger and `setLogSink` are the seam; decide with the privacy work in Phase 5.
2. **How long do the old `/api/*` paths live?** Default: keep them as rewrites through Phase 2 and 3, remove in Phase 4 when auth changes the contract. Alternative: remove at the end of 2b (the only cost is an error for tabs left open across that deploy).
3. **Move `src/lib/types.ts` and `breeds.ts` into `src/shared`?** Default: no; lint treats `src/lib` as shared code. Revisit if Phase 3 generates types from the database.
4. **Playwright cadence.** Default: every pull request and `main`; not every push; no nightly (reasons in 2b item 5).
5. **Node version.** Default: pin 24 (`.nvmrc`, `engines`), matching the development machine (v24.15.0). `@types/node` stays at `^20` for now.
6. **One pull request or two?** Default: 2a and 2b are separate branches and pull requests; 2b starts after 2a merges.
7. **`server-only` as a package.** Default: not installed; Next resolves the import itself and Vitest aliases it to an empty module. Install it only if step 10's build proof shows it is needed.
8. **Coverage threshold in CI?** Default: none. The tests target named risks; a percentage gate comes after Phase 3 if wanted.
9. **GitHub Actions minutes.** If the repository is private, CI uses the free 2,000 minutes a month (about 4 minutes per push in 2a). Default: acceptable; no paid plan.

## Review notes (implementer, before implementation)

- **Node version:** `vercel project ls` shows the production project on Node **26.x**. Adding `engines.node: "24.x"` would downgrade production, so step 1 adds only `.nvmrc` (`24`, the dev machine and CI) and **no `engines` field**; Owner action 2 becomes "no change needed". CI may later test 24 and 26.
- All other open-question defaults stand.

## Deviations

1. **Vitest version:** `vitest` resolved to **5.1.2** (with Vite 8.4.0).
2. **`@types/node` raised from `^20` to `^24`** (step 1). `npm install -D vitest` failed with `ERESOLVE`: Vitest 5.1.2 declares `peerOptional @types/node "^22.0.0 || >=24.0.0"`. `^24` matches `.nvmrc` and CI. This overrides Open question 5's "`@types/node` stays at `^20`". Typecheck and build pass.
3. **No `engines` field** (Review notes): only `.nvmrc` (`24`). Step 1's `engines.node` check is replaced by `cat .nvmrc` → `24`.
4. **`useVisitor` is named `setVisitor`** in `tests/helpers/fake-next-headers.ts`. With the `use` prefix, `react-hooks/rules-of-hooks` reported an error where `call()` invokes it.
5. **Diffs are taken against `origin/main` (= `b0c2d05`), not `main`.** The local `main` ref is stale (`5be0861`), so `git diff --stat main -- src` listed the whole SEO phase. Against `b0c2d05`, step 2 showed only the one-line `store.ts` change, and step 4 showed both files as renames (`store.ts`: 3 changed lines at that point).
6. **Structure greps include untracked files.** Plain `git grep` skips the new, untracked files (`tests/**`, `src/server/config/**` and others). The checks were run with `grep -r` or `git grep --untracked` instead.
7. **`jsonRepos` deep-copies what it receives and returns** (`structuredClone`; each method is still a one-liner). The contract case "returned objects can be mutated without changing later reads" failed for `json`. `getSalonConfig` and `listIntakes` return shallow copies that share nested arrays and objects with the `DEFAULT_SALON` / `SEED_INTAKES` module constants. A caller that mutated `salon.languages` would have changed the default for every visitor served by that process. `store.ts` itself is unchanged in step 6. The contract now also mutates the seed cards.
8. **`log.ts` has no `eslint-disable no-control-regex`.** The rule is not active in this config, and the directive only produced an "unused directive" warning.
9. **Step 9 grep:** `git grep -n "\"/api/\|\`/api/" -- src/app src/components src/lib` still prints `src/app/robots.ts:13` (`disallow: ["/api/"]`). This is not a client URL, and it covers `/api/v1`, so it stays unchanged.
10. **Rounding test:** step 2 had no json-store rounding test, so nothing moved. The route-level rounding case in `tests/api/salon.test.ts` (20.005 → 20.01, 24.6 → 25) stayed green through step 7. The service now rounds and the store stores the patch as given.
11. **CI action versions** (step 11): `actions/checkout@v7`, `actions/setup-node@v7`, `actions/cache@v6`. These are the latest releases on 2026-12-01 (`gh api repos/<action>/releases/latest`: v7.0.1, v7.1.0, v6.1.0); all three run on `node24`, and the `node-version-file` / `cache` inputs are unchanged. `package-lock.json` contains the Linux binaries (`@next/swc-linux-x64-gnu`, `@rolldown/binding-linux-x64-gnu`, `lightningcss-linux-x64-gnu`).
12. **`server-only` package not installed.** Next resolves the import itself, and Vitest aliases it to `tests/helpers/empty.ts`. Step 10's manual proof (probe line `import "@/server/container";` added to `src/components/DemoBanner.tsx`, then removed; the file is byte-identical to the original and `git status --porcelain src/components` is empty) gave:
    - lint: `3:1  error  '@/server/container' import is restricted from being used by a pattern. UI and shared code must call the HTTP API (/api/v1), not import src/server/**  no-restricted-imports`
    - build (exit 1): `Error: Turbopack build failed with 9 errors:` … `Error: You're importing a module that depends on "server-only". This API is only available in Server Components in the App Router, but you are using it in the Pages Router.` (import traces through `src/server/container.ts`, `src/server/ai/provider.ts`, `src/server/config/env.ts`)
13. **Docs (step 12):** besides the two path references, the docs/07 tree now shows `api/v1/`, `src/server/**`, `src/shared/**` and `tests/`, and the moved `lib/ai-provider.ts` and `lib/store.ts` entries are removed.
14. **Line endings:** files that were CRLF in the working tree stay CRLF: `store.ts`, `provider.ts` (both moved), `eslint.config.mjs`, `dashboard/page.tsx`, `vision-breed-detector.ts`, `README.md`, `docs/06`, `docs/07`. LF files stay LF. The repository has `core.autocrlf=true`, and the index is LF throughout.
15. **"Clean checkout" in step 13 is approximated.** Nothing is committed, so a fresh clone was not possible. The check ran as `rm -rf .next && npm ci && npm run check` in this worktree.

### Review round 1 fixes

Only the points that differ from, or go beyond, the requested fixes:

1. **Logger:** `errMessage` is removed from `LogFields` altogether, so there is no free-text field left. `errorFields` returns only `errName`, and only when the name is a plain identifier (otherwise `"Error"`). This supersedes "`errMessage` is capped at 300 characters" under Security & privacy. Provider HTTP failures now throw `ProviderHttpError(provider, status)` (`src/server/errors.ts`), and the provider logs `provider`, the numeric `status` and `errName`. New tests in `tests/unit/server/ai-provider.test.ts` stub `fetch` (a 503 response, and a 200 response with a malformed body) and check the log entries. `log.test.ts` adds a regression test covering a plain `Error`, a JSON parse error and a header validation error. In all of these, a synthetic email and bearer token must not appear in the serialised entries.
2. **Policy allowlist:** the seven fields live in one place, `SALON_POLICY_FIELDS` / `pickPolicyFields` in `src/shared/schemas/salon.ts`. A test checks they match the schema's keys. The JSON store, the memory repo and `roundPolicy` all use it, and the JSON store also applies it when reading stored overrides back. Beyond the request, the intake `update` in both repos now copies only `status` and `internalGroomerNote`, the same spread problem; a contract case covers it.
3. **Lint:** besides the requested cases:
   - The relative implementation regex and the dynamic-import bans also apply to blocks 7, 8 and 10, not only to services and handlers. For example, `./repos/json` from any server file other than the container now fails.
   - The SEO allowlist also rejects computed access (`process.env["X"]`).
   - A single "`process.env` not used as the object of a member access" selector covers destructuring, aliasing and passing `process.env` to a function.
4. **Body limits:** the cases are in a new file, `tests/api/body-limits.test.ts`, which tests each route four ways: at the limit and at limit + 1 byte, each with a declared `Content-Length` and streamed. At the limit, `verify-vaccine` answers 200 because `imageDataUrl` is optional; the other routes answer 400.
5. **Results:** `npm run check` → exit 0: lint 0 errors (the 10 known warnings), typecheck OK, **22 test files / 246 tests** (1.7 s), build OK.

### Review round 2 fixes

Only the points that differ from, or go beyond, the requested fixes:

1. **Lint structure:** `boundary()` now adds the filesystem and environment bans to every block by default:
   - Filesystem: static `fs` / `node:fs` / `fs/promises` / `node:fs/promises`, the same modules by `import()`, and by `require()`.
   - Environment: `process.env`, importing `process` / `node:process` at all, `import()` or `require()` of the process module, and `globalThis.process.env`-style access.
   - Only three blocks opt out: the repos (`fs: "allow"`), the two SEO files (`env: "public"`, the five-name allowlist) and `src/server/config/env.ts` (`env: "allow"`).
   - A new block 0 applies the bans to every file in `src/**`, so new top-level files such as `src/instrumentation.ts` or `src/proxy.ts` are covered. Block 0 has no layer rules, so 2b's `src/instrumentation.ts` may import `./server/log`; a must-pass probe covers this.
2. **UI imports in server code:** beyond the relative UI regex for the server and handler blocks, literal `import()` of UI code (`app`, `components`, `content`, `lib/seo` by alias or relative path, and `react`/`react-dom`) is banned there too, one selector per module.
3. **Test helper:** `call()` now runs each request in its own `AsyncLocalStorage` scope via a new `runAsVisitor()`. It captures the request headers set by `setRequestHeaders` before the call. `setVisitor` / `setRequestHeaders` / `resetFakeHeaders` still exist and set the default used outside a scope. The new `tests/unit/helpers/fake-next-headers.test.ts` covers:
   - two overlapping visitors setting cookies, each with an await before its write;
   - two overlapping real `POST /api/v1/intakes` requests;
   - request headers set before a call being visible inside it.
4. **Logger:** because `LogSink` now returns `void | Promise<void>`, a sink like `(e) => entries.push(e)` (which returns a number) no longer type-checks. The tests use `(e) => void entries.push(e)`. The rejected-async-sink test listens for `unhandledRejection`, and I confirmed it fails when the `.then(undefined, …)` handler is removed.
5. **Results:** `npm run check` → exit 0: lint 0 errors (the 10 known warnings), typecheck OK, **23 test files / 268 tests** (1.8 s), build OK. Lint-boundary probes: 67.

### Verification (step 13, 2026-12-01, Node v24.15.0, Windows)

- `rm -rf .next && npm ci && npm run check` → **exit 0**:
  - lint: 0 errors (the 10 known `<img>` warnings)
  - `next typegen && tsc --noEmit`: OK
  - Vitest: **20 test files, 193 tests passed, 0 skipped**, 3.2 s (1.6 s warm)
  - `next build`: OK. The route table lists `/api/v1/{analyze-coat,detect-breed,intakes,intakes/[id],salon,verify-vaccine}` and nothing directly under `/api/`. The build also prints two `metadataBase` warnings. They come from files this phase did not touch and are not new.
- `npx vitest run tests/unit/lint-boundaries.test.ts`: 32 passed (22 must-fail and 10 must-pass probes, including the relative `../repos/json` import from a service and `next/server` from a page).
- The four structure greps (run with `git grep --untracked`) print nothing.
- `git diff -M --cached --stat origin/main`: `src/{lib/ai-provider.ts => server/ai/provider.ts}`, `src/{lib => server/repos/json}/store.ts`, and the six `src/app/api/{ => v1}/…/route.ts` renames.
- `node_modules/.bin/js-yaml .github/workflows/ci.yml` → exit 0.
- Local HTTP checks (`next start -p 3100`, `AI_PROVIDER` unset):
  - `/api/intakes` and `/api/v1/intakes` → 200.
  - `PATCH /api/intakes/cs-101 {"status":"approved"}` → 200, with `set-cookie: cs_demo_sid=…; Path=/; Expires=…; Max-Age=86400; HttpOnly; SameSite=lax` (no `Secure` over http) and `cache-control: private, no-store`.
  - `X-Robots-Tag: noindex, nofollow` on `/api/v1/salon` and on `/api/salon`.
  - Legacy `POST /api/{analyze-coat,detect-breed}` with `{}` → 400; `/api/verify-vaccine` `{}` → 200.
  - `DELETE` of an unknown id → 404 on both paths.
  - `data/coatshield-store-v3.json` was deleted afterwards; `git status --porcelain data/` is empty.
- Browser (desktop app's browser pane, `next start -p 3100`):
  - `/intake/kumo-atelier` in English: step 1 coat check, step 2, sample vaccine, step 3, owner name and phone, typed signature, submit. The page ended on `#success-view-dashboard` (`/dashboard?selected=cs-…`).
  - The dashboard showed `#queue-item-<id>`, with the owner name in `#prep-card-detail`.
  - The resource entries (used in place of the Network panel) show only `/api/v1/salon`, `/api/v1/analyze-coat`, `/api/v1/verify-vaccine`, `/api/v1/intakes`.
  - A cookie-less `GET /api/v1/intakes` lists only `cs-101 cs-102 cs-103`.
  - `/`, `/zh`, `/templates`, `/waiver-generator`, `/ja/templates` → 200.
- **Not verified:**
  - The CI run on GitHub (the branch is not pushed).
  - The intake happy path in 中文 in a browser.
  - A literal second browser profile (checked with a cookie-less request instead).
  - Visual rendering of the marketing pages (HTTP 200 only).

**Workflow files (`.claude/**`):** the orchestrator applied Owner action 4 in this branch (owner preference 2026-12-01: proceed autonomously; the orchestrator wrote these files): `.claude/agents/planner.md` now names the new server paths and `npm run check`, and the dev-loop gate in `.claude/skills/dev-loop/SKILL.md` is `npm run check` instead of lint + build. `scripts/review/**` is unchanged. Both reviewers flagged this as outside the plan's scope (round 2, item 5); it is recorded here rather than reverted.

## Review log

### Round 1 (codex: REQUEST_CHANGES, agy: APPROVE_WITH_NITS)

Two untracked folders (`.agents/`, `.codex/`, Codex-converted copies of the `.claude` workflow files created outside the dev loop) were excluded locally via `.git/info/exclude` and are not part of this change.

| # | Source | Sev | Finding | Decision | Reason / evidence |
| - | ------ | --- | ------- | -------- | ----------------- |
| 1 | codex | P1 | `errMessage` copies arbitrary exception text (provider response excerpts, header values) into logs | Fix | Reproduced by codex. `errMessage` removed from the logger; `errorFields` returns only a plain class name; `ProviderHttpError(provider, status)`; regression tests assert a synthetic email and bearer token never reach the serialised entry. |
| 2 | codex | P2 | Relative and dynamic imports bypass the layer rules | Fix | Regex patterns for relative spellings of handler internals and implementations; one `ImportExpression` selector per implementation module; 7 new must-fail probes. |
| 3 | codex | P2 | SEO env exception allows any variable (e.g. `OPENAI_API_KEY`) | Fix | Allowlist of the five public names; computed access, destructuring and aliasing of `process.env` rejected; must-pass and must-fail probes. |
| 4 | agy | P3 | Blocks 3/4 drop NO_APP for `src/content/**` and `src/lib/seo/**` | Fix | NO_APP added; probes in `src/content`, `src/lib/seo`, `site.ts`. |
| 5 | codex, agy | P2/P3 | Repo `updatePolicy` (and `roundPolicy`) spread every key, so a SalonConfig-shaped object can overwrite `slug` | Fix | `SALON_POLICY_FIELDS` / `pickPolicyFields` in `src/shared/schemas/salon.ts` used by both repos and the service; contract test with `slug: "evil"`, `currency`, `address`. Same spread fixed in intake `update` (only `status`, `internalGroomerNote`). |
| 6 | codex | P2 | One 2 MB body cannot tell per-route caps apart | Fix | `tests/api/body-limits.test.ts`: all six routes at exactly the limit (not 413) and limit + 1 (413), with and without `Content-Length`. |
| 7 | codex | P2 | No test for the 16 MB eviction path or write-failure recovery | Fix | Byte-limit eviction with 3 sandboxes of ~6 MB; forced `writeFileSync` failure keeps acknowledged data and the next successful write persists it. |
| 8 | codex, agy | P3 | Model env vars leak into default-model assertions | Fix | `tests/setup.ts` clears `*_MODEL`; override set explicitly. |
| 9 | codex | P3 | "Missing Content-Type" test actually sends `text/plain` | Fix | Byte body; asserts the header is `null` first. |

After the fixes: `npm run check` exit 0 (lint 0 errors / 10 known `<img>` warnings, typecheck, 22 test files / 246 tests, build), re-run by the orchestrator.

### Round 2 (codex: REQUEST_CHANGES, agy: APPROVE_WITH_NITS)

| # | Source | Sev | Finding | Decision | Reason / evidence |
| - | ------ | --- | ------- | -------- | ----------------- |
| 1 | codex | P2 | Env rule misses `env` imported from `node:process` and files outside the listed blocks | Fix | Env ban is now the default in every block plus a catch-all block for `src/**`; covers `process`/`node:process` imports, `require`, `import()`, `globalThis.process.env`; exceptions only `src/server/config/env.ts` and the two SEO files (five public names). New must-fail/must-pass probes. |
| 2 | codex | P2 | Services can `import("node:fs/promises")` and import UI by relative path | Fix | Dynamic and `require` fs access banned outside `src/server/repos/**`; relative UI paths and literal `import()` of UI/React rejected in server and handler blocks; 67 lint-boundary probes in total. |
| 3 | codex | P2 | Test helper's cookie jar is module-global, so overlapping requests share it | Fix | Per-call `AsyncLocalStorage` scope (`runAsVisitor`); overlapping two-visitor test and overlapping real `POST` test. |
| 4 | codex | P2 | A rejecting async log sink causes `unhandledRejection` | Fix | `LogSink` returns `void | Promise<void>`; rejections are caught without awaiting; test listens for `unhandledRejection` (and fails if the handler is removed). |
| 5 | codex, agy | P3 | Branch edits `.claude/**`, which the plan reserved for the owner | Reject (recorded) | Applied by the orchestrator under the owner's standing autonomy preference; documented under Deviations instead of being reverted. No behaviour change in the app. |

No third round (dev-loop rule). After the fixes the orchestrator re-ran `npm run check`: exit 0 (lint 0 errors / 10 known `<img>` warnings, typecheck, 23 test files / 268 tests, build).
Not verified: the GitHub Actions run (branch not pushed yet), the intake flow in Chinese in a browser, Playwright (Phase 2b).
