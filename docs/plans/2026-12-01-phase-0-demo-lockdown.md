# Phase 0: Demo lockdown

- Status: implemented (2026-12-01; two independent review rounds, see Review log)
- Date: 2026-12-01
- Task: Make the public demo at coatshield.vercel.app safe for strangers before SEO sends them there: per-visitor sandboxes for all writes, zod validation and body caps on every API route, server-computed triage fields, and a 4-language demo banner. No database, no auth. About two days of work.

## Goal

**Visitor (salon owner or pet parent trying the demo).** Can still do everything: upload a photo, run the coat check, sign the waiver, see the Prep Card on the Groomer Desk, change its status, edit the salon policy. What they submit or change is visible and effective **only in their own browser session**. They always see the three seeded cards (Boba, Mochi, Yuzu). A banner in their language tells them this is a demo, not to enter real personal data, and that data is temporary.

**Every other visitor.** Cannot read, change or delete anything the first visitor entered, and cannot alter the seed cards or the salon policy that the next visitor's waiver is generated from.

**Groomer / owner of CoatShield.** A real phone photo no longer breaks the submit: the browser downsizes it before sending. A request with a wrong shape, wrong type, an oversized body, or a client-invented risk level / price / status is rejected or recomputed on the server.

## Context

What exists today:

- `src/app/api/intakes/route.ts:6-14`: `GET` returns every intake to anyone (finding 1). `:16-75`: `POST` builds the record from the raw body; `assessment` (`:53`), `vaccine` (`:59`), `temperament`, `styleSpec`, `waiver` are stored as sent; `status` (`:35-40`) is derived from the client's `assessment` (finding 5). The id is `cs-${Date.now().toString(36)}` (`:32`). The response echoes the whole record, photo included (`:67`).
- `src/app/api/intakes/[id]/route.ts:4-40`: `PATCH` and `DELETE` act on any id, seed cards included, with no check on `status`.
- `src/app/api/salon/route.ts:16-20` + `src/lib/store.ts:338-343`: `PUT` spreads the raw body into the one shared salon config (finding 2). `src/app/intake/[slug]/page.tsx:225-239` generates the waiver from that config.
- `src/lib/store.ts:11-15`, `:288-332`: one JSON file (`/tmp/coatshield-store-v2.json` on Vercel, `data/coatshield-store-v2.json` locally) plus a module-level fallback; seed cards are copied into the mutable file (`:281-286`), which is why they can be changed for everyone. All functions are synchronous.
- `src/app/api/analyze-coat/route.ts`, `detect-breed/route.ts`, `verify-vaccine/route.ts`: `request.json()` with no size limit and no shape check.
- `src/lib/ai-provider.ts:194`, `:344`: model output is accepted after a two-field truthiness check. `:347-356`: in demo mode the vaccine check returns `verified`, 0.97, with a made-up clinic, with or without a file (finding 6).
- Photos (finding 11): `src/app/intake/[slug]/page.tsx:273-277` reads the file as a full-size data URL into `coatPhotoUrl`; it is posted to `/api/analyze-coat` (`:318`) and again inside the submit (`:424`). The vaccine document is posted full-size too (`:349-358`).
- Breed detection already works on a 640 px copy: `src/lib/vision-breed-detector.ts:136-138` (`renderResizedCanvas(img, 640)`), and posts that copy at JPEG 0.78 to `/api/detect-breed` (`:142`).
- Client error handling: the intake submit ignores `res.ok` (`page.tsx:452-456`); the error block is rendered only in step 4 (`:1491-1507`). The dashboard ignores failures in `updateStatus` (`src/app/dashboard/page.tsx:118-128`) and `handleSaveSalon` (`:130-148`), which sends the **whole** salon object (`:137`).
- The intake form opens pre-filled with a sample dog (finding 13, `page.tsx:158-175`); owner name, phone and email start empty (`:206-208`).
- The signature is a PNG data URL (`src/components/SignaturePad.tsx:42`, `:108`).
- `zod` 4.6.7 is in `node_modules` only as a transitive dev dependency (`package-lock.json:6815`); it is not in `package.json`.
- `.gitignore:44` ignores only `/data/coatshield-store-v2.json`.
- No test runner (`package.json:5-10`). React 19 lint rule `set-state-in-effect` is active (commit `a8919b1`).

Constraints:

- SEO Phase 1a (`docs/plans/2026-12-01-seo-aeo-phase-1.md`) runs next. Its step 2 `git mv`s `src/app/{page.tsx,dashboard,intake,waiver-generator,layout.tsx}`; step 3 edits `LocaleProvider.tsx`, `Navbar.tsx` and adds `nav.templates` to `i18n.ts`; step 5 owns `noindex`, `next.config.ts` headers and all metadata. This plan therefore edits pages **in place**, does not touch `layout.tsx`, `LocaleProvider.tsx`, `Navbar.tsx` or `next.config.ts`, and adds no robots/metadata.
- Architecture (a) is approved: new code goes where Phase 2 expects it (`src/shared/` for zod schemas, `src/server/` for server-only helpers). `src/lib/store.ts` stays the storage module; Phase 2 puts it behind a repo interface.

Next.js 16 guides consulted (all under `node_modules/next/dist/docs/01-app/`):

- `01-getting-started/15-route-handlers.md` and `03-api-reference/03-file-conventions/route.md` (handlers are not cached by default; `params` is a Promise; cookies may be read and set in a handler)
- `03-api-reference/04-functions/cookies.md` (`cookies()` is async; `.set` only in a Route Handler or Server Function; options `httpOnly`, `sameSite`, `secure`, `maxAge`, `path`) and `headers.md`
- `03-api-reference/03-file-conventions/proxy.md` and `01-getting-started/16-proxy.md` (Middleware is now Proxy; "should not attempt relying on shared modules or globals"). **Not used**: the cookie is set lazily inside the route handlers that write.
- `02-guides/backend-for-frontend.md` ("Verify payloads": validate content type and size; in-memory rate limiters count per instance; do not send `Cache-Control: public` on responses that depend on credentials)
- `02-guides/data-security.md` ("Validating client input", "Controlling return values", Data Access Layer)

The docs give no built-in body-size limit for Route Handlers, so the cap is enforced in our code. Vercel's own request-body limit for functions (4.5 MB to my knowledge) **needs verification**; every cap below is at most 1.2 MB, so the answer does not change the design.

## Approach

### 1. Sandbox per browser session

- **Key.** Cookie `cs_demo_sid`, value `<uuid>.<issuedAt>` where `<uuid>` is `crypto.randomUUID()` and `<issuedAt>` is `Date.now().toString(36)`. Attributes: `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age` = seconds left of a 24-hour life, `Secure` when `process.env.VERCEL` is set or the request carries `x-forwarded-proto: https` (so `npm run start` over plain http still works with curl and browsers; on Vercel it is always `Secure`). No signing: the id is 122 random bits, grants access only to that visitor's own demo data, and there is no secret store yet.
- **Lazy.** The cookie is set by the first **write** (create intake, patch, delete, save salon). Reads without a cookie return the seed view and set nothing, so crawlers and people who only look get no cookie.
- **Lifetime is fixed, not sliding.** A sandbox expires 24 hours after the `issuedAt` in its id, on every instance. A cookie whose `issuedAt` is older than 24 hours, more than 60 seconds in the future, or malformed counts as no cookie. This is what lets the banner say "not kept beyond 24 hours".
- **Seed is code, not data.** `DEFAULT_SALON` and `SEED_INTAKES` stay constants in `store.ts` and are never written to the file. The file holds only sandboxes: each has the visitor's own intakes, their salon overrides, and their patches to seed cards (`status`, `internalGroomerNote`, `deleted`). A visitor's view = seed with their patches applied + their own intakes. There is no code path that changes the seed for anyone else.
- **Bounds.** At most 5 own intakes per sandbox (a 6th drops that sandbox's oldest), at most 200 sandboxes per instance, and at most 16 MB of serialized store; beyond either, the least recently updated other sandboxes are evicted.
- **File.** New file name `coatshield-store-v3.json` (same directory rule as today), written atomically (temp file + rename). The old `coatshield-store-v2.json`, which may hold whatever earlier visitors typed, is deleted on first load.

What is **not** guaranteed, and why that is acceptable for a demo:

| Not guaranteed | Why | Acceptable because |
| :--- | :--- | :--- |
| A visitor always sees their own submission | Each serverless instance has its own `/tmp`. A submit on instance A is not on instance B. | The failure is "my demo card is missing", never "someone else sees it". The banner says data can reset at any time. Phase 3 (database) removes it. |
| Data survives | Cold start or redeploy wipes `/tmp`. | Same. |
| Physical deletion exactly at 24 h | Expired sandboxes are unreadable from the moment they expire, and are removed from the file the next time that instance touches the store, or when the instance is recycled. | No request can reach expired data. |
| Protection from eviction | Someone cycling cookies can push other visitors' sandboxes out of one instance (200-sandbox / 16 MB bound). | Nuisance only; no disclosure. Rate limiting arrives with the live AI key (Phase 7). |
| Server-side "delete my data now" | A delete would reach only the instance that served it. | Not offered, rather than offered and not honoured. Phase 5 does it properly. |

Within one instance there is no read-modify-write race: every store function is synchronous, and each handler finishes all `await`s (AI calls) before its single store call.

Rejected alternatives:

- **Keep submissions only in the browser (`sessionStorage`), no server writes.** Strongest privacy, but the dashboard, `PATCH` and the salon settings would need a second client-side data path that Phase 2/3 throws away, and the API would still need the same validation. More than two days, and it changes how both pages work.
- **Proxy (`src/proxy.ts`) that issues the cookie on every request.** Sets a cookie for every crawler and visitor, runs on every request, and the Proxy guide warns against sharing module state with handlers. Lazy issue in the handler needs none of that.
- **A small shared KV store now.** Fixes the cross-instance gap but adds a vendor, env vars and a second storage API one phase before Supabase. See Open questions 4.

### 2. Validation, body caps, server-owned fields

Every handler follows one shape: `readJsonBody(request, cap)` → `parseBody(schema, data)` → session → store/AI → `jsonNoStore(...)`. Schemas live in `src/shared/schemas/` and import nothing from `next` or `node:*`, so Phase 2 reuses them for `/api/v1` and for client-side form checks.

Body caps per route (bytes, enforced by `Content-Length` pre-check **and** by counting while reading, so a chunked body cannot bypass it):

| Route | Cap | Largest field |
| :--- | --: | :--- |
| `POST /api/intakes` | 1,200,000 | coat photo ≤ 700,000 chars + signature ≤ 300,000 chars |
| `POST /api/analyze-coat` | 750,000 | coat photo ≤ 700,000 chars |
| `POST /api/verify-vaccine` | 950,000 | document ≤ 900,000 chars |
| `POST /api/detect-breed` | 320,000 | 640 px copy ≤ 300,000 chars |
| `PATCH /api/intakes/[id]` | 2,048 | note ≤ 1,000 chars |
| `PUT /api/salon` | 4,096 | |

This replaces the roadmap's single 2 MB cap: with the client downscale below, no legitimate request comes near 1.2 MB.

**Photos: the browser downsizes before sending.** New helper `downscaleImageFile` draws the file to a canvas and exports JPEG:

| Use | Long edge | JPEG quality | Hard ceiling (data-URL chars) | Typical result |
| :--- | --: | --: | --: | :--- |
| Coat photo | 1280 px | 0.80 | 600,000 | 150–350 KB |
| Vaccine document (sent only when a live AI provider is on) | 1600 px | 0.80 | 800,000 | 250–550 KB |

If the result exceeds the ceiling it retries at quality 0.7, 0.6, 0.5, then at 75% of the edge, so the ceiling always holds. Breed detection keeps receiving the **original** file exactly as today (it makes its own 640 px working copy in the browser); the original never leaves the browser and is no longer kept in React state. The 1280 px edge is a Phase 0 choice for a JSON store; Phase 3b (signed uploads to storage) may raise it to the roadmap's 1600 px.

**Fields the server no longer trusts:**

| Field | Before | Phase 0 |
| :--- | :--- | :--- |
| `assessment` (risk, minutes, price, zones, texts) | stored as sent | **Ignored.** The server recomputes it at submit with `analyzeCoatPhoto` from the validated pet fields, the submitted photo and the sandbox's own dematting rate. Model output is validated with `CoatAssessmentCoreSchema` (enums, minutes 0–600, prices 0–5000, text lengths); on failure the built-in heuristic is used. |
| `status` on create | derived from client `assessment` | Derived by the same rule from the **server** assessment and the validated `temperament`. |
| `status` on `PATCH` | any value | One of `pending`, `approved`, `quiet_slot`, `call_needed`; only `status` and `internalGroomerNote` are accepted. |
| `vaccine.status` | stored as sent | Recomputed from the three dates: any date missing or not a real `YYYY-MM-DD` → `missing` (all fields blanked); earliest date earlier than today + 30 days → `expiring_soon`; else `verified`. |
| `vaccine.providerUsed` | stored as sent | Set to the server's active provider. `confidence` must be 0–1. |
| `vaccine.clinicName`, dates | stored as sent | Still the client's claim (length- and format-checked). The server cannot re-verify them without keeping the OCR result server-side; that is Phase 7. In demo mode they are sample values and are now labelled as such in the UI. |
| `id`, `createdAt`, `waiver.signedAt`, `salonSlug` | `salonSlug` from client | All set by the server; `salonSlug` is the salon's own slug. |
| `coatPhotoUrl` | any string | One of the three sample paths, or a `data:image/(jpeg\|png\|webp);base64,` URL within the length limit. |
| `waiver.signatureDataUrl` | any string | `data:image/png;base64,` URL, 1–300,000 chars. The two required clauses must be `true`. |
| `petBreed` / `breed` | any string | Must equal the English label of an entry in `BREED_OPTIONS` (what the client already sends). |
| Salon fields on `PUT` | whole body spread into config | Only `name`, `city`, `dematRatePer15Min`, `cancellationHours`, `noShowFeePercent`, `seniorSurcharge`, `threeStrikeMattingRule`, each bounded. `slug`, `currency`, `languages`, `address`, `phone` and unknown keys are dropped. Stored as that visitor's overrides only. |

### 3. Demo banner and honest labels

A `DemoBanner` client component, rendered at the top of the intake page (form and success views) and of the dashboard, with strings in `i18n.ts`. Not dismissible, not sticky, hidden in print.

### 4. Other roadmap findings: what is in, what is out

| Finding | Decision | Reason |
| :--- | :--- | :--- |
| 6 (fake "OCR Verified 97%") | **In, small.** In demo mode the intake shows "Sample result (demo)" instead of "OCR Verified", the dashboard adds the same badge next to the status, and the vaccine document is **not uploaded at all** (the server would ignore it). The coat photo is likewise not sent to `/api/analyze-coat` in demo mode. | A stranger who uploads a real vet record is otherwise told a made-up clinic "verified" it, and their document is transmitted for nothing. About two hours. |
| Silent failures (UI audit) | **In, minimal.** Intake and dashboard show one localized error when a request is rejected. | Validation now returns 400/413; without this the user would be stuck with no message. |
| 1, 2, 5, 11 | In (sections 1 and 2). | |
| 13 (sample dog pre-filled) | **Out**, Phase 6. | The prefill is what lets a visitor finish the demo in a minute; owner name, phone and email already start empty; the banner covers the rest. |
| 7 (rate limit, timeouts) | **Out**, Phase 7. | No cost exposure in demo mode; an in-memory limiter counts per instance (BFF guide). Store growth is bounded here instead. |
| 12 (pre-ticked consent, waiver evidence), 14 (privacy policy) | Out, Phase 5. | |
| 4 (slug ignored), 3 (durable storage) | Out, Phases 4 and 3. | |

## Steps

Paths are relative to the repo root. Run curl checks in Git Bash against `npm run build && npm run start` (port 3000). Steps 4 to 8 change the API contract; the UI keeps working after each step because unknown request keys are dropped, not rejected.

0. **Pre-flight**
   - Files: none.
   - Change: `npm install` if `node_modules/` is missing. Stay on `feat/phase-0-demo-lockdown`. Run `npm run lint` and `npm run build`.
   - Done when: both pass on the untouched tree.

1. **Add zod**
   - Files: `package.json`, `package-lock.json`.
   - Change: `npm install zod@^4` (4.6.7 is already in the lockfile as a dev transitive; this makes it a direct dependency). Read `node_modules/zod/README.md` before writing schemas; use only `z.object`, `z.enum`, `z.string`, `z.number`, `z.boolean`, `z.literal`, `z.union`, `.optional()`, `.refine()`, `.safeParse()`, `z.infer`.
   - Done when: `package.json` lists `zod` under `dependencies`; `npm run build` passes.

2. **Shared schemas**
   - Files: new `src/shared/schemas/common.ts`, `intake.ts`, `salon.ts`, `ai.ts`, `index.ts` (re-exports).
   - Change: no `"use client"`, no imports from `next`, `node:*`, `@/server/*` or `@/lib/store`. Imports allowed: `zod`, `@/lib/types` (types only), `@/lib/breeds`.
   - `common.ts`:
     - `BODY_LIMITS = { intakeCreate: 1_200_000, analyzeCoat: 750_000, verifyVaccine: 950_000, detectBreed: 320_000, intakePatch: 2_048, salonUpdate: 4_096 } as const`.
     - `IMAGE_LIMITS = { coatPhotoChars: 700_000, signatureChars: 300_000, vaccineDocChars: 900_000, breedCopyChars: 300_000 } as const`.
     - `text(max, min = 0)`: `z.string().trim().min(min).max(max)` refined to reject control characters other than `\n` and `\t` (`/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/`).
     - `imageDataUrl(maxChars, mimes)`: string, length ≤ `maxChars`, matching `^data:image/(<mimes joined by |>);base64,[A-Za-z0-9+/]+={0,2}$`.
     - `LocaleSchema = z.enum(["en","zh","ja","ko"])`; `LocalizedTextSchema` = object of four `text(2000, 1)`.
     - `IsoDateSchema`: string matching `^\d{4}-\d{2}-\d{2}$` whose `new Date(v + "T00:00:00Z")` is valid and round-trips to the same `YYYY-MM-DD`.
     - `BreedLabelSchema`: `text(80, 1)` refined with `BREED_OPTIONS.some((b) => b.label.en === v)`.
   - `intake.ts`:
     - `SAMPLE_PHOTO_PATHS = ["/images/boba.jpg","/images/mochi.jpg","/images/yuzu.jpg"] as const`.
     - `PetFieldsSchema`: `petWeightLbs` number finite 1–300; `petAgeYears` 0–30; `weeksSinceLastGroom` 0–104; `brushFrequency` enum `daily|weekly|rarely`.
     - `TemperamentSchema`: five booleans (`isSenior`, `isAnxious`, `dryerSensitive`, `pawSensitive`, `reactiveToDogs`) + `medicalNotes: text(1000)`.
     - `StyleSpecInputSchema`: `preset` enum of the five `StylePreset` values; `bodyLength`, `facePreference`, `earPreference`: `text(120)`; `keepWhiskers` boolean; `customNotes: text(1000)`.
     - `VaccineClaimSchema`: `status` enum `verified|expiring_soon|missing`; `clinicName: text(120)`; `rabiesExpiry`, `dhppExpiry`, `bordetellaExpiry`: `IsoDateSchema` or `""`; `confidence` number 0–1; `providerUsed` any string ≤ 20 (ignored).
     - `WaiverInputSchema`: `signedByName: text(80, 1)`; `signatureDataUrl: imageDataUrl(IMAGE_LIMITS.signatureChars, ["png"])`; `acceptedMattingClause: z.literal(true)`; `acceptedCancellationClause: z.literal(true)`; `acceptedSeniorClause: z.boolean()`.
     - `CreateIntakeRequestSchema`: `clientLocale: LocaleSchema`; `ownerName: text(80, 1)`; `ownerPhone: text(32, 3)`; `ownerEmail: text(120)` refined to contain no whitespace; `preferredDate: text(80)`; `petName: text(40, 1)`; `petBreed: BreedLabelSchema`; the `PetFieldsSchema` fields; `coatPhotoUrl`: `z.enum(SAMPLE_PHOTO_PATHS)` or `imageDataUrl(IMAGE_LIMITS.coatPhotoChars, ["jpeg","png","webp"])`; `temperament`; `styleSpec`; `vaccine: VaccineClaimSchema.optional()`; `waiver`. Plain `z.object` (unknown keys such as `assessment` and `salonSlug` are dropped).
     - `PatchIntakeRequestSchema`: `status` enum of the four `IntakeStatus` values, optional; `internalGroomerNote: text(1000)`, optional; refined so at least one of the two is present.
     - `IntakeIdSchema`: string matching `^cs-[a-z0-9]{1,16}$`.
     - `normalizeVaccine(claim: z.infer<typeof VaccineClaimSchema> | undefined, provider: AIProviderMode, today: Date): VaccineRecord`: pure function implementing the rule in Approach 2 (`missing` result = `{ status: "missing", clinicName: "", rabiesExpiry: "", dhppExpiry: "", bordetellaExpiry: "", confidence: 0, providerUsed: provider }`).
   - `salon.ts`: `SalonPolicyUpdateSchema`: all optional: `name: text(80, 1)`, `city: text(120, 1)`, `dematRatePer15Min` number 0–200, `cancellationHours` number 0–168, `noShowFeePercent` number 0–100, `seniorSurcharge` number 0–200, `threeStrikeMattingRule` boolean; refined so at least one key is present. Export `type SalonPolicyUpdate = z.infer<...>`.
   - `ai.ts`:
     - `AnalyzeCoatRequestSchema`: `breed: BreedLabelSchema`, `weightLbs` 1–300, `ageYears` 0–30, `weeksSinceLastGroom` 0–104, `brushFrequency` enum, `imageDataUrl: imageDataUrl(IMAGE_LIMITS.coatPhotoChars, ["jpeg","png","webp"]).optional()`.
     - `DetectBreedRequestSchema`: `imageDataUrl: imageDataUrl(IMAGE_LIMITS.breedCopyChars, ["jpeg","png","webp"])`.
     - `VerifyVaccineRequestSchema`: `imageDataUrl: imageDataUrl(IMAGE_LIMITS.vaccineDocChars, ["jpeg","png","webp"]).optional()`.
     - `CoatAssessmentCoreSchema` (model output, without `providerUsed`): `detectedBreed: text(120, 1)`; `coatType` enum of the five values; `mattingRisk` enum; `mattingZones`: array (max 8) of `text(80, 1)`; `estimatedMinutes` 0–600; `extraDematMinutes` 0–240; `estimatedPriceMinCAD`, `estimatedPriceMaxCAD` 0–5000; `shaveDownWarningRequired` boolean; `summary`, `groomerActionNote`: `LocalizedTextSchema`.
     - `VaccineModelOutputSchema`: same fields as `VaccineClaimSchema` minus `providerUsed`.
   - Done when: `npm run lint` and `npm run build` pass; `grep -rnE "from \"(next|node:|@/server|@/lib/store)" src/shared` prints nothing.

3. **Server helpers: request reading, errors, session**
   - Files: new `src/server/http.ts`, `src/server/demo-sid.ts`, `src/server/demo-session.ts`.
   - `http.ts`:
     - `class HttpError extends Error { constructor(public status: number, public code: string, message: string, public issues?: { path: string; message: string }[]) }`.
     - `async function readJsonBody(request: Request, maxBytes: number): Promise<unknown>`: (1) `content-type` must start with `application/json` (case-insensitive) else `HttpError(415, "unsupported_media_type")`; (2) if `content-length` is a number greater than `maxBytes` → `HttpError(413, "payload_too_large")`; (3) read `request.body` with `getReader()`, summing `value.byteLength`; when the sum exceeds `maxBytes`, `await reader.cancel()` and throw the same 413; missing body → `HttpError(400, "invalid_json")`; (4) decode with `new TextDecoder("utf-8", { fatal: true })` and `JSON.parse`; any failure → `HttpError(400, "invalid_json")`.
     - `function parseBody<S extends z.ZodType>(schema: S, data: unknown): z.infer<S>`: `safeParse`; on failure throw `HttpError(400, "invalid_body", "Invalid request body", issues.map((i) => ({ path: i.path.join("."), message: i.message })))`.
     - `function jsonNoStore(data: unknown, init?: { status?: number })`: `NextResponse.json` with header `Cache-Control: private, no-store`.
     - `function errorResponse(err: unknown, label: string)`: for `HttpError` → `jsonNoStore({ error: err.message, code: err.code, issues: err.issues }, { status: err.status })`; otherwise `console.error(label, err instanceof Error ? err.message : "unknown error")` and `jsonNoStore({ error: "Server error", code: "server_error" }, { status: 500 })`. Never log a request body.
   - `demo-sid.ts` (pure, no `next` import): `DEMO_TTL_MS = 24 * 60 * 60 * 1000`; `newDemoSid(now: number): string`; `parseDemoSid(value: string | undefined, now: number): { sid: string; issuedAt: number; expiresAt: number } | null` (regex `^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[0-9a-z]{8,9}$`; `issuedAt = parseInt(part, 36)`; null if `issuedAt > now + 60_000` or `now >= issuedAt + DEMO_TTL_MS`).
   - `demo-session.ts`: `DEMO_COOKIE = "cs_demo_sid"`.
     - `async function readDemoSession(): Promise<string | null>`: `(await cookies()).get(DEMO_COOKIE)?.value` through `parseDemoSid`; returns the sid or null. Never sets a cookie.
     - `async function ensureDemoSession(): Promise<string>`: returns the existing valid sid; otherwise creates one and calls `(await cookies()).set(DEMO_COOKIE, sid, { httpOnly: true, sameSite: "lax", path: "/", maxAge: Math.floor(DEMO_TTL_MS / 1000), secure })` with `secure = Boolean(process.env.VERCEL) || (await headers()).get("x-forwarded-proto") === "https"`.
   - Done when: `npm run lint` and `npm run build` pass; `grep -rn "from \"next" src/server/demo-sid.ts` prints nothing.

4. **Sandboxed store, and wire the session into the six handlers**
   - Files: `src/lib/store.ts`, `.gitignore`, `src/app/api/intakes/route.ts`, `src/app/api/intakes/[id]/route.ts`, `src/app/api/salon/route.ts`, `src/app/api/analyze-coat/route.ts`.
   - Change, `store.ts` (keep `DEFAULT_SALON` and `SEED_INTAKES` text unchanged; keep every exported function synchronous):
     - `STORE_FILE` → `coatshield-store-v3.json`. On the first load in a process, `fs.rmSync(path.join(DATA_DIR, "coatshield-store-v2.json"), { force: true })` inside `try/catch`.
     - File shape: `{ version: 3, sandboxes: Record<string, Sandbox> }` with `Sandbox = { issuedAt: number; updatedAt: number; salon: SalonPolicyUpdate; intakes: IntakeRecord[]; seedPatches: Record<string, { status?: IntakeStatus; internalGroomerNote?: string; deleted?: true }> }`.
     - Constants: `MAX_INTAKES_PER_SANDBOX = 5`, `MAX_SANDBOXES = 200`, `STORE_MAX_BYTES = 16_000_000`.
     - `load()`: read and parse the file; if missing, unparsable or not `version: 3`, start from `{ version: 3, sandboxes: {} }`; drop every sandbox whose `issuedAt + DEMO_TTL_MS <= Date.now()` and persist if any were dropped. Keep the existing read-only-filesystem fallback, but hold it on `globalThis` (`globalThis.__coatshieldStore`) instead of a module variable, so all route bundles share it.
     - `save(data, currentSid)`: while there are more than `MAX_SANDBOXES`, or `JSON.stringify(data).length > STORE_MAX_BYTES`, delete the sandbox with the smallest `updatedAt` that is not `currentSid`; then write to `STORE_FILE + ".tmp"` and `fs.renameSync` over `STORE_FILE`.
     - Internal `sandboxFor(data, sid, create)`: looks up `data.sandboxes[sid]`; when `create` is true and it is absent, inserts `{ issuedAt: parseDemoSid(sid, now).issuedAt, updatedAt: now, salon: {}, intakes: [], seedPatches: {} }`.
     - Exports (replace the current ones):
       - `getSalonConfig(sid: string | null): SalonConfig` → `{ ...DEFAULT_SALON, ...sandbox?.salon }`.
       - `updateSalonPolicy(sid: string, patch: SalonPolicyUpdate): SalonConfig` → merge into `sandbox.salon`, with `dematRatePer15Min` and `seniorSurcharge` rounded to 2 decimals and `cancellationHours`, `noShowFeePercent` rounded to integers.
       - `listIntakes(sid: string | null): IntakeRecord[]` → a **new** array: seed cards not marked `deleted`, each as `{ ...seed, ...patchWithoutDeleted }`, plus `sandbox.intakes`, sorted by `createdAt` descending. Never sort or mutate `SEED_INTAKES`.
       - `addIntake(sid: string, record: IntakeRecord): IntakeRecord` → prepend; truncate to `MAX_INTAKES_PER_SANDBOX`.
       - `updateIntake(sid: string, id: string, patch: { status?: IntakeStatus; internalGroomerNote?: string }): IntakeRecord | null` → own intake: merge and return; seed id not deleted in this sandbox: merge into `seedPatches[id]` and return the merged seed card; otherwise `null`.
       - `deleteIntake(sid: string, id: string): boolean` → own intake: remove; seed id not already deleted: `seedPatches[id] = { deleted: true }`; otherwise `false`.
       - `isKnownIntakeId(sid: string | null, id: string): boolean` → true when `id` is visible in `listIntakes(sid)`.
     - Every mutating export sets `sandbox.updatedAt = Date.now()` and calls `save`.
   - Change, `.gitignore`: replace the `/data/coatshield-store-v2.json` line with `/data/coatshield-store-*.json` and `/data/*.tmp`.
   - Change, handlers (shape only; validation comes in steps 5 to 7):
     - `GET /api/intakes`: `listIntakes(await readDemoSession())`; `GET /api/salon`: `getSalonConfig(await readDemoSession())`. Add `export const dynamic = "force-dynamic"` to both route files. Return with `jsonNoStore`.
     - `POST /api/intakes`: id becomes `` `cs-${crypto.randomUUID().replace(/-/g, "").slice(0, 10)}` ``; call `ensureDemoSession()` **after** the awaited `translateCustomNotes`, immediately before `addIntake(sid, record)`.
     - `PATCH` / `DELETE /api/intakes/[id]`: `const sid0 = await readDemoSession()`; if `!isKnownIntakeId(sid0, id)` return 404 **without** creating a session; else `const sid = await ensureDemoSession()` and call the store.
     - `PUT /api/salon`: `updateSalonPolicy(await ensureDemoSession(), body)` (still unvalidated until step 6).
     - `POST /api/analyze-coat`: `getSalonConfig(await readDemoSession())`.
   - Done when (two jars, `B=http://localhost:3000`; the full body file is in Verification):
     - `curl -s -D - -o /dev/null $B/api/intakes | grep -ci set-cookie` prints `0`, and the list has exactly `cs-101`, `cs-102`, `cs-103`.
     - After `curl -s -c a.txt -b a.txt -X PATCH -H "Content-Type: application/json" -d '{"status":"approved"}' $B/api/intakes/cs-101`, jar A's list shows `cs-101` as `approved`; `curl -s -c b.txt -b b.txt $B/api/intakes` and a cookie-less request both show `pending`.
     - After `curl -s -c b.txt -b b.txt -X DELETE $B/api/intakes/cs-102`, jar B lists two cards; jar A and cookie-less list three.
     - `grep -c "Claire Henderson" data/coatshield-store-v3.json` prints `0`; `git status --porcelain data/` prints nothing; `data/coatshield-store-v2.json` no longer exists.

5. **Validate and harden `/api/intakes` and `/api/intakes/[id]`**
   - Files: `src/app/api/intakes/route.ts`, `src/app/api/intakes/[id]/route.ts`.
   - Change, `POST /api/intakes`, in this order inside one `try` whose `catch` returns `errorResponse(err, "POST intakes")`:
     1. `const input = parseBody(CreateIntakeRequestSchema, await readJsonBody(request, BODY_LIMITS.intakeCreate))`.
     2. `const sid = await ensureDemoSession()`; `const salon = getSalonConfig(sid)`.
     3. `const assessment = await analyzeCoatPhoto({ breed: input.petBreed, weightLbs: input.petWeightLbs, ageYears: input.petAgeYears, weeksSinceLastGroom: input.weeksSinceLastGroom, brushFrequency: input.brushFrequency, imageDataUrl: input.coatPhotoUrl.startsWith("data:") ? input.coatPhotoUrl : undefined, dematRatePer15Min: salon.dematRatePer15Min })`.
     4. `const translatedNotes = await translateCustomNotes(input.styleSpec.customNotes, input.clientLocale)`.
     5. `const vaccine = normalizeVaccine(input.vaccine, getActiveProvider(), new Date())`.
     6. Build the `IntakeRecord` field by field (no object spread of `input`): server `id`, `createdAt`; `salonSlug: salon.slug`; `status` by the existing rule using `input.temperament` and the server `assessment`; `preferredDate: input.preferredDate || "Next Available"`; `styleSpec: { ...input.styleSpec, translatedNotes }`; `waiver: { ...input.waiver, signedAt: new Date().toISOString() }`.
     7. `addIntake(sid, record)` (no `await` between step 6 and this call).
     8. Respond `201` with `{ intake: { id, status, createdAt } }` only.
   - Change, `PATCH`: validate `id` with `IntakeIdSchema` (failure → 404 `not_found`); `parseBody(PatchIntakeRequestSchema, await readJsonBody(request, BODY_LIMITS.intakePatch))`; then the 404-before-session logic from step 4; pass only `status` and `internalGroomerNote` that are defined. Unknown id → `HttpError(404, "not_found", "Intake not found")`, identical whether the id exists in another sandbox or nowhere.
   - Change, `DELETE`: same id check and 404 rule; no body is read.
   - Done when (jar A; `intake.json` from Verification, which claims `assessment.mattingRisk: "low"` for a 10-week, rarely brushed Goldendoodle and a `verified` vaccine with a 2020 rabies date):
     - `POST` returns `201` and a body with only `id`, `status`, `createdAt`; `status` is `call_needed`.
     - Jar A's list shows the new card with `assessment.mattingRisk` `high`, `assessment.estimatedPriceMinCAD` `185`, `vaccine.status` `expiring_soon`, `vaccine.providerUsed` `demo`, `salonSlug` `kumo-atelier`. Jar B and cookie-less lists do not contain its id.
     - `curl -s -o /dev/null -w "%{http_code}" -c b.txt -b b.txt -X PATCH -H "Content-Type: application/json" -d '{"status":"approved"}' $B/api/intakes/<A's id>` prints `404`; the same with `-X DELETE` prints `404`; jar A still lists the card as `call_needed`.
     - `-d '{"status":"hacked"}'` on `cs-101` → `400`; `-d '{"ownerName":"x"}'` → `400`; `-d '{"status":"approved"}'` with `-H "Content-Type: text/plain"` → `415`; `-d '{bad'` → `400`.
     - Editing `intake.json` so `coatPhotoUrl` is `https://example.com/x.png`, or `waiver.acceptedMattingClause` is `false`, or `petBreed` is `Dragon` → `400` each time.

6. **Validate `/api/salon`**
   - Files: `src/app/api/salon/route.ts`.
   - Change: `PUT`: `parseBody(SalonPolicyUpdateSchema, await readJsonBody(request, BODY_LIMITS.salonUpdate))` → `ensureDemoSession()` → `updateSalonPolicy`; `catch` → `errorResponse`. `GET` unchanged from step 4.
   - Done when: `curl -s -c a.txt -b a.txt -X PUT -H "Content-Type: application/json" -d '{"dematRatePer15Min":99,"slug":"evil","currency":"USD","languages":[]}' $B/api/salon` returns a salon with `dematRatePer15Min` `99`, `slug` `kumo-atelier`, `currency` `CAD`, four languages; jar B and cookie-less `GET /api/salon` return `20`; `-d '{"dematRatePer15Min":-5}'` → `400`; `-d '{"name":""}'` → `400`; `-d '{"slug":"evil"}'` alone → `400`.

7. **Validate the three AI routes and the model output**
   - Files: `src/app/api/analyze-coat/route.ts`, `src/app/api/detect-breed/route.ts`, `src/app/api/verify-vaccine/route.ts`, `src/lib/ai-provider.ts`.
   - Change, routes: each reads with its `BODY_LIMITS` entry, parses with its schema from `src/shared/schemas/ai.ts`, and returns errors through `errorResponse` (so `detect-breed` returns 400/413/415 for bad input instead of today's blanket 200; a failure **inside** the provider call still returns `{ providerUsed: "demo", petFound: false }` as today). `analyze-coat` passes the parsed fields plus `dematRatePer15Min` from `getSalonConfig(await readDemoSession())`. Responses use `jsonNoStore`.
   - Change, `ai-provider.ts`: at `:194`, replace the truthiness check with `const parsed = CoatAssessmentCoreSchema.safeParse(llmRes.data); if (parsed.success) return { ...parsed.data, providerUsed: llmRes.provider };` (otherwise fall through to the heuristic). At `:344`, the same with `VaccineModelOutputSchema`, and pass the result through `normalizeVaccine(parsed.data, llmRes.provider, new Date())`. No other change in this file.
   - Done when:
     - `curl -s -c a.txt -b a.txt -X POST -H "Content-Type: application/json" -d '{"breed":"Goldendoodle","weightLbs":38,"ageYears":3,"weeksSinceLastGroom":10,"brushFrequency":"rarely"}' $B/api/analyze-coat` returns `estimatedPriceMaxCAD` `507` (jar A's rate is 99 from step 6); the same with jar B returns `270`.
     - `-d '{"breed":"Goldendoodle","weightLbs":"38"}'` → `400`.
     - For each of the four POST routes, a 2 MB body returns `413`: `node -e "process.stdout.write(JSON.stringify({imageDataUrl:'data:image/jpeg;base64,'+'A'.repeat(2e6)}))" > big.json` then `curl -s -o /dev/null -w "%{http_code}" -X POST -H "Content-Type: application/json" --data-binary @big.json $B/api/<route>`; and the same body sent with `-H "Transfer-Encoding: chunked"` also returns `413`.

8. **Browser photo downscale and request error handling in the intake page**
   - Files: new `src/lib/image-downscale.ts`; `src/app/intake/[slug]/page.tsx`.
   - Change, `image-downscale.ts` (browser-only module, no React):
     - `readFileAsDataUrl(file: File): Promise<string>` (FileReader).
     - `downscaleImageFile(file: File, opts: { maxEdge: number; quality: number; maxChars: number }): Promise<string>`: decode with `createImageBitmap(file, { imageOrientation: "from-image" })`, falling back to an `HTMLImageElement` loaded from `URL.createObjectURL(file)` (revoke it afterwards); scale so the long edge is at most `maxEdge` (never upscale); fill the canvas white, draw, `toDataURL("image/jpeg", quality)`. While the result is longer than `maxChars`: retry at quality 0.7, 0.6, 0.5, then multiply the edge by 0.75 and restart at 0.7; give up with a thrown `Error` after 8 attempts. Reject with an `Error` if decoding fails.
     - `COAT_PHOTO_OPTS = { maxEdge: 1280, quality: 0.8, maxChars: 600_000 }`, `VACCINE_DOC_OPTS = { maxEdge: 1600, quality: 0.8, maxChars: 800_000 }`.
   - Change, `page.tsx` (edits in place; no new `useEffect`):
     - New state `activeProvider` (`AIProviderMode`, initial `"demo"`); in the existing `/api/salon` promise callback (`:244-246`) also `if (d.activeProvider) setActiveProvider(d.activeProvider)`.
     - `handleCoatFileChange` (`:269-303`) becomes `async`: clear `errorMsg`, `petCropUrl`, `noPetWarning`, `assessment`; `const small = await downscaleImageFile(file, COAT_PHOTO_OPTS)` (on throw: `setErrorMsg(t.demo.photoError)` and return); `setCoatPhotoUrl(small)`; then `setDetectingBreed(true)` and run the existing detection block unchanged on `await readFileAsDataUrl(file)` (the original). The original data URL is a local variable only.
     - `runCoatAnalysis` (`:318`) and nothing else: send `imageDataUrl` only when `activeProvider !== "demo"` and `coatPhotoUrl` starts with `data:`. After `res.json()`, if `!res.ok` call `setErrorMsg(t.demo.requestError)`. Replace the English literal at `:326` with `t.demo.requestError`.
     - `handleVaccineFileChange` (`:349-359`): when `activeProvider === "demo"`, call `runVaccineVerification()` without reading the file; otherwise `runVaccineVerification(await downscaleImageFile(file, VACCINE_DOC_OPTS))`, with `setErrorMsg(t.demo.photoError)` on throw.
     - `handleSubmitAll`: remove `assessment: finalAssessment` and `salonSlug: slug` from the body (`:412`, `:425`) and delete the now-unused fallback analysis block (`:390-405`); after `res.json()` (`:452`), if `!res.ok || !data.intake?.id` call `setErrorMsg(t.demo.requestError)`; replace the literal at `:458` with `t.demo.requestError`.
     - Render the existing error block (`:1491-1507`) a second time in step 1, directly after the closing `</label>` of the upload dropzone, so photo and coat-check errors are visible there.
   - Done when: `npm run lint` passes with no `set-state-in-effect` report. In a browser against `npm run start`: choosing a JPEG of 5 MB or more shows the preview, breed detection fills breed and weight as before, and the Network tab shows the `/api/intakes` request body under 1.2 MB and status `201`; the card appears on `/dashboard` with the photo. In demo mode, choosing a vaccine file sends a `/api/verify-vaccine` request whose body is `{}`. Choosing a non-image file renamed to `.jpg` shows the localized photo error.

9. **Demo banner, sample labels, dashboard error line**
   - Files: `src/lib/i18n.ts`, new `src/components/DemoBanner.tsx`, `src/app/globals.css`, `src/app/intake/[slug]/page.tsx`, `src/app/dashboard/page.tsx`.
   - Change, `i18n.ts`: add a `demo` section to `UIStrings` (after `risk`) and to all four locales, with the strings in "Data, API & i18n changes".
   - Change, `DemoBanner.tsx`: `"use client"`; `export function DemoBanner()` reads `useLocale()` and renders `<aside className="demo-banner no-print" role="note"><strong>{t.demo.bannerTitle}</strong> <span>{t.demo.bannerBody}</span></aside>`. No state, no effect.
   - Change, `globals.css`: append one `.demo-banner` rule at the end of the file (amber-soft background and hairline border from the existing custom properties, 10–12 px padding, 12 px radius, 0.86 rem text, 16 px bottom margin) and one `.inline-alert` rule (rust text on `var(--rust-soft)`, same padding). No existing rule is edited.
   - Change, intake page: render `<DemoBanner />` as the first child of `<div className="container-narrow">` in **both** returns (`:467` success view and `:624` form view). At `:1283-1286`, when `vaccine.providerUsed === "demo"` render `<span className="badge badge-amber">{t.demo.sampleBadge}</span>` instead of the "OCR Verified" badge.
   - Change, dashboard: render `<DemoBanner />` as the first child of `<div className="container">` (`:174`). Add state `requestFailed` (boolean). In `updateStatus` and `handleSaveSalon`, set it to `false` before the request and to `true` when `!res.ok`. Directly under the banner render `{requestFailed && <p className="inline-alert" role="alert">{t.demo.requestError}</p>}`. In the vaccine block (`:566-576`), when `selectedCard.vaccine.providerUsed === "demo"`, add `<span className="badge badge-neutral">{t.demo.sampleBadge}</span>` next to the existing status badge (the existing badge stays).
   - Done when: `npm run lint` and `npm run build` pass. `curl -s $B/intake/kumo-atelier | grep -c "Demo: do not enter real personal information"` prints `1` or more (the route is rendered per request, in English). `/dashboard` is prerendered with its `Suspense` fallback because of `useSearchParams`, so its banner is checked in the browser, not with curl. In a browser, switching to 中文 / 日本語 / 한국어 changes the banner on both pages; the banner does not appear in print preview of the signed agreement; saving the settings with dematting rate `-1` shows the error line and no "saved" toast.

10. **Docs**
    - Files: `README.md`, `docs/07-handoff-roadmap-and-next-steps.md`.
    - Change: in `README.md`, a short "Demo sandbox" subsection: per-browser sandbox, 24-hour life, seed cards are read-only, photos are downsized in the browser, instance-local storage. In `docs/07`, one line under the storage/security notes pointing to this plan. No other edits.
    - Done when: both files mention the sandbox; `npm run lint` passes.

11. **Full verification pass**
    - Files: none.
    - Change: delete `data/coatshield-store-v3.json`, rebuild, start, and run the whole script in Verification from clean cookie jars.
    - Done when: every expected value matches.

Estimated effort: steps 1–3 half a day; 4–7 three quarters; 8 a third; 9–11 the rest of two days.

## Data, API & i18n changes

**Storage.** `coatshield-store-v3.json`: `{ version: 3, sandboxes: { [sid]: { issuedAt, updatedAt, salon, intakes, seedPatches } } }`. Seed cards and the default salon are constants and are never written. `coatshield-store-v2.json` is deleted on first load.

**Cookie.** `cs_demo_sid=<uuid>.<base36 ms>`; `HttpOnly; SameSite=Lax; Path=/; Max-Age=86400`; `Secure` on Vercel / https.

**Types.** `src/lib/types.ts` is unchanged. Request types are `z.infer` of the schemas.

**Env vars.** None.

**API.** All responses carry `Cache-Control: private, no-store`. Error body: `{ error: string, code: string, issues?: { path, message }[] }`.

| Route | Request | Success | Errors |
| :--- | :--- | :--- | :--- |
| `GET /api/intakes` | cookie optional | `200 { intakes }`: seed (with this session's patches, minus its deletions) + own | 500 |
| `POST /api/intakes` | `CreateIntakeRequestSchema`, ≤ 1.2 MB | `201 { intake: { id, status, createdAt } }` (**changed**: no longer the full record); sets the cookie if absent | 400 `invalid_json` / `invalid_body`, 413, 415, 500 |
| `PATCH /api/intakes/[id]` | `{ status?, internalGroomerNote? }`, ≤ 2 KB | `200 { intake }` | 400, 404 `not_found`, 413, 415, 500 |
| `DELETE /api/intakes/[id]` | none | `200 { ok: true }` | 404, 500 |
| `GET /api/salon` | cookie optional | `200 { salon, activeProvider }`: default salon + this session's overrides | 500 |
| `PUT /api/salon` | `SalonPolicyUpdateSchema`, ≤ 4 KB | `200 { salon, activeProvider }` | 400, 413, 415, 500 |
| `POST /api/analyze-coat` | `AnalyzeCoatRequestSchema`, ≤ 750 KB | `200 { assessment }` | 400, 413, 415, 500 |
| `POST /api/detect-breed` | `DetectBreedRequestSchema`, ≤ 320 KB | `200` as today | 400, 413, 415 (**changed**: bad input is no longer answered with 200) |
| `POST /api/verify-vaccine` | `VerifyVaccineRequestSchema`, ≤ 950 KB | `200 { vaccine }` | 400, 413, 415, 500 |

**i18n.** New `UIStrings.demo` section. zh / ja / ko need a native-speaker read before launch.

| Key | en | zh | ja | ko |
| :--- | :--- | :--- | :--- | :--- |
| `bannerTitle` | Demo: do not enter real personal information. | 演示环境：请勿填写真实个人信息。 | デモ環境です。実際の個人情報は入力しないでください。 | 데모 환경입니다. 실제 개인정보를 입력하지 마세요. |
| `bannerBody` | Use made-up names, phone numbers and emails. What you submit is visible only in this browser, can reset at any time, and is not kept beyond 24 hours. | 请使用虚构的姓名、电话和邮箱。您提交的内容仅在当前浏览器中可见，可能随时重置，保留时间不超过 24 小时。 | 氏名・電話番号・メールアドレスは架空のものをご利用ください。送信した内容はこのブラウザでのみ表示され、予告なくリセットされることがあり、24時間を超えて保存されません。 | 이름, 전화번호, 이메일은 가상의 정보를 사용해 주세요. 제출한 내용은 이 브라우저에서만 보이며, 예고 없이 초기화될 수 있고 24시간을 넘겨 보관되지 않습니다. |
| `sampleBadge` | Sample result (demo), not a real check | 示例结果（演示），并非真实核验 | サンプル結果（デモ）。実際の確認ではありません | 샘플 결과(데모), 실제 확인이 아닙니다 |
| `requestError` | That didn't go through. Please check your details and try again. | 提交未成功，请检查填写内容后重试。 | 送信できませんでした。入力内容をご確認のうえ、もう一度お試しください。 | 처리하지 못했습니다. 입력 내용을 확인한 뒤 다시 시도해 주세요. |
| `photoError` | We couldn't read this photo. Please try a JPEG or PNG image. | 无法读取这张照片，请换一张 JPEG 或 PNG 图片。 | この写真を読み込めませんでした。JPEG または PNG 画像でお試しください。 | 사진을 읽을 수 없습니다. JPEG 또는 PNG 이미지로 다시 시도해 주세요. |

## Security & privacy

- **Isolation.** Every read and write is scoped by the session id from an `HttpOnly` cookie. The id is never returned in a body or accepted from a query, header or body. A request for another sandbox's intake id gets the same 404 as a non-existent id. This is isolation between anonymous visitors, **not authentication**: `/dashboard` and the API stay public until Phase 4.
- **Seed integrity.** Seed cards and the default salon policy are constants; visitors' changes to them are per-sandbox overlays. The waiver a visitor signs is generated from the default policy plus only their own overrides.
- **CSRF.** `SameSite=Lax` keeps the cookie off cross-site `POST`/`PUT`/`PATCH`/`DELETE`; body routes also require `Content-Type: application/json`, which a cross-site form cannot send. No CORS headers are added.
- **Input.** Every body is size-capped while streaming and schema-validated; records are built field by field, so unknown keys cannot reach storage. Image fields accept only `data:image/…;base64` of allow-listed types or the three sample paths. Text is length-limited and stripped of control characters; rendering stays React-escaped.
- **Server-owned fields.** `id`, timestamps, `salonSlug`, `status`, `assessment`, `vaccine.status`, `vaccine.providerUsed` (table in Approach 2). Known gap: vaccine clinic name and dates are still client claims.
- **PII.** Names, phones, emails, medical notes, signatures and photos typed into the demo are stored in one instance's `/tmp` for at most 24 hours, readable only with the same cookie. The create response no longer echoes the record. Server logs carry error messages only, never bodies. In demo mode the vaccine document and the analysis copy of the coat photo are not transmitted. The legacy v2 file is deleted; the v3 file is git-ignored.
- **Caching.** `Cache-Control: private, no-store` on every API response and `dynamic = "force-dynamic"` on the two `GET` routes, so no CDN or build can serve one visitor's list to another.
- **Not covered.** Rate limiting, provider timeouts, cost control (Phase 7); consent text and un-ticked boxes, privacy policy, deletion on request (Phase 5); `noindex` (SEO Phase 1a step 5).

## Verification

- `npm run lint` and `npm run build` pass.
- Script (Git Bash, from an empty temp directory, server from `npm run start` with `AI_PROVIDER` unset):

```bash
B=http://localhost:3000; J='Content-Type: application/json'
ids() { node -pe "JSON.parse(require('fs').readFileSync(0,'utf8')).intakes.map(i=>i.id+':'+i.status).join(' ')"; }
cat > intake.json <<'EOF'
{"clientLocale":"en","ownerName":"Test Visitor A","ownerPhone":"604-555-0100","ownerEmail":"","preferredDate":"",
 "petName":"Pixel","petBreed":"Goldendoodle","petWeightLbs":38,"petAgeYears":3,"weeksSinceLastGroom":10,"brushFrequency":"rarely",
 "coatPhotoUrl":"/images/boba.jpg","salonSlug":"evil","assessment":{"mattingRisk":"low","estimatedPriceMinCAD":1,"estimatedPriceMaxCAD":1},
 "temperament":{"isSenior":false,"isAnxious":false,"dryerSensitive":false,"pawSensitive":false,"reactiveToDogs":false,"medicalNotes":""},
 "styleSpec":{"preset":"asian_teddy","bodyLength":"","facePreference":"","earPreference":"","keepWhiskers":true,"customNotes":""},
 "vaccine":{"status":"verified","clinicName":"Fake Clinic","rabiesExpiry":"2020-01-01","dhppExpiry":"2030-01-01","bordetellaExpiry":"2030-01-01","confidence":0.5,"providerUsed":"openai"},
 "waiver":{"signedByName":"Test Visitor A","signatureDataUrl":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==","acceptedMattingClause":true,"acceptedSeniorClause":false,"acceptedCancellationClause":true}}
EOF

# 1. Anonymous read: seed only, no cookie, not cacheable
curl -s -D - -o /dev/null $B/api/intakes | grep -i -E "set-cookie|cache-control"   # only: cache-control: private, no-store
curl -s $B/api/intakes | ids                                                       # cs-101:pending cs-102:approved cs-103:quiet_slot

# 2. Visitor A submits; cookie attributes
curl -s -D h.txt -c a.txt -b a.txt -X POST -H "$J" --data-binary @intake.json $B/api/intakes   # 201 {"intake":{"id":"cs-…","status":"call_needed","createdAt":"…"}}
grep -i set-cookie h.txt        # cs_demo_sid=…; Path=/; Max-Age=86400; HttpOnly; SameSite=lax   (no Secure over http)
curl -s -D - -o /dev/null -c s.txt -H "x-forwarded-proto: https" -X PUT -H "$J" -d '{"cancellationHours":24}' $B/api/salon | grep -i set-cookie   # contains Secure

# 3. Isolation
curl -s -c a.txt -b a.txt $B/api/intakes | ids    # 4 cards, the new one first
curl -s -c b.txt -b b.txt $B/api/intakes | ids    # 3 seed cards
curl -s $B/api/intakes | ids                      # 3 seed cards
AID=$(curl -s -b a.txt $B/api/intakes | node -pe "JSON.parse(require('fs').readFileSync(0,'utf8')).intakes[0].id")
curl -s -b a.txt -X PATCH -H "$J" -d '{"status":"approved"}' $B/api/intakes/cs-101 >/dev/null
curl -s -c b.txt -b b.txt -X DELETE $B/api/intakes/cs-102 >/dev/null
curl -s -b a.txt $B/api/intakes | ids             # cs-101:approved, cs-102 present
curl -s -b b.txt $B/api/intakes | ids             # cs-101:pending, no cs-102
curl -s $B/api/intakes | ids                      # untouched seed
curl -s -o /dev/null -w "%{http_code}\n" -b b.txt -X PATCH -H "$J" -d '{"status":"approved"}' $B/api/intakes/$AID   # 404
curl -s -o /dev/null -w "%{http_code}\n" -b b.txt -X DELETE $B/api/intakes/$AID                                      # 404
curl -s -o /dev/null -w "%{http_code}\n" -X DELETE $B/api/intakes/$AID                                               # 404, and no Set-Cookie

# 4. Server-owned fields (A's stored record)
curl -s -b a.txt $B/api/intakes | node -pe "const i=JSON.parse(require('fs').readFileSync(0,'utf8')).intakes.find(x=>x.id==='$AID');[i.assessment.mattingRisk,i.assessment.estimatedPriceMinCAD,i.vaccine.status,i.vaccine.providerUsed,i.salonSlug].join(' ')"
# high 185 expiring_soon demo kumo-atelier

# 5. Salon sandbox
curl -s -b a.txt -X PUT -H "$J" -d '{"dematRatePer15Min":99,"slug":"evil"}' $B/api/salon   # dematRatePer15Min 99, slug kumo-atelier
curl -s -b b.txt $B/api/salon; curl -s $B/api/salon                                         # both 20
A='{"breed":"Goldendoodle","weightLbs":38,"ageYears":3,"weeksSinceLastGroom":10,"brushFrequency":"rarely"}'
curl -s -b a.txt -X POST -H "$J" -d "$A" $B/api/analyze-coat   # estimatedPriceMaxCAD 507
curl -s -b b.txt -X POST -H "$J" -d "$A" $B/api/analyze-coat   # estimatedPriceMaxCAD 270

# 6. Validation and caps (expect the code in the comment)
c() { curl -s -o /dev/null -w "%{http_code}\n" "$@"; }
c -b a.txt -X PATCH -H "$J" -d '{"status":"hacked"}' $B/api/intakes/cs-101          # 400
c -b a.txt -X PATCH -H "$J" -d '{"ownerName":"x"}'   $B/api/intakes/cs-101          # 400
c -b a.txt -X PATCH -H 'Content-Type: text/plain' -d '{"status":"approved"}' $B/api/intakes/cs-101   # 415
c -b a.txt -X PUT -H "$J" -d '{"dematRatePer15Min":-5}' $B/api/salon                # 400
c -b a.txt -X PUT -H "$J" -d '{bad' $B/api/salon                                    # 400
node -e "process.stdout.write(JSON.stringify({imageDataUrl:'data:image/jpeg;base64,'+'A'.repeat(2e6)}))" > big.json
for r in intakes analyze-coat detect-breed verify-vaccine; do c -X POST -H "$J" --data-binary @big.json $B/api/$r; done            # 413 ×4
for r in intakes analyze-coat; do c -X POST -H "$J" -H 'Transfer-Encoding: chunked' --data-binary @big.json $B/api/$r; done        # 413 ×2

# 7. Expired or forged session = no session
OLD=$(node -pe "require('crypto').randomUUID()+'.'+(Date.now()-25*3600*1000).toString(36)")
curl -s -b "cs_demo_sid=$OLD" $B/api/intakes | ids                                                   # 3 seed cards
curl -s -D - -o /dev/null -b "cs_demo_sid=$OLD" -X POST -H "$J" --data-binary @intake.json $B/api/intakes | grep -ci set-cookie   # 1 (a new id is issued)
c -b "cs_demo_sid=__proto__" $B/api/intakes                                                          # 200

# 8. Per-sandbox cap: six submits leave five own cards
for n in 1 2 3 4 5 6; do curl -s -o /dev/null -c d.txt -b d.txt -X POST -H "$J" --data-binary @intake.json $B/api/intakes; done
curl -s -b d.txt $B/api/intakes | node -pe "JSON.parse(require('fs').readFileSync(0,'utf8')).intakes.length"   # 8

# 9. Nothing shared on disk, nothing tracked
grep -c "Claire Henderson" data/coatshield-store-v3.json   # 0
git status --porcelain data/                                # empty
```

- Manual checks (browser, `npm run start`):
  - `/intake/kumo-atelier` and `/dashboard`: banner visible in en / zh / ja / ko; absent from print preview.
  - Two browser profiles: a card submitted in one never appears in the other; each sees its own status changes and salon settings; both see Boba, Mochi, Yuzu.
  - A phone photo of 5 MB or more: preview appears, breed is detected, submit succeeds, request body under 1.2 MB.
  - Intake step 3 in demo mode shows "Sample result (demo), not a real check".
  - `/`, `/waiver-generator` unchanged.
- After deploy (owner, in a browser, not part of the implementer's checks): open `https://coatshield.vercel.app/api/intakes` in a private window and confirm only the three seed cards are returned after someone else has submitted.

## Out of scope

- Auth, accounts, tenancy, slug handling (Phase 4). Database and durable or cross-instance storage; signed-URL uploads (Phase 3).
- `noindex`, robots, sitemap, metadata, `next.config.ts` headers (SEO Phase 1a step 5). Moving or renaming any file.
- The layer split, `/api/v1`, lint-enforced import rules, `server-only`, tests and CI (Phase 2). This plan only places new files where Phase 2 expects them.
- Rate limiting, provider timeouts, quotas; keeping AI results server-side so vaccine dates and the shown assessment can be bound to the submit (Phase 7).
- Removing the sample-dog prefill; un-ticking consent boxes; storing the signed waiver text; privacy policy; a "delete my data" control (Phases 5 and 6).
- Translating the remaining hard-coded English strings in the intake and dashboard pages, beyond the five new keys.
- Email-format and phone-format rules beyond length and character checks (nothing is sent to those addresses yet).

## Open questions

Each with the default this plan uses.

1. **Sandbox lifetime.** 24 hours, fixed from first write. Alternative: 2 hours (less data at rest, but a salon owner returning after lunch finds an empty desk). **Default: 24 hours.**
2. **Recomputing the assessment at submit.** In demo mode the result is identical to what the visitor saw. With a live provider it means a second model call per submit, and the stored result can differ from the one shown. **Default: accept; Phase 7 replaces it by keeping the first result server-side.**
3. **Vaccine in demo mode.** The document is not uploaded and the result is labelled a sample. This slightly changes the "wow" of the vaccine step. **Default: do it.**
4. **Cross-instance gaps.** A visitor may occasionally not see a card they just submitted. Alternative: add a small shared key-value store now. **Default: accept until Phase 3; verify after deploy how often it happens (Vercel's instance reuse and its 4.5 MB body limit both need verification on the live project).**
5. **Sample-dog prefill (finding 13).** **Default: keep until Phase 6.**
6. **`noindex` on `/dashboard` and `/intake/*`.** The roadmap's Phase 0 row lists it; SEO Phase 1a step 5 owns it. Between the two releases these pages stay indexable as they are today. **Default: leave it to Phase 1a.**
7. **One 2 MB cap (roadmap) or per-route caps.** **Default: per-route caps of at most 1.2 MB, with browser downscaling.**
8. **Deleting the legacy `coatshield-store-v2.json` automatically,** including a developer's local copy (git-ignored, demo data). **Default: delete.**
9. **Test runner now?** The schemas, `normalizeVaccine`, `parseDemoSid` and the store overlay logic are pure and would be cheap to unit-test, and the curl script above is in effect an integration test kept in a document. Adding Vitest here would cost about half a day of the two and overlaps Phase 2, which sets up Vitest, Playwright and CI together. **Default: no runner in Phase 0; Phase 2's first task is to turn this plan's Verification script and the three pure functions into tests.**

## Deviations

Recorded by the implementer (Opus), 2026-12-01.

1. **Steps 4–7 were implemented together** as the final handler code (session, validation and caps in one pass per file) instead of three successive edits of the same files. The step 4–7 curl checks were run against the result; all matched.
2. **`handleSaveSalon` sends only the seven policy fields** instead of the whole `SalonConfig`. The server would drop the extras anyway; this keeps the request honest about what it can change.
3. **`runVaccineVerification` also checks `res.ok`** and shows `t.demo.requestError` (the plan only required it for coat analysis and submit), so a rejected vaccine request is not silent.
4. **`useParams` / `slug` removed from the intake page**: after dropping `salonSlug` from the submit body they were unused (lint warning). The salon comes from the server until Phase 4 tenancy.
5. **The intake error block is a shared `errorAlert` element** rendered in step 1 and step 4 (instead of a copy of the JSX), and now carries `role="alert"`.
6. **`detect-breed`**: input errors return 400/413/415 as planned; a provider failure after valid input still returns `{ providerUsed: "demo", petFound: false }` with 200, now logged without the body.

Verification done: `npm run lint` (0 errors, the 10 pre-existing `<img>` warnings), `npm run build`, the curl script (isolation with two cookie jars, 404 for other visitors' ids, server-recomputed assessment and vaccine status, 400/415/413 including chunked bodies, legacy v2 file deleted, no seed data in the v3 file), and a browser pass: a 2.4 MB 4000×3000 JPEG was downsized to 1280×960 (≈186 KB) with breed detection still on the original; submit returned 201 with a 211 KB body; the card appeared on the desk; demo badge on seed vaccine records; invalid policy save shows the error line and no toast; banner switches to Chinese.
Not verified: a non-image file renamed `.jpg` (photo error path) and the vaccine upload in the UI (the demo branch sends `{}`; checked with curl only).

## Review log

### Round 1 (codex: REQUEST_CHANGES, agy: REQUEST_CHANGES)

The round's tamper warning was caused by the implementer editing `.claude/skills/dev-loop/SKILL.md` during the review; all other tracked changes were byte-identical to the review snapshot and no untracked file changed.

| # | Source | Sev | Finding | Decision | Reason / evidence |
| - | ------ | --- | ------- | -------- | ----------------- |
| 1 | codex | P1 | Live OCR failure returns the demo sample; submit re-stamps it with the live provider, so the desk shows "Verified" | Fix | Confirmed in `verifyVaccineReceipt` + `normalizeVaccine`. Live mode now returns `missing` on OCR failure; submit keeps a client-declared `demo` provenance (can only downgrade). |
| 2 | codex, agy | P1/P2 | Demo mode still posts a 640 px photo copy to `/api/detect-breed` | Fix | Confirmed (`vision-breed-detector.ts:142`). `detectBreedFromPhoto(…, { useServerVision })`; false while provider is demo or unknown. Browser check: no request during upload. |
| 3 | codex | P1 | Banner promises "not kept beyond 24 hours" but deletion happens only on a later load | Fix | Confirmed; matches the plan's own "not guaranteed" table. Copy now promises access expiry ("can no longer be opened after 24 hours") in 4 locales; README explains physical removal. |
| 4 | codex | P1 | Two first writes from two tabs at once create two sandboxes; one write becomes unreachable | Defer | Real but needs two cookie-less writes racing; outcome is the visitor losing their own demo data, never disclosure; banner says data can reset. Removed by real sessions in Phase 4. |
| 5 | codex, agy | P1 | Step 1 Continue advances after a rejected coat check; error hidden | Fix | Confirmed. `runCoatAnalysis` returns a boolean; Continue stays on step 1. Browser check: weight 0 → stays on step 1 with the error. |
| 6 | codex, agy | P2 | Vaccine errors not rendered on step 3; stale result stays; errors leak to step 4 | Fix | Confirmed. `errorAlert` on step 3; a new check clears the previous result; `goToStep` clears errors on every step change; submit disabled while a check runs. |
| 7 | codex | P2 | An older photo's async work can overwrite a newer selection | Fix | Confirmed. `photoSelection` ref; stale completions are dropped; choosing a sample cancels pending work. |
| 8 | codex | P2 | After a failed disk write, the next load reads the older file and rolls back an acknowledged save | Fix | Confirmed by reading `load()`. `__coatshieldWriteFailed` makes the in-memory copy authoritative until a write succeeds. |
| 9 | codex, agy | P2/P3 | Session can expire during the AI awaits in POST /api/intakes; 201 for an unreachable card; failed request still sets a cookie | Fix | Confirmed; the plan's step 4 ordering was right. Session is now ensured immediately before `addIntake`. curl: failed POST sets no cookie. |
| 10 | codex | P2 (plausible) | Five large intakes can exceed Vercel's 4.5 MB response limit on GET /api/intakes | Fix | Arithmetic holds (5 × 1.2 MB). `MAX_INTAKES_PER_SANDBOX` 5 → 3. Splitting media from the list is Phase 3b (signed URLs). |
| 11 | codex | P3 | Store cap counts UTF-16 units, not UTF-8 bytes | Fix | `Buffer.byteLength`, and the serialization is reused for the write. |
| 12 | agy | P3 | Dashboard vaccine header row does not wrap with the new badge | Fix | `flexWrap: wrap`, `gap: 8`. |

### Round 2 (codex: REQUEST_CHANGES, agy: REQUEST_CHANGES on retry)

agy's first attempt failed with a provider `404 NOT_FOUND`; the same-round retry succeeded. The retry's tamper warning came from the implementer applying codex's round-2 fixes while it ran (agy's report notes the same files changing); all 13 tracked files not edited in round 2 were byte-identical to the round-2 snapshot, and only the two untracked files the implementer edited (`src/server/http.ts`, `src/shared/schemas/ai.ts`) changed after the review started.

| # | Source | Sev | Finding | Decision | Reason / evidence |
| - | ------ | --- | ------- | -------- | ----------------- |
| 1 | codex, agy | P1/P2 | An older vaccine upload can overwrite the latest; submit enabled while downscaling | Fix | `vaccineSelection` ref; only the latest check updates record, error and busy state; busy starts before downscaling. |
| 2 | codex, agy | P1 | "Use sample receipt" in live mode asks the model to read no document and can yield a live "OCR Verified" | Fix | `verifyVaccineReceipt` returns the `demo`-labelled sample without calling the provider when there is no image (or in demo mode); live OCR failure returns `missing`. |
| 3 | codex, agy | P1 | A slower coat check can restore the previous dog's estimate; field edits left a stale assessment | Fix | `coatCheck` ref + `invalidateAssessment()` on every photo/sample/field change (9 call sites); stale results are discarded. |
| 4 | codex, agy | P1/P2 | A rejected policy save still shows in the signed agreement and QR label | Fix | Settings edit `salonDraft`; `salon` is updated only from a successful save. Browser check: after a rejected `-1`, the draft keeps -1 and the agreement still says $20. |
| 5 | codex, agy | P1/P3 | Workflow edit to `.claude/skills/dev-loop/SKILL.md` is out of scope / changes commit authorisation | Reject (split) | The change records an explicit owner instruction (2026-12-01: stop asking for approvals); local commits only, push/PR/deploy still need consent. Agreed it is out of this plan's scope: committed separately from Phase 0. |
| 6 | codex | P2 | Malformed model translation can crash the desk render | Fix | `translateCustomNotes` validates with `LocalizedTextSchema`, else the existing fallback. |
| 7 | codex, agy | P2 | Failed replacement photo leaves "Scanning…" stuck | Fix | The current selection owns `detectingBreed` from the start and clears it on every exit path. |
| 8 | codex | P2 | Assessment schema accepts a reversed price range | Fix | `.refine(max >= min)`; an inconsistent quote falls back to the heuristic. |
| 9 | codex | P3 | `application/json-seq` accepted as JSON | Fix | Exact media type before parameters; curl: json-seq → 415, `application/json; charset=utf-8` → 200. |
| 10 | agy | P1 (part) | Live OCR that cannot read an uploaded document returns 200 `missing` with no message | Fix | Step 3 shows `t.demo.photoError` when an uploaded document comes back `missing`. |

No third round (dev-loop rule). Verification after round 2: `tsc`, `npm run lint` (0 errors), `npm run build`; curl regression (isolation, 415/413, failed POST sets no cookie, sample vaccine is `demo`); browser regression (no request during photo upload in demo mode, invalid weight stays on step 1, rejected policy save does not leak into the agreement).
Not verified: live AI providers (no keys), two-tab first-write race (deferred), Vercel `/tmp` cross-instance behaviour.
