# Test login (one email + password account, set by environment variables)

- Status: implemented
- Date: 2026-12-02
- Task: "For now just add a test email login" with a default password the owner named (deliberately not described in this public repository); the product name and a domain follow later. The owner wants to reach `/dashboard` on production now, with one test account and no email sent. Real email sign-in follows once a domain exists.

This is a stopgap, not a password system: one account, defined by two server-only environment variables that the owner sets in Vercel. No sign-up, no reset, nothing about the password in the database or the repository.

## Goal

- The owner sets two variables in Vercel, redeploys, opens `/login`, types the test email and password, and lands on `/dashboard` as that account ("Your salon isn't set up yet", Sign out). No email is sent and Supabase is not called.
- It works with only `DATABASE_URL` set. Email sign-in keeps its own switch (`SUPABASE_URL` + `SUPABASE_PUBLISHABLE_KEY`); both can be on together, and `/login` then shows both forms.
- With the two variables unset (today's production, local dev, CI's main suites) nothing changes: `/login` shows what it shows today.
- Deleting the two variables and redeploying turns it off **and** ends the test account's sessions on the next request.
- The repository (public) contains no test email and no password, in code, docs, tests or commits.

## Context

Read on `feat/test-login` (`0cf5746`). Phase 4a-1 (`docs/plans/2026-12-02-phase-4a-auth.md`) is merged and deployed with sign-in off.

- **Service.** `src/server/services/auth.ts:47-155`: `createAuthService({ accounts, identity, now })`. `enabled = accounts !== null && identity !== null` (`:48`). `status()` returns `methods: ["email"]` or `[]` (`:62-64`). `confirm` (`:93-123`) creates the session: `newSessionToken()`, `accounts.signIn(...)`, `cookies.set`, `logEvent("info", "auth.sign_in")`. `currentUser` returns `null` when `identity === null` (`:131`), so today a session cannot be read without Supabase settings. Rate limits go through the local `limit()` (`:56-59`) and `limitKey(kind, value)`.
- **Tokens and keys.** `src/server/auth/token.ts`: `LimitKind = "email" | "ip" | "code" | "confirm"` (`:22`); keys are `<kind>:<40 hex>` and `app.rate_limits.key` is free text up to 100 characters, so a new kind needs **no migration**. Handlers may not import this file (`eslint.config.mjs:99-121`), so new pure helpers placed here need no lint change.
- **Container.** `src/server/container.ts:42-63`: the identity provider is built only when Postgres and both Supabase values are set; `accounts` is the Postgres repo whenever `DATABASE_URL` is set.
- **Env.** `src/server/config/env.ts` is the only reader of `process.env` in `src/server`. `tests/setup.ts:16-33` deletes auth variables before every test file; `tests/e2e/global-setup.ts:20-38` and `scripts/smoke-db.mjs:59-60` blank them; `scripts/check-client-bundle.mjs:7-20` fails the build if the names reach the browser bundle.
- **Storage.** `app.users (id uuid primary key, email text lower-case, …)`, index on `email` is **not** unique; `app.sessions`; `app.rate_limits`. `AccountRepo.signIn` upserts the user by id (`src/server/repos/postgres/accounts.ts:13-43`).
- **HTTP.** `assertSameOrigin` (`src/server/http.ts:76-90`), `readJsonBody` (JSON only), `BODY_LIMITS.auth = 2_048`, errors in `src/server/errors.ts:35-49`. Log fields are a closed set (`route`, `method`, `status`, `code`, `provider`, `durationMs`, `errName`): no email or id can be logged.
- **API.** `src/app/api/v1/auth/{email,confirm,logout}/route.ts`, `src/app/api/v1/me/route.ts` (returns `authService.status()`), `src/shared/api/paths.ts:12-15`, `src/shared/api/dto.ts:59-87` (`AuthMethod = "email" | "google"`, `ApiErrorCode`, `ConfirmResponse`).
- **Login page.** `src/app/(default)/login/page.tsx`: `fetchMe()` → `unavailable` when `!me.auth.enabled`, else the email form (`:113-173`) and the code form. It does not look at `methods` today. `src/components/auth/auth-api.ts` has `postJson` and `fetchMe`. Strings: `UIStrings.auth` in `src/lib/i18n.ts:277-307`, four locales.
- **Tests.** `tests/unit/server/auth-service.test.ts` (memory accounts, fake identity, fake cookies), `tests/unit/server/auth-token.test.ts`, `tests/api/auth-off.test.ts` (no database), `tests/db/auth-api.test.ts` (`describeDb`, `vi.stubEnv` + `vi.resetModules` + dynamic import of `tests/api/routes.ts`, random address and IP per test), `tests/e2e-auth/` (production build on Postgres, port 3101, server env built in `global-setup.ts:50-64`, values handed to workers through `process.env`, see `FAKE_GOTRUE_ENV`). No local Postgres on the owner's machine: `tests/db/*` and `test:e2e:auth` run only in CI.
- **Lint layers.** Handlers import only `@/server/container`, `@/server/http`, `@/server/demo-session`, `@/server/auth/session`, `@/server/dto`, `@/shared/*`. Only the container picks implementations. Only `http.ts`, `demo-session.ts`, `auth/session.ts` import Next. This plan adds no new server module, so `eslint.config.mjs` and `tests/unit/lint-boundaries.test.ts` are **not changed**.

Next.js 16 guides consulted (`node_modules/next/dist/docs/01-app/`): `03-api-reference/03-file-conventions/route.md` (route handler shape, same as the three existing auth routes), `02-guides/authentication.md` (cookie options; route handlers verify the session themselves), `02-guides/data-security.md` (the Origin/Host comparison we already apply), `02-guides/environment-variables.md` (only `NEXT_PUBLIC_` names are inlined into the browser bundle; the two new names are not prefixed). No new Next API is used.

Not checked for this plan, from memory (**needs verification**, owner side): Vercel lets a variable be marked "Sensitive", and a variable change takes effect only after a redeploy.

## Approach

**One more way to prove identity, the same session after it.** A new service method `passwordSignIn` compares the submitted email and password with the configured pair and, on a match, starts a session exactly as `confirm` does (same cookie, same `app.sessions` row, same 30 days). Everything after sign-in (`/api/v1/me`, the proxy, the dashboard page, sign-out) is untouched.

**Switches.** The service receives a third dependency, `testLogin: { email, password } | null`.

- `emailOn = accounts !== null && identity !== null` (as today).
- `passwordOn = accounts !== null && testLogin !== null`.
- `status()` → `methods = [emailOn && "email", passwordOn && "password"]` (in that order), `enabled = methods.length > 0`.
- Sessions are readable when either is on.

The container builds `testLogin` only when `DATABASE_URL` is set and both variables are set and valid (email parses with `EmailSchema`; password is 8 to 128 characters, used exactly as set, not trimmed). Anything else: the method is off and one `auth.test_login_config_invalid` log line (no fields) says so. It never throws at load.

**The account.** An ordinary `app.users` row whose id is `uuidV5(TEST_LOGIN_NAMESPACE, email)`: deterministic, so redeploys and cold starts reuse the same row, and a version-5 UUID cannot equal a Supabase id (version 4). The row is created by the first successful sign-in through the existing `accounts.signIn` upsert. No migration, no seed.

**Comparison.** Both the email and the password are compared, always both, with no early exit: each side is hashed with SHA-256 and the two 32-byte digests go to `crypto.timingSafeEqual`. The result is one boolean. A wrong email and a wrong password take the same path and get the same response: 401 `invalid_credentials`.

**Rate limits.** Two new kinds on the existing table: `password-ip` (20 per client IP per 15 minutes) and `password` (5 per **submitted** address per 15 minutes, whatever the address is, so the limit itself does not reveal which address is the test one). Both are counted before the comparison, on successes too, as `confirm` does.

**Off switch that also ends sessions.** `currentUser` returns `null` for a test-login user (recognised by `user.id === testUserId(user.email)`) unless the method is on and the configured email is that user's email. So removing the variables, or changing the email, locks the account out on the next request even when email sign-in keeps sessions on. Changing only the password does not end existing sessions (documented; one SQL `DELETE` does).

**Login page.** It starts using `me.auth.methods`: the email-code form only when `"email"` is listed, a new email + password form when `"password"` is listed. Both listed: the email form first, the password form under it in the same card.

**Rejected.**

- *A fake `IdentityProvider` that accepts the password as the "code".* It would reuse `confirm`, but `ConfirmRequestSchema` requires a 6-digit code, the email step would have to pretend to send, and the test path would hide inside the email path. A separate method is clearer and is easy to delete later.
- *A password hash column or a users seed.* Storage for a credential that must disappear soon, and a migration. The environment is the store.
- *Hard-coding the account or a default password.* The repository is public.
- *Refusing weak passwords.* Decided by the owner: any value meeting the length rule must work. The risk is stated under Security and Owner actions instead.

## Steps

Work on `feat/test-login`. If `node_modules` is missing, run `npm ci` first. After every step `npm run check` must pass. No step may write a real email address or the word the owner intends to use as a password into any file; tests generate their own values at run time.

1. **Environment**
   - Files: `src/server/config/env.ts`, `tests/unit/server/env.test.ts`, `tests/setup.ts`, `tests/e2e/global-setup.ts`, `scripts/smoke-db.mjs`, `scripts/check-client-bundle.mjs`, `.env.example`.
   - Change:
     - `env.ts`: `authTestLoginEmail(): string | undefined` and `authTestLoginPassword(): string | undefined`, each `process.env.AUTH_TEST_LOGIN_EMAIL || undefined` / `process.env.AUTH_TEST_LOGIN_PASSWORD || undefined`, read at call time. Doc comment: "Stopgap test account (docs/plans/2026-12-02-test-login.md). A secret: never log it."
     - `tests/setup.ts`: add both names to the deleted list. `tests/e2e/global-setup.ts` (`serverEnv`) and `scripts/smoke-db.mjs`: set both to `""`, next to the Supabase lines.
     - `check-client-bundle.mjs`: add `AUTH_TEST_LOGIN_EMAIL`, `AUTH_TEST_LOGIN_PASSWORD` to `FORBIDDEN`.
     - `.env.example`, in "Accounts (optional)": both names commented out with **empty** values and the note: a temporary test account; on only when both and `DATABASE_URL` are set; password 8 to 128 characters; production values are entered only in Vercel; never commit a value.
   - Done when: `npx vitest run tests/unit/server/env.test.ts` passes with a new test "test-login values are undefined when unset or empty, and read at call time"; `git grep -n "AUTH_TEST_LOGIN" .env.example` shows two lines ending in `=`.

2. **Pure helpers**
   - Files: `src/server/auth/token.ts`, `tests/unit/server/auth-token.test.ts`.
   - Change (still `node:crypto` only; update the file's header comment to mention the test account):
     - `LimitKind` gains `"password"` and `"password-ip"`.
     - `export function uuidV5(namespace: string, name: string): string`: SHA-1 over the namespace's 16 bytes followed by the UTF-8 name; take the first 16 bytes; `b[6] = (b[6] & 0x0f) | 0x50`; `b[8] = (b[8] & 0x3f) | 0x80`; format as lower-case `8-4-4-4-12`.
     - `export const TEST_LOGIN_NAMESPACE = "b242876f-2bf4-4cc4-8598-0690740441ee";` (fixed forever: changing it changes the account's id).
     - `export function testUserId(email: string): string` = `uuidV5(TEST_LOGIN_NAMESPACE, email)` (callers pass the lower-cased address).
     - `export function secretsEqual(a: string, b: string): boolean` = `timingSafeEqual(sha256(a), sha256(b))` on the raw 32-byte digests (UTF-8 input).
   - Tests: `uuidV5("6ba7b810-9dad-11d1-80b4-00c04fd430c8", "python.org")` is `886313e1-3b8a-5372-9b90-0c9aee199e5d` (the standard DNS-namespace vector); `testUserId` is stable, differs between two addresses, and matches `/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/`; `secretsEqual` is true for equal strings, false for different strings of equal and of different length and for `""` against a value; `limitKey("password", x)` contains no `@`.
   - Done when: `npx vitest run tests/unit/server/auth-token.test.ts` passes.

3. **Schema, DTO, path, error**
   - Files: `src/shared/schemas/auth.ts`, `src/shared/api/dto.ts`, `src/shared/api/paths.ts`, `src/server/errors.ts`, `tests/unit/shared/schemas.test.ts`, `tests/unit/shared/paths.test.ts`.
   - Change:
     - `schemas/auth.ts`: `PasswordSignInRequestSchema = z.strictObject({ email: EmailSchema, password: z.string().min(1).max(200), next: z.string().max(1024).optional() })` and its inferred type `PasswordSignInRequest`. (The 8-character minimum applies to the configured value only; a short submitted password is simply wrong.) Check `src/shared/schemas/index.ts` re-exports it the way it does `ConfirmRequestSchema`.
     - `dto.ts`: `AuthMethod = "email" | "google" | "password"`; add `"invalid_credentials"` to `ApiErrorCode`. The password route answers with the existing `ConfirmResponse`.
     - `paths.ts`: `authPassword: \`${API_BASE}/auth/password\``.
     - `errors.ts`: `export const invalidCredentials = () => new HttpError(401, "invalid_credentials", "Email or password is incorrect");`
   - Tests: the schema accepts `{ email, password }` and lower-cases/trims the email; rejects a missing or empty password, a 201-character password, a malformed email and an extra key; `apiPaths.authPassword` is `/api/v1/auth/password`.
   - Done when: `npx vitest run tests/unit/shared` passes.

4. **Service**
   - Files: `src/server/services/auth.ts`, `tests/unit/server/auth-service.test.ts`.
   - Change:
     - Export `interface TestLogin { email: string; password: string }` and
       `export function parseTestLogin(email: string | undefined, password: string | undefined): TestLogin | null | "invalid"`: both `undefined` → `null`; exactly one set → `"invalid"`; email fails `EmailSchema.safeParse` → `"invalid"`; `password.length < 8 || password.length > 128` → `"invalid"`; else `{ email: <parsed, lower-cased>, password }` (password untouched).
     - `AuthServiceDeps` gains `testLogin: TestLogin | null`. Inside: `emailOn`, `passwordOn`, `enabled` as in Approach. Constants `PASSWORD_PER_ADDRESS = 5`, `PASSWORD_PER_IP = 20` (exported, same `WINDOW_MS`).
     - Rename `requireEnabled` to `requireEmail` (same body): the email routes answer `auth_unavailable` when only the password method is on.
     - Extract from `confirm` a private `startSession(accounts, cookies, user: UserRecord): Promise<void>` holding today's lines `:109-120` (new token, `accounts.signIn` with `replaceSessionId` from the current cookie and `MAX_SESSIONS`, `cookies.set`). `confirm` calls it and behaves exactly as before.
     - `status()` as in Approach.
     - New `passwordSignIn(cookies, input: { email: string; password: string; next?: string }): Promise<{ next: string }>`:
       1. `accounts === null || testLogin === null` → `authUnavailable()`.
       2. `limit(accounts, limitKey("password-ip", await cookies.clientIp()), PASSWORD_PER_IP)`, then `limit(accounts, limitKey("password", input.email), PASSWORD_PER_ADDRESS)`.
       3. `const emailOk = secretsEqual(input.email, testLogin.email); const passwordOk = secretsEqual(input.password, testLogin.password);` Both lines always run. `if (!(emailOk && passwordOk))` → `logEvent("warn", "auth.test_login_failed")` (no fields) and throw `invalidCredentials()`.
       4. `await startSession(accounts, cookies, { id: testUserId(testLogin.email), email: testLogin.email })`; `await cookies.clearNext()`; `logEvent("info", "auth.sign_in", { code: "test_login" })`; return `{ next: safeNextPath(input.next) }`.
     - `currentUser`: replace the first line with `if (accounts === null || !enabled) return null;`. After `findSessionUser` returns a user, add: `if (user.id === testUserId(user.email) && (!passwordOn || testLogin!.email !== user.email)) return null;` (before `touchSession`; a read still writes and clears nothing).
     - Update the header comment: the two methods, and that nothing logs an email, a password, a token or an id.
   - Tests (extend the existing file; its `service()` helper gains `testLogin`, default `null`; test values are built at run time, e.g. `` `tl-${randomUUID().slice(0, 8)}@example.test` `` and `randomUUID()`):
     1. `status()`: email only → `["email"]`; test login only (`identity: null`) → `{ enabled: true, methods: ["password"] }`; both → `["email", "password"]`; `accounts: null` with a test login → `{ enabled: false, methods: [] }`.
     2. Right pair, `identity: null`: resolves `{ next: "/dashboard" }`; the cookie is set; `currentUser` returns `{ id: testUserId(email), email }`; the stored session id is not the token.
     3. Wrong password, wrong email with the right password, and both wrong: each rejects with status 401, code `invalid_credentials`, the **same** message; no cookie; no user row.
     4. An 8-character password (built in the test as `"x".repeat(8)`) is accepted by `parseTestLogin` and signs in; 7 characters and 129 characters → `"invalid"`; one value missing → `"invalid"`; both missing → `null`; a malformed email → `"invalid"`; an upper-case configured email is lower-cased.
     5. The sixth attempt for one address inside 15 minutes → 429, even with the right password; five attempts for an unrelated address followed by a sixth → 429 too; after the window passes the right pair works.
     6. The 21st attempt from one IP (different addresses) → 429.
     7. `next`: `/dashboard?selected=cs-1` is returned; `https://evil.test` → `/dashboard`; a `cs_login_next` left by an earlier email request is cleared.
     8. Signing in twice in one browser replaces the first session; two sign-ins use one user id.
     9. Method off: `testLogin: null` → `passwordSignIn` rejects `auth_unavailable`; with a test login but `identity: null`, `requestEmail` and `confirm` reject `auth_unavailable`.
     10. Off switch: sign in, then build a second service on the **same** accounts repo with (a) `testLogin: null` and an identity, (b) a test login with a different email, (c) `testLogin: null`, `identity: null`: `currentUser` is `null` in all three; with the original test login it is the user again. An email-code user's session is unaffected by any of this.
     11. `signOut` deletes a test-login session.
     12. No log entry in the run contains `@` or the password (capture with `setLogSink`); the success entry is `auth.sign_in` with `code: "test_login"`.
     13. Every existing test in the file still passes unchanged apart from the helper's new default.
   - Done when: `npx vitest run tests/unit/server/auth-service.test.ts` passes.

5. **Container**
   - Files: `src/server/container.ts`.
   - Change: after the identity block,
     ```ts
     /** The stopgap test account, or null. Needs Postgres; a bad value turns it off (logged), never throws. */
     function testLogin(): TestLogin | null {
       const parsed = parseTestLogin(serverEnv.authTestLoginEmail(), serverEnv.authTestLoginPassword());
       if (parsed === null) return null;
       if (parsed === "invalid" || !usePostgres) {
         logEvent("error", "auth.test_login_config_invalid");
         return null;
       }
       return parsed;
     }
     ```
     and pass `testLogin: testLogin()` to `createAuthService`. Extend the header comment with "Switch 3, the test login: on only when `DATABASE_URL`, `AUTH_TEST_LOGIN_EMAIL` and `AUTH_TEST_LOGIN_PASSWORD` are all set and valid; independent of switch 2."
   - Done when: `npm run typecheck` and `npm run lint` pass (0 errors).

6. **Route**
   - Files: new `src/app/api/v1/auth/password/route.ts`; `tests/api/routes.ts`; `tests/api/auth-off.test.ts`; new `tests/api/test-login-no-db.test.ts`.
   - Change:
     - `route.ts`, same shape as `auth/confirm/route.ts`: `export const dynamic = "force-dynamic";` `POST`: inside `handle("POST /api/v1/auth/password", …)`: `assertSameOrigin(request)`; `parseBody(PasswordSignInRequestSchema, await readJsonBody(request, BODY_LIMITS.auth))`; `const { next } = await authService.passwordSignIn(authCookies(), input)`; `jsonNoStore({ ok: true, next } satisfies ConfirmResponse)`. Imports only `@/server/auth/session`, `@/server/container`, `@/server/http`, `@/shared/*`.
     - `tests/api/routes.ts`: `export * as authPassword from "@/app/api/v1/auth/password/route";`
     - `auth-off.test.ts`: add the password route to the "503 `auth_unavailable`" table (body `{ email: "a@example.test", password: "not-configured" }`) and to the "403 `bad_origin`" table; add "an empty password → 400 `invalid_body`".
     - `test-login-no-db.test.ts`: `vi.stubEnv` both variables (values generated in the test), `vi.resetModules()`, dynamic import of `./routes` and `../helpers/visitor` (as `tests/db/auth-api.test.ts:19-25` does), **no** `DATABASE_URL`: `GET /me` → `{ enabled: false, methods: [] }`; `POST /auth/password` with the right pair → 503 `auth_unavailable`; no `cs_session` set call. `vi.unstubAllEnvs()` in `afterAll`.
   - Done when: `npx vitest run tests/api` passes without a database.

7. **Database API tests**
   - Files: new `tests/db/test-login-api.test.ts`.
   - Change: `describeDb`, same scaffolding as `tests/db/auth-api.test.ts:13-71` (random client IP per browser through `setRequestHeaders`, `ORIGIN`, the `afterAll` that ends `globalThis.__coatshieldSql`). One address and one password generated per **run** (`` `tl-${randomUUID().slice(0, 12)}@example.test` ``, `randomUUID()`), so reruns inside a rate-limit window pass. A helper `load(env)` stubs the given variables, clears the others with `vi.stubEnv(name, "")`, and reloads the routes.
     - With `DATABASE_URL` + the two variables, **no** Supabase values:
       1. `GET /me` → `{ auth: { enabled: true, methods: ["password"] }, user: null, salon: null }`.
       2. `POST /auth/email` and `POST /auth/confirm` → 503 `auth_unavailable`.
       3. Wrong password → 401; a different address with the right password → 401; the two response bodies are deeply equal and their code is `invalid_credentials`; neither sets `cs_session`; `select count(*) from app.users where id = testUserId(email)` is 0.
       4. Right pair → 200 `{ ok: true, next: "/dashboard" }`; the `cs_session` set call has `httpOnly: true`, `sameSite: "lax"`, `path: "/"`, `expires` about 30 days ahead.
       5. `GET /me` as that browser → `user.email` is the address; the body has no `id` key. In the database: exactly one `app.users` row with `id = testUserId(email)`; `app.sessions.id` equals `sessionIdOf(cookie)` and never the cookie.
       6. A second browser signs in: still one user row, two sessions.
       7. With `next: "/dashboard?selected=cs-1"` → that path; with `next: "https://evil.test"` → `/dashboard`.
       8. No `Origin`, and `Origin: https://evil.test` → 403 `bad_origin`, no session row added.
       9. `limitKey("password", email)` and `limitKey("password-ip", ip)` exist in `app.rate_limits`; no key in the table written by this file contains `@`.
       10. A fresh address (random, not the configured one) five times with a wrong password, then a sixth → 429 `rate_limited`. Then the configured address: attempts until the sixth in this window → 429 even with the right password. (Order this test last among the sign-in tests, or it locks the others out.)
       11. `POST /auth/logout` → 200; `GET /me` → `user: null`; that session row is gone.
     - Switch tests, each after `load(...)`:
       12. `DATABASE_URL` + the two variables + a `startFakeGoTrue()` URL and key → `methods: ["email", "password"]`.
       13. Sign in (state 12, a new browser with a new IP; if test 10 exhausted the address, use a second run-level address by loading with it), then `load` with the Supabase values only (test-login variables blank): `GET /me` with the same cookie → `enabled: true`, `methods: ["email"]`, `user: null`; `POST /auth/password` → 503 `auth_unavailable`. The session row still exists (a read deletes nothing).
       14. `load` with a 7-character password → `GET /me` reports the method off.
   - Done when: `npx vitest run tests/db/test-login-api.test.ts` is skipped cleanly without `TEST_DATABASE_URL` (0 failures); in CI (`REQUIRE_DB_TESTS=1`) it passes with 0 skipped.

8. **Login page and strings**
   - Files: `src/app/(default)/login/page.tsx`, new `src/components/auth/PasswordSignInForm.tsx`, `src/lib/i18n.ts`.
   - Change:
     - `i18n.ts`: add to `UIStrings.auth` and to all four locales the five keys in "Data, API & i18n changes".
     - `PasswordSignInForm.tsx` (client; props `{ next: string; standalone: boolean }`): a `<form id="login-password-form" noValidate>` with
       - a heading: `standalone` → `<h1 className="section-title">` with `t.auth.loginTitle`; otherwise `<h2>` with `t.auth.passwordTitle`;
       - `<p>` `t.auth.passwordHint`;
       - `<label htmlFor="login-password-email">` `t.auth.emailLabel` + `<input id="login-password-email" type="email" name="username" autoComplete="username" inputMode="email" maxLength={254} required>`;
       - `<label htmlFor="login-password">` `t.auth.passwordLabel` + `<input id="login-password" type="password" name="password" autoComplete="current-password" maxLength={200} required>`;
       - an error `<p className="inline-alert" role="alert">`;
       - `<button type="submit" id="login-password-submit" className="btn btn-primary">` `t.auth.passwordSubmit`, disabled while busy or when either field is empty; both inputs `readOnly` while busy.
       Submit: `postJson<ConfirmResponse>(apiPaths.authPassword, { email, password, ...(next !== AFTER_LOGIN_PATH ? { next } : {}) })`. Success → `window.location.assign(safeNextPath(result.body.next))`. Failure: clear the password field, then `invalid_credentials` → `t.auth.errorCredentials`; `rate_limited` → `t.auth.errorRateLimited`; `invalid_body` / `invalid_json` → `t.auth.errorEmail`; anything else → `t.auth.errorGeneric`. Use the existing classes (`field`, `input`, `btn`, `inline-alert`); no new CSS.
     - `login/page.tsx`: keep `me.auth.methods` in state (`const [methods, setMethods] = useState<AuthMethod[]>([])`, set where the phase becomes `"email"`). In the `phase === "email"` block: render the existing `<form id="login-email-form">` only when `methods.includes("email")`; after it, when `methods.includes("password")`, render `<PasswordSignInForm next={next} standalone={!methods.includes("email")} />`, preceded by an `<hr>` (or the card's existing divider style) when both are shown. The `"code"` phase is unchanged and does not show the password form. Nothing else on the page changes.
   - Done when: `npm run check` passes; `npm run test:e2e` passes (auth off: the unavailable panel is unchanged).

9. **Browser test**
   - Files: `tests/e2e-auth/env.ts`, `tests/e2e-auth/global-setup.ts`, new `tests/e2e-auth/test-login.spec.ts`.
   - Change:
     - `env.ts`: `export const TEST_LOGIN_EMAIL_ENV = "E2E_TEST_LOGIN_EMAIL"; export const TEST_LOGIN_PASSWORD_ENV = "E2E_TEST_LOGIN_PASSWORD";`
     - `global-setup.ts`: before building `env`, generate `` const email = `e2e-tl-${randomUUID().slice(0, 12)}@example.test`; const password = randomUUID(); ``, store them in `process.env[TEST_LOGIN_EMAIL_ENV]` / `[TEST_LOGIN_PASSWORD_ENV]` (the same hand-off as `FAKE_GOTRUE_ENV`), and add `AUTH_TEST_LOGIN_EMAIL: email, AUTH_TEST_LOGIN_PASSWORD: password` to the server's `env`. In `check`, also require `body.auth.methods` to include `"password"`. Never print either value.
     - `test-login.spec.ts` (own context with its own `x-forwarded-for`, as `sign-in.spec.ts:11-15`):
       1. `/dashboard` → `/login?next=%2Fdashboard`; both `#login-email-form` and `#login-password-form` are visible; fill the email and a wrong password → an element with `role="alert"` inside `#login-password-form` is visible, the URL is still `/login…`, the password field is empty, and the context has no `cs_session` cookie. Then the right password → URL `${AUTH_BASE_URL}/dashboard`, `#signed-in-email` has the address; the `cs_session` cookie is `httpOnly`, `sameSite: "Lax"`, expires 29 to 31 days ahead; reload stays signed in; Sign out → `/login`, and `/dashboard` → `/login` again.
       2. No password attempt in this one: `GET /api/v1/me` → `methods` equals `["email", "password"]`; `request.post("/api/v1/auth/password", { headers: { origin: "https://evil.test" }, data: { email: "a@example.test", password: "x" } })` → 403.
       Only test 1 submits the configured address, twice per attempt, so one CI retry stays under the five-per-address limit. Say so in a comment.
     - The existing `sign-in.spec.ts` needs no change (its selectors are the email form's ids; the password form adds only new ids).
   - Done when: in CI, the `e2e` job's `npm run test:e2e:auth` shows `test-login.spec.ts` passed and the 14 existing tests still passed.

10. **Documentation**
    - Files: `README.md`.
    - Change: row for `/login` (`:19`): "Sign-in: an emailed link and 6-digit code; optionally a temporary test account (see Accounts)". In **Accounts**, a bullet "**Test login (temporary).**": on when `DATABASE_URL`, `AUTH_TEST_LOGIN_EMAIL` and `AUTH_TEST_LOGIN_PASSWORD` are all set (password 8 to 128 characters), independent of the Supabase switch; one account, id derived from the email, no email sent, nothing about the password stored; `POST /api/v1/auth/password`, same origin check, 5 attempts per address and 20 per IP per 15 minutes, one generic 401; removing the variables and redeploying turns it off and locks the account out; values live only in Vercel and never in the repo; a short password on a public site can be guessed, so it must go (or get a long random password) before any salon is linked to the account. Link this plan. Update the **Switch** bullet's first sentence so it says *email* sign-in needs the three Supabase-related variables and `enabled` is true when either method is on.
    - Done when: `git grep -n "AUTH_TEST_LOGIN_PASSWORD" README.md` returns at least one line; the README names no address and no password.

11. **Full verification**
    - Run the Verification section; record the results and anything left for the owner under "Review notes" in this file.

## Data, API & i18n changes

**Storage.** No migration. The test account is one `app.users` row (`id = uuidV5(TEST_LOGIN_NAMESPACE, email)`, `email` = the configured address), created by its first sign-in; its sessions are ordinary `app.sessions` rows. New `app.rate_limits` key prefixes `password:` and `password-ip:` (hashed values, as today).

**Env vars**

| Name | Read by | Set where | Secret? | Rules |
| :--- | :--- | :--- | :--- | :--- |
| `AUTH_TEST_LOGIN_EMAIL` | `env.ts` only | Vercel → Production, by the owner | Treat as one | A valid email address; lower-cased |
| `AUTH_TEST_LOGIN_PASSWORD` | `env.ts` only | Vercel → Production, by the owner | **Yes** | 8 to 128 characters, used exactly as typed |

On only when both are set and valid **and** `DATABASE_URL` is set. Neither is `NEXT_PUBLIC_`; `check:bundle` fails if either name reaches the browser bundle.

**API**

| Route | Request | 200 | Errors |
| :--- | :--- | :--- | :--- |
| `POST /api/v1/auth/password` (new) | `{ email, password, next? }`, same-origin, JSON, ≤ 2,048 bytes | `{ ok: true, next }` + `cs_session` | 400 `invalid_body`, 401 `invalid_credentials` (wrong email or wrong password, identical), 403 `bad_origin`, 415, 429 `rate_limited`, 503 `auth_unavailable` (method off) / `service_unavailable` (database down) |
| `GET /api/v1/me` | unchanged | `auth.methods` may now contain `"password"`; `auth.enabled` is true when either method is on | unchanged |
| `POST /api/v1/auth/email`, `/confirm` | unchanged | unchanged | 503 `auth_unavailable` when only the test login is on |

`AuthMethod` gains `"password"`; `ApiErrorCode` gains `"invalid_credentials"`. Cookies: no new cookie.

**i18n** (`UIStrings.auth`, all four locales)

| Key | en | zh | ja | ko |
| :--- | :--- | :--- | :--- | :--- |
| `passwordTitle` | Sign in with a password | 使用密码登录 | パスワードでログイン | 비밀번호로 로그인 |
| `passwordHint` | For test accounts only. | 仅供测试账号使用。 | テスト用アカウント専用です。 | 테스트 계정 전용입니다. |
| `passwordLabel` | Password | 密码 | パスワード | 비밀번호 |
| `passwordSubmit` | Sign in | 登录 | ログイン | 로그인 |
| `errorCredentials` | The email or password is incorrect. | 邮箱或密码不正确。 | メールアドレスまたはパスワードが正しくありません。 | 이메일 또는 비밀번호가 올바르지 않습니다. |

The email label reuses `auth.emailLabel`; the standalone heading reuses `auth.loginTitle`; other errors reuse `errorRateLimited`, `errorEmail`, `errorGeneric`.

## Security & privacy

- **The risk, plainly.** A short, guessable password on a public site means anyone who guesses the email and password gets that account. The limits slow guessing (5 tries per address and 20 per IP per 15 minutes, about 480 tries a day against one address) but a short or common password is among the first guesses. Today the account can see nothing: no salon, no client data, only the "not set up yet" page (salon membership is Phase 4a-2). **Before any salon or client data is linked to this account, the test login must be turned off, or given a long random password and its existing sessions ended (Owner action 5).** 4a-2's plan must carry this as a precondition.
- **No secret in a public repository.** The pair lives only in Vercel. The implementer never sets, sees or asks for it. Tests generate random values at run time; `.env.example` has empty values; this plan does not write or describe the intended value either.
- **Same protections as 4a-1.** Same-origin `Origin` check and JSON-only body (CSRF); per-address and per-IP limits in `app.rate_limits` with hashed keys; `safeNextPath` on `next`; the 256-bit session cookie, stored hashed; `Cache-Control: private, no-store`.
- **No oracle.** One 401 for a wrong email and for a wrong password; both comparisons always run on SHA-256 digests with `timingSafeEqual`; the per-address limit applies to any submitted address. `GET /api/v1/me` does reveal that a password method exists (the page needs it); it reveals nothing about the address.
- **No logging of the pair.** The log's field set has no place for either; the two new events carry at most `code: "test_login"`. The password travels only in the POST body over HTTPS, never in a URL. Step 4 tests that no log line contains `@` or the password.
- **Lock-out is possible.** Someone who knows the test address can keep its counter full and block the owner for 15 minutes at a time. Accepted for a stopgap; the fix is to change the address in Vercel.
- **Turning it off is real.** Removing the variables disables the route and makes the test account's existing sessions unreadable. Changing only the password does **not** end existing sessions; Owner action 5 gives the SQL.
- **PII.** One more email address in `app.users` (the owner's own test address). Nothing else.
- **Same email, two accounts.** If the same address later signs in by email code, it gets a second `app.users` row (a Supabase id). 4a-2's `grant-member` script must match users by id, or refuse an address with two rows.
- **Tenant isolation.** Unchanged: no tenant data sits behind a login yet.

## Verification

- `npm run check` passes locally with no database (lint 0 errors, typecheck, Vitest with the database suites skipped, build, bundle check).
- `npm run test:e2e` passes locally (auth off).
- CI on the pull request is green: `tests/db/test-login-api.test.ts` passed (not skipped) in `check`; `test-login.spec.ts` and the existing `sign-in.spec.ts` passed in `e2e`. These two suites cannot run on the owner's machine (no local Postgres); say so in Review notes rather than claiming a local run.
- The diff contains no real address and no password (the reviewer prompt must not quote the owner's intended value either); `git log -p origin/main..HEAD | grep -i "AUTH_TEST_LOGIN_.*=.\+"` shows no assigned value.
- Manual, local, no variables: `/login` shows the unavailable panel as before.
- Manual, production, after the owner actions:
  1. `curl -s https://coatshield.vercel.app/api/v1/me` → `"enabled":true,"methods":["password"]`.
  2. `/login` shows only the email + password form, in each of the four languages. (The password-only layout has no browser test: the e2e server runs with both methods on.)
  3. A wrong password shows the generic error; the right pair opens `/dashboard` with the test address and "Your salon isn't set up yet"; Sign out returns to `/login`.
  4. `curl -s -X POST https://coatshield.vercel.app/api/v1/auth/password -H "content-type: application/json" -d "{}"` → 403 `bad_origin`.
  5. Vercel → Logs: the sign-in request shows `POST /api/v1/auth/password`, event `auth.sign_in`, and no email or password anywhere.

## Owner actions

Nothing here is done by the implementer. Do not paste either value into chat, an issue, a commit or any file in the repository.

1. Merge the pull request. No database migration is needed (the accounts tables from 4a-1 must already be applied in production; if **DB migrate** has not been run since 4a-1 merged, run it first).
2. Vercel → Project → Settings → Environment Variables → **Production**: add `AUTH_TEST_LOGIN_EMAIL` (the address you will type) and `AUTH_TEST_LOGIN_PASSWORD` (at least 8 characters). Mark both "Sensitive" if the option is offered (**needs verification**). `DATABASE_URL` is already set; the Supabase variables are not needed.
3. Redeploy: `npx vercel deploy --prod`. Variables take effect only on a new deployment.
4. Run the production checks in Verification.
5. **Turn it off:** delete both variables in Vercel and redeploy. The account can no longer sign in and its open sessions stop working at once. Optional clean-up in the Supabase SQL editor: `delete from app.sessions where user_id in (select id from app.users where email = lower(btrim('<the test address>')) and substr(id::text, 15, 1) = '5');`. Run the same statement whenever you change the password: changing it does not end the sessions it opened, and turning the login off and back on with the same address revives unexpired ones. Version-5 ids belong only to test-login accounts, so an email-code account with the same address is not touched. Every older Vercel deployment keeps the variables it was built with, so its own URL still accepts the old password and can issue a session the current deployment honours: before running the statement, check that Deployment Protection covers non-production deployment URLs (Vercel → Settings → Deployment Protection; **needs verification** for this project), or delete the older deployments.
6. **The risk you are accepting:** with a short, common password, anyone who guesses the address and password is in that account. Today the account has no salon and no client data. Turn the test login off, or change the password to a long random one **and** run the statement in action 5, **before** any salon data is linked to it (Phase 4a-2) and before sharing the address with anyone.
7. Rollback of the code: redeploy the previous production deployment; or simply do action 5.

## Out of scope

- Sign-up, password reset, password change UI, password storage or hashing in the database, more than one password account, MFA, CAPTCHA.
- Email delivery, the domain purchase, Supabase template set-up (4a-1's Open question 2, still the owner's).
- Any change to the proxy, the dashboard page, sign-out, the demo, or the lint configuration.
- Salon membership for the test account (4a-2).
- A browser test of the password-only layout (would need a third server configuration).

## Open questions

1. **Variable names.** Default: `AUTH_TEST_LOGIN_EMAIL`, `AUTH_TEST_LOGIN_PASSWORD`.
2. **Sessions when the variables are removed.** Default: the test account is locked out immediately (the `currentUser` check), without waiting for the 30-day expiry. Alternative: leave sessions alone and rely on the SQL `DELETE`.
3. **Per-address limit of 5 per 15 minutes also counts successful sign-ins.** Default: yes (simplest, same as the code flow); the owner signing in more than five times in 15 minutes waits.
4. **Login page with both methods on.** Default: the email form first, the password form below it under "Sign in with a password / For test accounts only." Alternative: hide the password form behind a link.
5. **Translations.** The five new zh/ja/ko strings are the planner's. Default: ship them.
6. **Production URL in the checks.** The plan uses `coatshield.vercel.app`; if the project is renamed before this ships, substitute the new host.

## Review notes

Local, no database (2026-12-02): `npm run check` passed (lint 0 errors, the 10 existing `<img>` warnings; typecheck; Vitest 569 passed / 87 skipped; build), `npm run check:bundle` clean (27 files), `npm run test:e2e` 29 passed (auth off, `/login` unchanged). `git grep` finds no assigned `AUTH_TEST_LOGIN_*` value and no password in the tree.

Not run here (no local Postgres): `tests/db/test-login-api.test.ts` and `npm run test:e2e:auth` (now 16 browser tests). Their first run is CI on the pull request. Not checked by a browser: the password-only `/login` layout (the e2e server runs with both methods on); it is production check 2 after the owner sets the variables.

Left for the owner: Owner actions 2 to 6.

Rebased onto `main` `8bfb772` (PR #7, the UI design system) before CI. `/login` conflicted: the password form now uses the design-system classes (`.stack-*`, `.page-title` / `.card-title`, `.notice-error`, `.btn-block`, no inline styles), a new `.divider` (`<hr>`, documented in `docs/design/design-system.md`) separates the two methods, and the password button is secondary when the email form is shown (one primary per view). After the rebase: `npm run check` (Vitest 625 passed / 87 skipped), `check:bundle` and `test:e2e` (45 passed) pass.

## Review log

### Round 1 (codex: REQUEST_CHANGES, agy: APPROVE_WITH_NITS)

Reports: `.reviews/feat-test-login/round-1/`. The round ran against the stale local `main` (`5be0861`), so its diff also held the already-merged 4a-1 change; no finding concerned that code. Round 2 uses `-Base origin/main`.

| # | Source | Sev | Finding | Decision | Reason / evidence |
| - | ------ | --- | ------- | -------- | ----------------- |
| 1 | codex | P1 | Changing only the password leaves existing test sessions valid, yet the README offered "a long random password" as enough before linking a salon | Fix (docs) | True: `currentUser` checks the address, not the password (by design, Approach). README, Security and Owner action 6 now require ending the sessions too, and say that turning the login off and on again with the same address revives unexpired sessions. A code-level binding (an id derived from the password) was rejected: it would put a function of the password into `app.users` |
| 2 | codex | P2 | The cleanup SQL deletes by email, so it also signs out an email-code account with the same address | Fix | True: `app.users.email` is not unique. The statement now also requires a version-5 id (`substr(id::text, 15, 1) = '5'`): only `testUserId` makes those; Supabase ids are version 4 |
| 3 | codex | P2 | The plan described the owner's intended password | Fix | Removed every description of the value; only the length rule remains |
| 4 | codex | P2 | Both forms can have a request in flight at once | Fix | `/login` holds the email form (send, "I already have a code", the field) while the password form is busy, and the password form while the email form is busy; each submit handler also returns early when locked |
| 5 | codex | P2 | A configured password with CR/LF can never be typed into a password field | Fix | `parseTestLogin` treats a line break as invalid (the method stays off, logged); two unit cases added |
| 6 | codex | P3 | The password error keeps the language it was shown in | Fix | The form stores the error code and renders `errorText(t, code)` |
| 7 | agy | P3 | The e2e-auth setup no longer proves the email method is on | Fix | The startup check now requires both `"email"` and `"password"` in `methods` |
| 8 | agy | P3 | No Review notes in the plan | Fix | Added above |

After the fixes: `npm run check` and `check:bundle` pass as above.

### Round 2 (codex: REQUEST_CHANGES, agy: APPROVE)

Reports: `.reviews/feat-test-login/round-2/` (base `origin/main`). Antigravity confirmed every round-1 fix. This was the last round (at most two); the findings below were checked in the code and fixed without a third.

| # | Source | Sev | Finding | Decision | Reason / evidence |
| - | ------ | --- | ------- | -------- | ----------------- |
| 1 | codex | P1 | An older deployment keeps the old password and can issue a session the current one honours | Fix (docs) | True: each Vercel deployment keeps the variables it was built with, and all share the database and `testUserId`. README and Owner action 5 now say to make sure older deployment URLs are protected (Deployment Protection) or deleted before ending sessions. Whether this project's protection covers them is not verified (owner side) |
| 2 | codex | P2 | The cleanup SQL misses a mixed-case or padded address | Fix | `EmailSchema` lower-cases and trims; both copies of the statement now use `lower(btrim('<the test address>'))` |
| 3 | codex | P2 | The 8-to-128 rule counts UTF-16 units | Fix | `parseTestLogin` counts code points; the request schema and the form allow 256 UTF-16 units, so every accepted value can be submitted. Unit cases with a supplementary character at 4, 128 and 129 |
| 4 | codex | P3 | DB test 11 relied on attempts made by tests 3 to 7 | Fix | Test 11 loads its own pair and makes its five attempts itself |

After the fixes: `npm run check` and `check:bundle` pass (results in the final message); the database and e2e-auth suites run in CI.
