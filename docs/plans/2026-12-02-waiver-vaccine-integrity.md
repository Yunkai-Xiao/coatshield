# Waiver and vaccine integrity (A2 + F1)

- Status: implemented
- Date: 2026-12-02
- Task: Finish the two integrity follow-ups deferred by `docs/plans/2026-12-02-ui-design-system.md` (Review log R5, R6, R7, S4). A2: store the exact agreement text the owner accepted, with a version and a SHA-256 hash, show that stored text on the desk and the receipt, and use one signer name for typed signatures. F1: add an `expired` vaccine status, show it on the intake and the desk, and bind the stored vaccine record to a server-issued verification that the submission references.

## Goal

- **Pet parent:** the receipt shows the agreement they read and ticked, word for word, with its version and a short reference. A typed signature is their full name from the one name field; there is no second name to mistype. If the salon changed its policy while they were reading, they are asked to read and sign again instead of silently signing something else. If a vaccine date has passed, the page says "Expired" in words.
- **Groomer / salon owner:** "View signed agreement" and Print show what this owner accepted at the time, in the language they signed in, even after the salon's policies change. The card says who signed, when, in which language, under which agreement version. Vaccine dates on a card come from the server's own check, never from numbers a browser sent; a date that has passed reads "Expired" today, whatever it was on the day of the check-in.
- **Older cards** (stored before this change) still open. The desk says plainly that their agreement text is a reconstruction and that their vaccine dates were not server-bound.
- **Developer / reviewer:** one shared function builds the agreement on both sides, one shared function decides the vaccine status, and tests fail when a tampered text, date, confidence, signer name or verification id is accepted.

## Context

Read first: `docs/design/lessons.md` L10 and L11, `docs/design/design-system.md`, `scripts/review/ui-checklist.md` rules 23–24.

What exists today:

- **Agreement text is rebuilt on every screen.** The intake builds it with `generateSalonWaiverDocument` (`src/lib/waiver-template.ts:40`) at `src/app/(salon)/intake/[slug]/page.tsx:240-254` from the page locale, the salon from `GET /api/v1/salon`, the localized breed label, `seniorClauseApplies` and the breed catalog's coat group. The receipt reuses the live value (`:623-627`). The desk rebuilds it at `src/app/(default)/demo/page.tsx:817-840` in the *card display language* (`cardLang`) from the salon's *current* policies, with a signature footer. Nothing is stored: `SignedWaiver` (`src/lib/types.ts:67-74`) has only the name, time, signature image and three booleans.
- **Two names.** `SignaturePad` (`src/components/SignaturePad.tsx:52, 186-203`) has its own typed-name input (`#signature-typed-name`) and renders it into a PNG (`:12-40`). The page sends `waiver.signedByName: ownerName` (`page.tsx:553`), and the server stores what it is sent (`src/server/services/intakes.ts:105`). The image can say one name and the record another.
- **Vaccine.** `POST /api/v1/verify-vaccine` (`src/app/api/v1/verify-vaccine/route.ts`) returns a `VaccineRecord` and stores nothing; it uses no session. The browser keeps the record and sends it back as `vaccine` in the intake body (`page.tsx:551`). `normalizeVaccine` (`src/shared/schemas/intake.ts:117-149`) recomputes the status from the client's dates but keeps the client's dates and confidence, and maps a past date to `expiring_soon` (`:141`). The provider is taken from the client when it says `"demo"` (`intakes.ts:62`). `VaccineRecord.status` has no `expired` (`types.ts:39`).
- **Demo / offline AI.** With no key, `getActiveProvider()` is `"demo"` and `verifyVaccineReceipt` returns `SAMPLE_VACCINE_RECORD` (`src/server/ai/provider.ts:334-350`); in demo mode the browser does not upload the document (`page.tsx:486-489`). Unit tests use `createFakeAi` (`tests/helpers/fake-ai.ts`); the browser tests run `next start` in demo mode on the JSON store (`tests/e2e/global-setup.ts`, `playwright.config.ts`).
- **Tenancy.** Every write is scoped by `VisitorSession` (`src/server/services/types.ts`): the `cs_demo_sid` cookie, 24-hour life (`src/server/demo-session.ts`). There is one salon (the demo salon); real salon accounts and real intake links are Phase 4a-2 and not built.
- **Storage.** JSON store: `src/server/repos/json/store.ts` (`Sandbox` at `:27-33`, store version 3, seeds are constants). Memory repo for tests: `src/server/repos/memory.ts`. Postgres: `supabase/migrations/20261201000100_init_app_schema.sql` (`app.intakes.waiver` and `.vaccine` are `jsonb`, `:84-85`), `src/server/repos/postgres/repos.ts` (`ensureSandbox` `:90-157`, `add` `:229-250`), `mapping.ts` (jsonb columns pass through whole). Seeds: `src/server/demo/seed-data.ts`, written to Postgres by `src/server/repos/postgres/seed.ts`.
- **DTO.** `IntakeDTO = IntakeRecord` (`src/shared/api/dto.ts:12`); `toIntakeDTO` names every field (`src/server/dto.ts:8-76`).
- **Layers** (`eslint.config.mjs`): UI may not import `src/server/**`; `src/shared/**` may not import React or UI; route handlers use only `@/server/container`, `http`, `demo-session`, `dto`; only `src/server/repos/postgres/**` imports the driver. The intake page must not pull zod into the browser (`src/shared/intake-rules.ts:1-2`).

Constraints:

- **Do not change the waiver's clauses.** `generateSalonWaiverDocument`'s wording and `intake.noShowFeeValue` are not edited. This plan only wraps, stores and shows them.
- Existing ids used by tests and `scripts/ui/snapshots.mjs` stay (`sample-vaccine-btn`, `step3-continue-btn`, `owner-name`, `waiver-signature-canvas`, `signature-signed-badge`, `clause-*-checkbox`, `submit-intake-btn`, `success-view-dashboard`, `prep-card-detail`, `waiver-full-text`, …). `#signature-typed-name` is removed on purpose.
- No new secret and no new env var.
- The local `main` ref is stale. The branch was rebased onto `origin/main` 8bfb772 (PR #7, the UI design system, same tree as `d889f66`); review with `-Base origin/main`.

Next.js 16 guides consulted:

- `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/route.md` (section "Cookies"): a Route Handler may read and set cookies through `await cookies()` from `next/headers`. `POST /api/v1/verify-vaccine` becomes a write and sets the demo cookie through the existing `ensureDemoSession()`.
- `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/cookies.md`: `cookies()` is async; `.set` is allowed only in a Route Handler or Server Function. No new Next API is used; no route, layout, config or proxy change.

## Approach

### A2: one builder, the server's copy is the record

1. **One shared builder.** New `src/shared/agreement.ts` (no zod, no React) exports `AGREEMENT_VERSION` and `buildAgreement(input)`. It is the only caller of `generateSalonWaiverDocument` for a signed agreement. It takes the salon config, the locale, the pet name, the breed's *English* label, the owner name, `isSenior` and `petAgeYears`, and derives everything else itself (trimmed names, localized breed label, senior rule via `seniorClauseApplies`, double-coat from the breed catalog, the localized no-show fee string, `latePickup: true`, no signature footer). The intake page and the server both call it, so the two cannot drift (L10).
2. **The server decides what is stored (option b, verified against a rebuild).** The browser sends the text it displayed (`waiver.agreementText`) and its `waiver.agreementVersion`. The server rebuilds the text from the *validated* submission and *its own* salon record, and accepts the submission only when the version equals `AGREEMENT_VERSION` and the client's text is identical to the rebuild, character for character. It then stores **its own rebuild**, the version, the locale and `sha256(text)` in hex.
   - Why not "(a) regenerate and store, ignore the client": the stored text would be the server's view, not provably what the owner saw. The realistic failure is a salon policy edited (in another tab, or by the salon) between page load and signing: the owner read "48 hours", the server would store "24 hours". Comparing against what the browser displayed is the only way to catch that.
   - Why not "(b) trust the client's text": a client could store any text. Requiring equality with the rebuild makes the client's copy a witness, not a source.
   - Why the text and not a client-side hash: `crypto.subtle` needs a secure context (a phone on a LAN address has none), a hash mismatch is hard to debug, and the text is about 3 KB.
3. **On mismatch nothing is stored.** The API answers `409 agreement_changed`. The page reloads the salon terms, which (existing rule plus step 9) clears the ticks and the signature, shows the new text and a message asking the owner to read, tick and sign again. If the mismatch is the version (the browser runs an older bundle), the page cannot fix itself: `GET /api/v1/salon` now returns the server's `agreementVersion`; when it differs from the bundle's constant the page shows "reload this page" and keeps Sign & send disabled.
4. **Display.** The receipt shows the copy that was sent (frozen at the click, confirmed by the 201). The desk shows `waiver.agreementText` as stored, in the language it was signed in; the card-language control no longer changes it. Signed-by name, time and signature are rendered next to the text from the stored fields, not baked into it.
5. **Integrity on read.** `toIntakeDTO` recomputes the hash and sends `waiver.agreementCheck`: `"ok"`, `"mismatch"` (text and hash disagree: the desk warns) or `"not_stored"` (older card: the desk shows a labelled reconstruction, exactly today's rebuild).
6. **One signer name.** `SignaturePad` loses its own name input. In "Type" mode it shows the owner-name field's value in the script style; the typed signature *is* that name. The request carries `waiver.signatureMethod: "drawn" | "typed"`; a typed signature sends no image. The server always sets `signedByName = ownerName` (a `signedByName` in the body is dropped by the schema). Receipt, desk and print render a typed signature from `signedByName`, so no pixel can disagree with the record.

### F1: a server-issued verification, looked up by id

1. **Status rule.** New `vaccineStatusOn(dates, today)` in `src/shared/intake-rules.ts`: any date missing or not a real `YYYY-MM-DD` → `missing`; earliest date before the start of today (UTC) → `expired`; earliest date before today + 30 days → `expiring_soon`; else `verified`. `normalizeVaccine` uses it; the intake and the desk use it for display with today's date, so a card that was "verified" in November reads "Expired" once the date passes.
2. **Issue.** `POST /api/v1/verify-vaccine` runs the AI port as today (sample record in demo mode), then, when the result is not `missing`, stores a verification in the caller's scope and returns its id and expiry next to the record. The stored verification holds only the extracted fields (clinic, three dates, confidence, provider); never the document image.
3. **Reference.** The intake body carries `vaccineVerificationId` instead of `vaccine`. The server loads the verification **in the caller's scope**, builds the stored `VaccineRecord` from the server's copy (dates, confidence, provider), computes the status with its own clock, and consumes the verification in the same transaction that saves the intake.
4. **Tampering.** A `vaccine` object in the body is no longer part of the schema, so zod drops it: tampered dates or confidence never reach the service. No id → the card says `missing`. An id that is unknown, expired, already used, or issued to another visitor or salon → `409 vaccine_verification_unavailable`, nothing stored (one answer for all four, so the API is no oracle). Rejecting is chosen over silently storing "missing" so an owner who uploaded a record is told to upload again.
5. **No new secret.** A record lookup is enough: the id is 128 random bits and is only honoured inside the sandbox that received it. A signed token was rejected: it needs a new secret (`VACCINE_TOKEN_SECRET` or reuse of an unrelated one), cannot be single-use without a store anyway, and puts the dates back in the client's hands in encoded form.
6. **Life and reuse.** A verification lives 2 hours (`VACCINE_VERIFICATION_TTL_MS`) or until its sandbox ends, whichever is first; it is single-use (one intake); a sandbox keeps its 5 newest. "Submit another pet" needs a new check (the page already clears the record).
7. **Paths.** Demo: scope = the visitor's sandbox (JSON: inside the sandbox object; Postgres: `app.vaccine_verifications` with `salon_id` and `sandbox_id`, cascade on delete). Real salon intake links (Phase 4a-2) will bind the same row to the salon and the pet parent's intake session; the table already carries `salon_id` and every query filters on it. That phase changes only the session column, not the flow.
8. **Mock / offline mode.** Demo-mode and "Use sample record" checks are issued like any other and are stored with `providerUsed: "demo"`, taken from the server's verification. The client's `providerUsed` hint (`intakes.ts:62`) is deleted.

### Backwards compatibility

All new fields on `SignedWaiver` and `VaccineRecord` are optional. JSON sandboxes without `vaccineVerifications` load (`?? []`); the store version stays 3. Postgres `waiver` / `vaccine` are `jsonb`, so old rows read back unchanged; the migration is additive. Old cards: agreement → reconstruction with a notice; signature → the stored image as today (no `signatureMethod` means drawn); vaccine → dates shown with the status computed for today and a line saying the record predates server-bound checks. Seed cards are regenerated with stored agreements and `verifiedAt`, so the demo shows the new behaviour; rows copied into live sandboxes before the deploy stay old-shaped for at most 24 hours.

## Design

Pages and viewports: `/intake/kumo-atelier` step 3, step 4 and the success screen; `/demo` detail panel ("Vaccines", "Signed waiver"). Screenshots that change: `intake-step4-*`, `demo-desk-*`; new: `intake-step3-vaccine-*`, `intake-step4-typed-*`, `demo-desk-signed-*` (step 13).

### Intake step 3 (vaccine result, `#vaccine-result`, the existing `.panel-muted`)

- Head row, desktop and 390px: clinic name, then at most two badges, both `nowrap`: the existing amber "Sample" badge when `providerUsed === "demo"`, and one status badge from `vaccineStatusOn(record, new Date())`: `.badge-rust` "Expired", `.badge-amber` "Expiring soon", or (live records only) `.badge-sage` "Verified (97%)". A sample that is neither expired nor expiring shows only "Sample", as today.
- `.meta-grid` of the three dates as today. A date before today is followed by the word in `intake.vaccineDateExpired` ("{date} (expired)") and gets class `is-expired` (rust text): never colour alone.
- When the status is `expired`: a `.notice.notice-warn` under the grid with `intake.vaccineExpiredNote`. The primary action stays `Continue` (an expired record does not block the check-in).
- Primary action of the view: `Continue` / `Skip for now` (unchanged).

### Intake step 4 (signature)

- The owner-name field stays where it is, above the pad. `SignaturePad` keeps its toolbar: label + "Signed" badge on the left; `.segmented` Draw / Type and `Clear` on the right (wraps at 390px as today).
- Type mode: no input. One `.sig-typed` box (`id="signature-typed-preview"`, no longer `aria-hidden`) showing the trimmed owner name, or `intake.sigTypedEmpty` in the muted `is-empty` style when the name is empty. Under it `.field-help` with `intake.sigTypedHelp`. The "Signed" badge shows only when the name is not empty.
- New notices, directly above the action row (where `errorAlert` sits): `.notice-info` `id="agreement-updated-note"` (`intake.agreementUpdated`) after a language or clause change cleared the consent; the existing error notice carries `errAgreementChanged` / `errVaccineExpired`. When the bundle is out of date: `.notice-error` `id="agreement-outdated"` with `intake.agreementOutdated` and a `.btn-secondary.btn-sm` `Reload` (`id="agreement-reload-btn"`).
- Primary action: `Sign & send` (unchanged, the only `.btn-primary`).

### Intake success screen (receipt `.panel-muted`)

- Lines: pet and breed; "Signed by {name} on {date}" (existing); new `.text-sm.text-secondary` line `intake.receiptVersion` ("Agreement version {version}, reference {ref}", `ref` = first 12 hex characters of the hash, class `num`).
- Signature: the drawn image, or for a typed signature a `.sig-typed` box with the name and the caption `intake.sigTypedCaption`.
- "View signed agreement" shows the frozen copy that was sent. Print unchanged.

### Desk detail panel

- **Vaccines block.** Flag line by today's status: `flag-sage` "Verified", `flag-amber` "Expiring soon", `flag-rust` "Expired" (class exists, `components.css:728`), `flag-amber` "Missing". Dates as today, a past date followed by "(expired)" + `is-expired`. Under the grid, one `.text-sm.text-muted` line: `dashboard.vaxCheckedOn` ("Checked by the server on {date}") when `vaccine.verifiedAt` exists, else `dashboard.vaxLegacy`. When expired: `.text-ui.text-secondary` `dashboard.vaxExpiredNote`. The sample line stays. Still no vaccine badge on queue cards (two badges per card). The summary's "vaccines verified" figure counts cards whose status *today* is `verified`.
- **Signed waiver block** (`.print-region`). Left: the clause check list (unchanged), then `.meta-grid`: Signed by, Signed on, and new: Signed in (`LOCALE_FULL_NAMES[agreementLocale]`), Agreement version (`num`), Reference (first 12 hex, `num`, `title` = full hash). The three new rows are omitted for old cards. Right (below at ≤640px): the signature image, or for `signatureMethod === "typed"` a `.sig-typed` box with `signedByName` and the caption `dashboard.typedSignature`.
- Buttons get ids: `view-signed-btn` (`.btn-secondary.btn-sm`), `print-signed-btn` (`.btn-quiet.btn-sm`).
- Opened document `#signed-waiver-doc`: `<pre class="signed-doc" lang={HTML_LANG[agreementLocale]}>` with the stored text. Above it, at most one notice:
  - old card (`agreementCheck === "not_stored"`): `.notice-warn` `id="signed-doc-legacy-note"`, `dashboard.signedDocLegacy`; the `<pre>` then holds today's rebuild (current policies, card language, with footer), unchanged code path.
  - `agreementCheck === "mismatch"`: `.notice-error` `id="signed-doc-mismatch-note"`, `dashboard.signedDocMismatch`; the stored text is still shown.
  - `ok` and the card language differs from the signed language: `.text-sm.text-secondary` `dashboard.signedDocLanguage` ("Shown as signed, in {language}.").
- Hierarchy: the panel's one primary action stays `Approve standard slot`.

### Components and tokens

No new token, colour or font size. Reused: `.badge-*`, `.notice-*`, `.meta-grid`, `.flag-list`, `.segmented`, `.field-help`, `.num`, `.print-region`. Changes recorded in `docs/design/design-system.md` (step 12): `.sig-typed` moves from `intake.css` to `components.css` (the desk now uses it; one home, L12); new modifier `.is-expired` on a `.meta-grid dd` (`color: var(--rust)`), in `components.css`; one new do-rule: "A signed agreement is shown from the stored text; a typed signature is rendered from the stored signer name."

### Copy (final English; zh / ja / ko in step 8)

| Key | en |
| :--- | :--- |
| `dashboard.vaxExpired` | Expired (zh 已过期, ja 期限切れ, ko 만료됨) |
| `dashboard.vaxExpiredNote` | A vaccine date has passed. Ask for an updated record before the groom. |
| `dashboard.vaxCheckedOn` | Checked by the server on {date} |
| `dashboard.vaxLegacy` | Recorded before server-bound checks. Confirm the dates on the paper record. |
| `dashboard.dateExpired` / `intake.vaccineDateExpired` | {date} (expired) |
| `intake.vaccineExpiredNote` | At least one vaccine date has passed. You can still send this check-in; the salon may ask for an updated record. |
| `intake.errVaccineExpired` | Your vaccine check is no longer valid. Please add the record again, or skip this step. |
| `intake.errAgreementChanged` | The salon updated its agreement while you were reading. Please read it again, tick the boxes and sign. |
| `intake.agreementUpdated` | The agreement text changed. Please read it, tick the boxes and sign again. |
| `intake.agreementOutdated` | This page is out of date. Reload it to see the salon's current agreement. |
| `intake.reload` | Reload |
| `intake.sigTypedEmpty` | Enter your full name above to sign |
| `intake.sigTypedHelp` | Your typed signature is the full name entered above. |
| `intake.sigTypedCaption` / `dashboard.typedSignature` | Typed signature |
| `intake.receiptVersion` | Agreement version {version}, reference {ref} |
| `dashboard.signedIn` | Signed in |
| `dashboard.agreementVersion` | Agreement version |
| `dashboard.agreementRef` | Reference |
| `dashboard.signedDocLegacy` | This card was signed before GroomShield stored agreement texts. The text below is rebuilt from the salon's current policies and may differ from what the owner saw. |
| `dashboard.signedDocMismatch` | The stored agreement does not match its reference. Do not rely on this copy. |
| `dashboard.signedDocLanguage` | Shown as signed, in {language}. |

Removed: `intake.sigTypeLabel`, `intake.sigPreview`. CJK length: the only new badge is "Expired" (3–4 characters); meta labels are at most 8 full-width characters; everything else is running text.

### States (L11)

**Signer name and signature (intake step 4)**

| Event | Cleared | Kept | Frozen |
| :--- | :--- | :--- | :--- |
| Type in the owner-name field, Type mode | nothing | mode; the preview and the signature follow the field at once | |
| Owner name emptied, Type mode | "Signed" badge; signature counts as absent (`errContact` on send) | mode | |
| Switch Draw → Type | the drawn strokes | owner name | |
| Switch Type → Draw | typed signature (empty canvas, not signed) | owner name | |
| `Clear` | drawn strokes; in Type mode the pad returns to Draw, not signed | owner name | |
| Leave step 4 (Back or stepper) | signature and method (pad remounts in Draw), as today | owner name, phone, email, ticks | |
| Clause text changes while a tick or signature exists (language switched, salon terms reloaded with different values, senior clause appears or disappears, double-coat clause appears or disappears) | all three ticks, signature, method | owner details; `agreement-updated-note` is shown until the next tick | |
| Pet name, breed label or owner name changes (header line only) | nothing | ticks | |
| `Sign & send` pending | | | name, phone, email, ticks, pad, stepper and Back (`<fieldset disabled>` around the step-4 controls); the receipt copy (name, method, drawn image, agreement text) is captured at the click |
| 409 `agreement_changed` | ticks, signature (through the salon reload) | owner details; stays on step 4 with `errAgreementChanged` | |
| Bundle version ≠ server version | | | Sign & send disabled; `agreement-outdated` + Reload |
| Success → "Submit another pet" | everything (form remounts, as today) | | |

**Vaccine verification (intake)**

| Event | Cleared | Kept | Frozen |
| :--- | :--- | :--- | :--- |
| Upload or "Use sample record" | the previous record and its verification id (the old one is simply never used) | | |
| Check pending | | | Sample button and Sign & send disabled (as today); a newer check wins, a late result is ignored (`vaccineSelection`) |
| Back / stepper between steps | nothing | record + id | |
| Choose another sample pet or a new coat photo | record + id; a pending check is cancelled (`clearPetRecords`) | | |
| Edit pet name, breed, weight by hand | nothing | record + id (same pet) | |
| `Sign & send` pending | | | record + id |
| 409 `vaccine_verification_unavailable` | record + id; signature (leaving step 4) | ticks, owner details; the page goes to step 3 with `errVaccineExpired` | |
| Check came back unreadable (`missing`) | record + id | existing "could not read" message | |
| Success → "Submit another pet" | everything | | |

**Desk**

| Event | Result |
| :--- | :--- |
| Select another card | the detail shows that card's stored text; the open / closed state of "View signed agreement" is kept (as today) |
| Change the card language | translated blocks change; the stored agreement does not (the language line appears); an old card's reconstruction follows the card language as today |
| Save salon policies | stored agreements do not change; only old cards' reconstructions do |
| Print | only the selected card's signed-waiver section (existing `print-isolate`) |
| Approve / quiet slot / call pending | unchanged |

## Steps

Before step 1: with `npm run dev` running, `npm run ui:snapshots -- http://localhost:3000 .reviews/ui-snapshots/before`. Run `npm run lint` and `npm run typecheck` after every step.

1. **Vaccine status rule and types**
   - Files: `src/shared/intake-rules.ts`, `src/lib/types.ts`, `src/shared/schemas/intake.ts`, `tests/unit/shared/normalize-vaccine.test.ts`.
   - Change:
     - `intake-rules.ts` (no zod): `export type VaccineStatus = "verified" | "expiring_soon" | "expired" | "missing"`; `export const VACCINE_EXPIRING_WINDOW_DAYS = 30`; `export function isIsoDate(v: string): boolean` (regex `^\d{4}-\d{2}-\d{2}$` and a UTC round-trip, the same test as `IsoDateSchema`); `export function isPastDate(date: string, today: Date): boolean` (a real date before the UTC start of `today`); `export function vaccineStatusOn(dates: { rabiesExpiry: string; dhppExpiry: string; bordetellaExpiry: string }, today: Date): VaccineStatus` with the rule in Approach F1.1 (a date equal to today is not expired).
     - `types.ts`: `VaccineRecord.status: VaccineStatus` (import the type from `@/shared/intake-rules`, or declare it in `types.ts` and re-export from `intake-rules.ts`; one declaration only); add optional `verifiedAt?: string` (ISO time the server issued the verification) and `verificationId?: string`. `SignedWaiver` gets optional `signatureMethod?: "drawn" | "typed"`, `agreementText?: string`, `agreementVersion?: string`, `agreementLocale?: Locale`, `agreementSha256?: string`.
     - `schemas/intake.ts`: `normalizeVaccine` returns `vaccineStatusOn(claim, today)` as the status (delete `EXPIRING_WINDOW_DAYS`); the status enum of `VaccineClaimSchema` (still used by `VaccineModelOutputSchema`) gains `"expired"`.
     - Test file: change "an expired date is expiring_soon" to expect `expired`; add cases: yesterday → `expired`; today → `expiring_soon`; today + 29 days → `expiring_soon`; today + 30 days → `verified`; one empty date → `missing`; `2026-02-30` → `missing`; `isPastDate` at the UTC day boundary.
   - Done when: `npx vitest run tests/unit/shared` passes; `tsc` reports every place that switches on the status (fix only compile errors here; UI comes in steps 9–11).

2. **Agreement builder, version and hash**
   - Files: new `src/shared/agreement.ts`; new `src/server/agreement.ts`; new `tests/unit/shared/agreement.test.ts`; new `tests/unit/server/agreement.test.ts`.
   - Change:
     - `src/shared/agreement.ts` (relative imports only, so the browser tests can import it without alias support; no zod, no React): `export const AGREEMENT_VERSION = "gs-waiver-2026-12-02"`; `export const AGREEMENT_MAX_CHARS = 12_000`; `export interface AgreementInput { salon: Pick<SalonConfig, "name" | "city" | "cancellationHours" | "noShowFeePercent" | "dematRatePer15Min" | "threeStrikeMattingRule">; locale: Locale; petName: string; petBreedEn: string; ownerName: string; isSenior: boolean; petAgeYears: number }`; `export function buildAgreement(input): { version: string; locale: Locale; text: string; clauseKey: string }`.
       - `text` = `generateSalonWaiverDocument({ locale, salonName: salon.name, city: salon.city, cancelHours: salon.cancellationHours, noShowFee: fmt(UI[locale].intake.noShowFeeValue, { percent: salon.noShowFeePercent }), dematFee: salon.dematRatePer15Min, threeStrike: salon.threeStrikeMattingRule, seniorClause: seniorClauseApplies({ isSenior, petAgeYears }), doubleCoat: (catalog entry whose label.en === petBreedEn)?.coatGroup === "double_coat", latePickup: true, petName: petName.trim(), petBreed: catalog entry ? entry.label[locale] : petBreedEn, ownerName: ownerName.trim() || undefined })`. No `signedAt`, no footer.
       - `clauseKey` = the same call with `petName`, `petBreed` and `ownerName` left out (the text without the header line). It changes exactly when a clause, a number or the language changes.
       - Header comment: "Any change to the output for the same input (template wording, `intake.noShowFeeValue`, these arguments) must bump AGREEMENT_VERSION. `tests/unit/shared/agreement.test.ts` fails otherwise."
     - `src/server/agreement.ts`: `sha256Hex(text: string): string` (`node:crypto`, UTF-8); `sealAgreement(built): { agreementText; agreementVersion; agreementLocale; agreementSha256 }`; `checkAgreement(waiver: SignedWaiver): "ok" | "mismatch" | "not_stored"` (`not_stored` when `agreementText` is undefined; `ok` only when `agreementSha256 === sha256Hex(agreementText)`).
     - `tests/unit/shared/agreement.test.ts`: (a) for en, zh, ja, ko and a fixed input, `buildAgreement(...).text` equals a direct `generateSalonWaiverDocument` call with the equivalent parameters; (b) names are trimmed, an empty owner name leaves the header without a parent; (c) a 9-year-old gets the senior section, an 8-year-old non-senior does not; "Pomeranian" gets the double-coat section, "Goldendoodle" does not; (d) `clauseKey` is equal for two inputs that differ only in pet name, breed-with-same-coat-group and owner name, and differs when the locale, `cancellationHours` or the senior flag differs; (e) a table `{ version, sha256 per locale }` for the fixed input: the test recomputes the four hashes (`node:crypto`) and fails with the message "Agreement wording changed: bump AGREEMENT_VERSION and update this table" when a hash differs while the version in the table equals `AGREEMENT_VERSION`; (f) `text.length < AGREEMENT_MAX_CHARS / 2` for every locale and the longest salon name / city the salon schema allows.
     - `tests/unit/server/agreement.test.ts`: `checkAgreement` → `ok`, `mismatch` after one changed character in the text, `mismatch` for a changed hash, `not_stored` for a waiver without text.
   - Done when: both test files pass; `git diff origin/main...HEAD -- src/lib/waiver-template.ts` shows no wording change (the file is untouched by this plan).

3. **API contract: schemas, DTO types, error codes**
   - Files: `src/shared/schemas/intake.ts`, `src/shared/schemas/common.ts`, `src/shared/api/dto.ts`, `src/server/errors.ts`, `tests/unit/shared/schemas.test.ts`.
   - Change:
     - `common.ts`: `export function exactText(max: number)`: a string of 1..max characters, **not trimmed**, refusing the same control characters as `text()` (tab and newline allowed) and lone surrogates.
     - `schemas/intake.ts`:
       - `export const VaccineVerificationIdSchema = z.string().regex(/^vv-[0-9a-f]{32}$/)`.
       - `WaiverInputSchema` becomes `z.discriminatedUnion("signatureMethod", [drawn, typed])`. Both members: `acceptedMattingClause: z.literal(true)`, `acceptedCancellationClause: z.literal(true)`, `acceptedSeniorClause: z.boolean()`, `agreementVersion: text(40, 1)`, `agreementText: exactText(AGREEMENT_MAX_CHARS)`. `drawn`: `signatureMethod: z.literal("drawn")`, `signatureDataUrl: imageDataUrl(IMAGE_LIMITS.signatureChars, ["png"])`. `typed`: `signatureMethod: z.literal("typed")`, `signatureDataUrl: z.literal("").optional()`. `signedByName` is no longer a member (a value sent by a client is dropped).
       - `CreateIntakeRequestSchema`: remove `vaccine`; add `vaccineVerificationId: VaccineVerificationIdSchema.optional()`. Keep the `superRefine` for the senior clause. Update the comment: unknown keys such as `vaccine`, `assessment`, `salonSlug`, `waiver.signedByName` are dropped, never stored.
     - `shared/api/dto.ts`: `export type AgreementCheck = "ok" | "mismatch" | "not_stored"`; `export interface IntakeDTO extends Omit<IntakeRecord, "waiver"> { waiver: SignedWaiver & { agreementCheck: AgreementCheck } }`; `IntakeCreatedResponse.intake` gains `waiver: { signedByName: string; agreementVersion: string; agreementSha256: string }`; `VerifyVaccineResponse` gains `verification: { id: string; expiresAt: string } | null`; `SalonResponse` gains `agreementVersion: string`; `ApiErrorCode` gains `"agreement_changed"` and `"vaccine_verification_unavailable"`.
     - `server/errors.ts`: `agreementChanged()` → `HttpError(409, "agreement_changed", "The agreement has changed. Read and sign it again.")`; `vaccineVerificationUnavailable()` → `HttpError(409, "vaccine_verification_unavailable", "The vaccine check is no longer valid. Verify the record again.")`. Messages carry no request data.
     - `schemas.test.ts`: typed with a PNG is rejected; drawn without an image is rejected; a missing `signatureMethod`, missing or empty `agreementText`, a text of `AGREEMENT_MAX_CHARS + 1`, and a text with a lone surrogate are rejected with the field path; a parsed body has no `vaccine` and no `waiver.signedByName` key even when they were sent; `vaccineVerificationId` accepts `vv-` + 32 hex and rejects `vv-123`, uppercase hex and `__proto__`; `agreementText` with leading and trailing spaces is kept as sent.
   - Done when: `npx vitest run tests/unit/shared` passes. (Typecheck is red in services, fixtures and UI until steps 6–11; that is expected inside this step only if steps 3–7 are done in one sitting. Otherwise keep the old exports until step 6.)

4. **Storage interface, memory repo, JSON store**
   - Files: `src/server/repos/types.ts`, `src/server/repos/memory.ts`, `src/server/repos/json/store.ts`, `src/server/repos/json/index.ts`, `src/server/demo/limits.ts`, `tests/unit/server/repo-contract.ts`, `tests/unit/server/json-store.test.ts`.
   - Change:
     - `limits.ts`: `export const VACCINE_VERIFICATION_TTL_MS = 2 * 60 * 60 * 1000; export const MAX_VERIFICATIONS_PER_SANDBOX = 5;`
     - `repos/types.ts`: `export interface VaccineVerification { id: string; issuedAt: string; expiresAt: string; result: Pick<VaccineRecord, "clinicName" | "rabiesExpiry" | "dhppExpiry" | "bordetellaExpiry" | "confidence" | "providerUsed"> }`; `export interface VaccineVerificationRepo { /** Stores it in this scope; keeps the scope's newest MAX_VERIFICATIONS_PER_SANDBOX. */ issue(scope: WriteScope, v: VaccineVerification): Promise<void>; /** The verification, or null when it is unknown, expired, already used, or belongs to another scope or salon. */ find(scope: ReadScope, id: string): Promise<VaccineVerification | null> }`; `Repos.vaccineVerifications: VaccineVerificationRepo`; `IntakeRepo.add(scope, record, opts?: { consumeVerificationId?: string })`: "When `consumeVerificationId` is given, the verification is marked used and the record saved in one atomic step; if it cannot be used (see `find`), throws `vaccineVerificationUnavailable()` and saves nothing."
     - `memory.ts`: per-sandbox `verifications: (VaccineVerification & { consumedBy?: string })[]`; `createMemoryRepos` takes an optional `now?: () => number` (default `Date.now`) used for expiry; implement `issue`, `find`, and the consuming `add`.
     - `json/store.ts`: `Sandbox.vaccineVerifications?: StoredVerification[]` (optional: files written before this change have none; read with `?? []`; `isStoreData` and the store version are unchanged). New `issueVaccineVerification(sid, v)`, `findVaccineVerification(sid | null, id)`; `addIntake(sid, record, consumeVerificationId?)` checks and marks the verification before pushing the record, in the same synchronous `load()` → `save()` pass, and throws `vaccineVerificationUnavailable()` (from `@/server/errors`) without saving when it cannot. Every write drops this sandbox's expired and used verifications older than their expiry and keeps the newest five. `json/index.ts`: wire both, with `structuredClone` as for intakes.
     - `repo-contract.ts` (runs for every implementation): "a verification is found only in the scope that issued it"; "an expired verification is not found" (issue with `expiresAt` in the past); "add with a verification marks it used: a second find is null and a second add throws 409 and stores no card"; "add with an unknown or another scope's verification throws 409 and stores no card"; "a scope keeps its five newest verifications".
     - `json-store.test.ts`: "a sandbox written before verifications existed still loads and accepts a new verification" (write a v3 file by hand without the key); "an intake stored without agreement or verification fields is listed unchanged".
   - Done when: `npx vitest run tests/unit/server/repos.test.ts tests/unit/server/json-store.test.ts` passes.

5. **Postgres: migration and repo**
   - Files: new `supabase/migrations/20261202000200_integrity.sql`; `src/server/repos/postgres/repos.ts`; `scripts/check-client-bundle.mjs`; `tests/db/postgres-repos.test.ts`; new `tests/db/integrity.test.ts`; `tests/db/migrate.test.ts` (only if it counts files).
   - Change:
     - Migration (forward-only, additive; the code deployed before it never references the table):
       ```sql
       create table app.vaccine_verifications (
         id text primary key check (id ~ '^vv-[0-9a-f]{32}$'),
         salon_id uuid not null references app.salons (id) on delete cascade,
         sandbox_id text not null references app.demo_sandboxes (id) on delete cascade,
         result jsonb not null check (jsonb_typeof(result) = 'object'),
         issued_at timestamptz not null,
         expires_at timestamptz not null,
         consumed_at timestamptz,
         consumed_by_public_id text
       );
       create index vaccine_verifications_sandbox_issued
         on app.vaccine_verifications (sandbox_id, issued_at desc);
       alter table app.vaccine_verifications enable row level security;
       revoke all on app.vaccine_verifications from public, anon, authenticated, service_role;
       alter table app.intakes add constraint intakes_waiver_agreement_sha256
         check (not (waiver ? 'agreementSha256') or (waiver ->> 'agreementSha256') ~ '^[0-9a-f]{64}$');
       ```
       With header comments in the style of `20261202000100_accounts.sql` (what, why additive, never edit once applied; the id is not a secret on its own: it is honoured only together with the sandbox cookie).
     - `repos.ts`:
       - `vaccineVerifications.issue`: `guard(..., { retry: false })`, one transaction: `ensureSandbox(tx, scope.sandboxId)`; insert `(id, salon_id, sandbox_id, result, issued_at, expires_at)`; delete this sandbox's rows beyond the newest `MAX_VERIFICATIONS_PER_SANDBOX` (`order by issued_at desc, id desc offset 5`); `touch`.
       - `vaccineVerifications.find`: `guard(..., { retry: true })`: select where `id`, `salon_id = ${salonId}`, `sandbox_id = ${liveKey(scope)}`, `consumed_at is null`, `expires_at > clock_timestamp()`, and the sandbox is live (`exists (select 1 from app.demo_sandboxes d where d.id = v.sandbox_id and d.expires_at > now())`); `null` key → `null` without a query. Map `issued_at` / `expires_at` to ISO strings.
       - `intakes.add(scope, record, opts)`: inside the existing transaction, after `ensureSandbox` and before the insert: when `opts?.consumeVerificationId` is set, `update app.vaccine_verifications set consumed_at = clock_timestamp(), consumed_by_public_id = ${record.id} where id = ... and salon_id = ${salonId} and sandbox_id = ${key} and consumed_at is null and expires_at > clock_timestamp() returning 1`; zero rows → `throw vaccineVerificationUnavailable()` (the transaction rolls back; `guard` must pass an `HttpError` through unchanged: check `src/server/repos/postgres/errors.ts` and add the pass-through if it wraps it).
       - Tagged templates only.
     - `check-client-bundle.mjs`: add `"app.vaccine_verifications"` to `FORBIDDEN`.
     - Tests: see "Tests" below (DB cases D1–D9).
   - Done when: `npm run db:up && npm run db:migrate` applies one new file; a second run applies nothing; `npm run db:audit` reports no problem; `npx vitest run tests/db` passes with `TEST_DATABASE_URL` set.

6. **Services, composition root, seeds**
   - Files: `src/server/services/ai.ts`, `src/server/services/intakes.ts`, `src/server/services/salon.ts`, `src/server/container.ts`, `src/server/demo/seed-data.ts`, `tests/helpers/fixtures.ts`, `tests/helpers/fake-ai.ts` (only if needed), `tests/unit/server/ai-service.test.ts`, `tests/unit/server/intake-service.test.ts`, `tests/unit/server/salon-service.test.ts`.
   - Change:
     - `services/ai.ts`: `createAiService({ repos, ai, now, newVerificationId })`; `export const newVaccineVerificationId = () => "vv-" + crypto.randomUUID().replace(/-/g, "")`. `verifyVaccine(session, imageDataUrl?)`: call `ai.verifyVaccine(imageDataUrl)` first (no session yet); if `record.status === "missing"` return `{ vaccine: record, verification: null }` (no session, no write); else `issuedAt = now()`, `verification = { id, issuedAt, expiresAt: issuedAt + VACCINE_VERIFICATION_TTL_MS, result: the six fields named one by one }`, `await repos.vaccineVerifications.issue(await session.ensure(), verification)`, return `{ vaccine: { ...record, status: vaccineStatusOn(record, now), verifiedAt: issuedAt }, verification: { id, expiresAt } }`.
     - `services/intakes.ts` `create`, in this order:
       1. `scope = await session.read()`; `salon = await repos.salons.get(scope)`.
       2. `built = buildAgreement({ salon, locale: input.clientLocale, petName: input.petName, petBreedEn: input.petBreed, ownerName: input.ownerName, isSenior: input.temperament.isSenior, petAgeYears: input.petAgeYears })`; if `input.waiver.agreementVersion !== AGREEMENT_VERSION || input.waiver.agreementText !== built.text` → `throw agreementChanged()`.
       3. If `input.vaccineVerificationId`: `verification = await repos.vaccineVerifications.find(scope, id)`; `null` → `throw vaccineVerificationUnavailable()`.
       4. The two AI calls, unchanged (a refused submission never reaches a paid model).
       5. `now = clock()`; `vaccine` = with a verification: `{ status: vaccineStatusOn(verification.result, now), clinicName, rabiesExpiry, dhppExpiry, bordetellaExpiry, confidence, providerUsed }` from `verification.result`, plus `verifiedAt: verification.issuedAt`, `verificationId: verification.id`; without: the `missing` record with `providerUsed: ai.activeProvider()`. Delete the `providerUsed === "demo"` hint and the `normalizeVaccine` import.
       6. `waiver`: `signedByName: input.ownerName`, `signedAt: timestamp`, `signatureMethod: input.waiver.signatureMethod`, `signatureDataUrl: input.waiver.signatureMethod === "drawn" ? input.waiver.signatureDataUrl : ""`, the three booleans, `...sealAgreement(built)`.
       7. `repos.intakes.add(await session.ensure(), record, { consumeVerificationId: verification?.id })`.
     - `services/salon.ts`: `SalonView` gains `agreementVersion: AGREEMENT_VERSION` in `get` and `updatePolicy`.
     - `container.ts`: pass `now: () => new Date()` and `newVerificationId: newVaccineVerificationId` to `createAiService`.
     - `seed-data.ts`: build each seed's waiver with `...sealAgreement(buildAgreement({ salon: DEMO_SALON, locale: seed.clientLocale, ... }))` (a small local helper applied to the three literals; `signatureMethod` is left out, their signatures stay images) and add `verifiedAt: <the card's createdAt>` to each seed's vaccine. Stored statuses and dates are not changed.
     - `fixtures.ts`: `FIXTURE_POLICY` (a literal copy of the demo salon's six policy fields); `validIntakeBody(overrides = {}, salon = FIXTURE_POLICY)` adds `waiver.signatureMethod: "drawn"`, `waiver.agreementVersion` and `waiver.agreementText` computed with `buildAgreement` **after** applying the overrides (so a test that changes the pet or owner still sends a matching text), unless the override's waiver already carries `agreementText`. Keep the lying `vaccine` object and `waiver.signedByName` in the body: they are now "keys the server must drop". `makeIntakeRecord` stays old-shaped (it is the legacy fixture); add `makeSealedIntakeRecord(overrides)` that adds the agreement fields, `signatureMethod: "drawn"` and `verifiedAt`. Imports of runtime code in this file are relative (`../../src/shared/agreement`): `tests/e2e` imports it.
     - Unit tests: cases U10–U24 in "Tests" below. Replace "vaccine: no claim is missing; a demo claim stays demo; …" with the verification cases.
   - Done when: `npx vitest run tests/unit` passes; a unit test asserts `FIXTURE_POLICY` equals the same fields of `DEMO_SALON`, and that every seed's `checkAgreement` is `"ok"`.

7. **Route handlers and DTO mapping**
   - Files: `src/app/api/v1/verify-vaccine/route.ts`, `src/app/api/v1/intakes/route.ts`, `src/app/api/v1/salon/route.ts`, `src/server/dto.ts`, `tests/unit/server/dto.test.ts`, `tests/unit/server/postgres-mapping.test.ts`, `tests/api/intakes.test.ts`, `tests/api/ai-routes.test.ts`, `tests/api/salon.test.ts`.
   - Change:
     - `verify-vaccine/route.ts`: `const result = await aiService.verifyVaccine(visitorSession(), input.imageDataUrl); return jsonNoStore({ vaccine: result.vaccine, verification: result.verification } satisfies VerifyVaccineResponse);` Add `export const dynamic = "force-dynamic"` with the same comment as the intakes route (the answer depends on the visitor's cookie).
     - `salon/route.ts`: both handlers add `agreementVersion` to the response.
     - `dto.ts`: `toIntakeDTO` names the new optional fields one by one, each only when defined (so an old record's JSON gains nothing but `agreementCheck`): `vaccine.verifiedAt`; `waiver.signatureMethod`, `agreementText`, `agreementVersion`, `agreementLocale`, `agreementSha256`; always `waiver.agreementCheck: checkAgreement(r.waiver)`. `vaccine.verificationId` is **not** sent. `toIntakeCreatedDTO` adds `waiver: { signedByName, agreementVersion, agreementSha256 }`.
     - Tests: U25–U28 and A1–A8 in "Tests" below. `dto.test.ts` "byte-identical JSON for every seed" becomes "equals the record plus `waiver.agreementCheck`, without `vaccine.verificationId`".
   - Done when: `npx vitest run tests/unit tests/api` passes and `npm run typecheck` is green for `src/server/**`, `src/shared/**` and `src/app/api/**`.

8. **Strings**
   - Files: `src/lib/i18n.ts`.
   - Change: add every key in the Design "Copy" table to `UIStrings` and to en, zh, ja and ko; remove `intake.sigTypeLabel` and `intake.sigPreview` from the type and all four locales. zh / ja / ko for the badge are given in the table; write the rest in the same register as the neighbouring strings (polite, no jargon; "server" may be rendered as "system" where it reads better for pet parents, but `dashboard.*` keeps the literal meaning).
   - Done when: `npx vitest run tests/unit/i18n-names.test.ts` passes (identical key sets in four locales).

9. **Intake: agreement, signature and vaccine binding**
   - Files: `src/components/SignaturePad.tsx`, `src/app/(salon)/intake/[slug]/page.tsx`.
   - Change:
     - `SignaturePad`: props `{ signerName: string; disabled?: boolean; onChange: (sig: IntakeSignature | null) => void }` with `export type IntakeSignature = { method: "drawn"; dataUrl: string } | { method: "typed" }`. Delete `renderTypedSignatureToDataUrl`, the `typedSig` state and the `#signature-typed-name` input. Draw mode emits `{ method: "drawn", dataUrl }` after a real stroke and `null` on clear. Switching to Type emits `{ method: "typed" }`; switching to Draw emits `null`; `Clear` in Type mode sets the mode to Draw and emits `null`. Type mode renders the Design above; `isSigned` in Type mode is `signerName.trim().length > 0`. `disabled` disables the segmented buttons, `Clear` and pointer handling.
     - Page state: replace `signatureDataUrl` with `signature: IntakeSignature | null`; add `vaccineVerificationId: string | null`; `receipt` becomes `{ name: string; method: "drawn" | "typed"; signature: string; agreementText: string; agreementVersion: string; agreementSha256: string }`; add `agreementNotice: boolean`, `serverAgreementVersion: string | null`.
     - Agreement: replace the `generateSalonWaiverDocument` call (`:240-254`) with `const agreement = salon ? buildAgreement({ salon, locale, petName, petBreedEn: breedDisplayName, ownerName, isSenior, petAgeYears: ageYears }) : null;` and render `agreement.text` in `#waiver-full-text`. Remove the import of `generateSalonWaiverDocument` and the `salon?.x ?? default` fallbacks that only fed it (`salonName` for headings keeps its fallback).
     - Consent follows the clauses: delete the `seniorAppliedBefore` block (`:206-211`). Add, in the same "adjust state during render" style: `const [seenClauseKey, setSeenClauseKey] = useState<string | null>(null); const clauseKey = agreement?.clauseKey ?? null; if (clauseKey !== seenClauseKey) { setSeenClauseKey(clauseKey); if (seenClauseKey !== null && clauseKey !== null) { const had = acceptedMatting || acceptedSenior || acceptedCancel || signature !== null; setAcceptedMatting(false); setAcceptedSenior(false); setAcceptedCancel(false); setSignature(null); setPadKey((n) => n + 1); if (had) setAgreementNotice(true); } }`. The pad's `key` is `${termsVersion}-${padKey}`. Ticking any box sets `agreementNotice` to false. The salon-load effect keeps clearing the signature and bumping `termsVersion`; its three `setAccepted…(false)` lines go (the clause-key rule covers a real change, and identical terms after a retry keep the ticks as today).
     - Salon load: store `d.agreementVersion` in `serverAgreementVersion`; `const outdated = serverAgreementVersion !== null && serverAgreementVersion !== AGREEMENT_VERSION;` render the `agreement-outdated` notice and `agreement-reload-btn` (`onClick={() => window.location.reload()}`) on step 4 and add `outdated` to the submit button's `disabled`.
     - Vaccine: `runVaccineVerification` sets `setVaccineVerificationId(null)` where it sets `NO_VACCINE_RECORD`, and on success `setVaccine(data.vaccine); setVaccineVerificationId(data.verification?.id ?? null)`. `clearPetRecords` also clears the id. The result panel gets `id="vaccine-result"` and the Design above; the status shown is `vaccineStatusOn(vaccine, new Date())`.
     - Submit (`handleSubmitAll`): the signature check becomes `if (!signature) → errSignature` (a typed signature with an empty name is caught by `errContact` first). Body: drop `vaccine` and `waiver.signedByName`; add `...(vaccineVerificationId ? { vaccineVerificationId } : {})` and `waiver: { signatureMethod: signature.method, ...(signature.method === "drawn" ? { signatureDataUrl: signature.dataUrl } : {}), agreementVersion: AGREEMENT_VERSION, agreementText: agreement.text, accepted… }`. Capture `sent` (name trimmed, method, drawn image or `""`, `agreement.text`) before the request. On 201: `setReceipt({ ...sent, agreementVersion: data.intake.waiver.agreementVersion, agreementSha256: data.intake.waiver.agreementSha256, name: data.intake.waiver.signedByName })`. On a 409: read `data.code`; `agreement_changed` → `setErrorMsg(s.errAgreementChanged); setSalonAttempt((n) => n + 1)` **without** `setSalonState("loading")` (the step stays on screen; the reload effect swaps the terms); `vaccine_verification_unavailable` → `clearPetRecords()`, then after `setSubmitting(false)` `goToStep(3)` and `setErrorMsg(s.errVaccineExpired)` (set the message after `goToStep`, which clears it). Other failures: `requestError` as today.
     - Freeze: wrap the step-4 clause boxes, contact fields and pad in `<fieldset disabled={submitting} className="stack-6">` (the reset is in `base.css`); pass `disabled={submitting}` to the pad.
     - Success screen: the Design above; "View signed agreement" renders `receipt.agreementText`; the typed signature renders `receipt.name` in `.sig-typed`.
   - Done when: in the dev server, (1) Type mode shows no input and the preview follows `#owner-name`; (2) a sample vaccine check then Sign & send sends a body with `vaccineVerificationId` and no `vaccine` (Network panel); (3) switching the language on step 4 after ticking clears the ticks and shows `agreement-updated-note`; (4) `grep -c "generateSalonWaiverDocument" "src/app/(salon)/intake/[slug]/page.tsx"` = 0 and `grep -c "locale ===" ` = 0 in both files; (5) `npm run check:bundle` after a build still passes and the intake chunk contains no zod (same check the UI plan used: search the intake page's chunk for `ZodError`).

10. **Desk: stored agreement, signer, vaccine status**
    - Files: `src/app/(default)/demo/page.tsx`.
    - Change: type the list as `IntakeDTO[]` (`@/shared/api/dto`). Vaccines block and Signed waiver block per Design. `const vaxStatus = vaccine.status === "missing" ? "missing" : vaccineStatusOn(vaccine, new Date())`; `verifiedVaxCount` uses the same expression. The `<pre id="signed-waiver-doc">`: when `waiver.agreementCheck !== "not_stored"` render `waiver.agreementText` with `lang={HTML_LANG[waiver.agreementLocale ?? card.clientLocale]}`; otherwise the existing `generateSalonWaiverDocument` call, unchanged, under the legacy notice. Add the ids `view-signed-btn`, `print-signed-btn`, `signed-doc-legacy-note`, `signed-doc-mismatch-note`, `signed-doc-language-note`. No inline styles; no `locale ===` branches.
    - Done when: for seed card `cs-102` (signed in 中文) "View signed agreement" shows Chinese text whatever the card language is, with the language line when the card language is English; after saving a different cancellation window in Settings, the text of `cs-102` is unchanged; a card with `signatureMethod: "typed"` shows the name in the script box.

11. **CSS and design-system document**
    - Files: `src/app/styles/components.css`, `src/app/styles/intake.css`, `docs/design/design-system.md`.
    - Change: move the `.sig-typed` and `.sig-typed.is-empty` rules from `intake.css` to `components.css` unchanged (one home; `tests/unit/design-tokens.test.ts` fails on a duplicate). Add `.meta-grid dd.is-expired { color: var(--rust); }` in `components.css` next to `.meta-grid`. Document both in the component table, and add the do-rule from Design. Add `.sig-typed` to the print rules only if the print check below shows it missing.
    - Done when: `npx vitest run tests/unit/design-tokens.test.ts` passes; under print media the desk's signed-waiver section shows the typed signature box.

12. **Browser tests and the snapshot script**
    - Files: `tests/e2e/intake.spec.ts`, new `tests/e2e/integrity.spec.ts`, `tests/e2e/api.spec.ts`, `tests/e2e/helpers.ts`, `scripts/ui/snapshots.mjs`.
    - Change:
      - `helpers.ts`: `export async function signedIntakeBody(request, overrides)`: GETs `apiPaths.salon` with the given request context and returns `validIntakeBody(overrides, salon)`, so API-level posts carry the agreement for that visitor's policies.
      - `intake.spec.ts`: the "newer card" post uses `signedIntakeBody(page.request, …)`; the happy path additionally asserts `card.waiver.agreementCheck === "ok"`, `card.waiver.agreementLocale === locale`, `card.waiver.signedByName === ownerName`, `card.vaccine.verifiedAt` is a string, and that the body has no `vaccine` key (capture the POST with `page.waitForRequest`).
      - `api.spec.ts`: the legacy-alias and cookie tests are updated for the new `verify-vaccine` response (`verification` present; the call now sets the demo cookie).
      - `integrity.spec.ts`: cases E1–E9 in "Tests" below.
      - `snapshots.mjs`: add `["intake-step3-vaccine", "/intake/kumo-atelier", [...toStep3 pairs, "#sample-vaccine-btn", "#vaccine-result"]]`, `["intake-step4-typed", "/intake/kumo-atelier", [...toStep4 pairs, "#signature-mode-type", "#signature-typed-preview"]]` (give the two segmented buttons the ids `signature-mode-draw` / `signature-mode-type` in step 9), `["demo-desk-signed", "/demo", ["#view-signed-btn", "#signed-waiver-doc"]]`. Follow the file's existing click / wait pairing.
    - Done when: `npm run build && npm run test:e2e` passes; the snapshot script writes tiles for the three new names.

13. **Docs and final verification**
    - Files: `docs/07-handoff-roadmap-and-next-steps.md` (one dated "Update" paragraph in the style of the existing ones: what is stored, the new table, the two 409 codes, "run `db:migrate` then `db:seed` before deploying"), `docs/design/lessons.md` ("Still open": remove the A2 / F1 line; add an entry only if implementation or review finds a new kind of problem), `README.md` only if it lists API responses.
    - Change: run everything under Verification; then `pwsh -NoProfile -File scripts/review.ps1 -Plan docs/plans/2026-12-02-waiver-vaccine-integrity.md`; triage into the Review log; commit on `feat/waiver-vaccine-integrity`. Do not push.
    - Done when: everything under Verification is true and both reviewers' reports are triaged.

## Tests (named cases)

Unit (`tests/unit`):

| # | File | Case |
| :-- | :-- | :-- |
| U1–U7 | `shared/normalize-vaccine.test.ts` | step 1: yesterday `expired`; today `expiring_soon`; +29 d; +30 d `verified`; empty date `missing`; impossible date `missing`; `isPastDate` boundary |
| U8 | `shared/agreement.test.ts` | step 2 (a)–(f), including the version / hash table |
| U9 | `shared/schemas.test.ts` | step 3 list (signature union, exact text, dropped `vaccine` and `signedByName`, id format) |
| U10 | `server/intake-service.test.ts` | "stores the server's rebuild, its version, locale and SHA-256" (hash recomputed in the test) |
| U11 | same | "a tampered agreement text is 409 `agreement_changed`: no AI call, no session, nothing stored" (one clause number changed) |
| U12 | same | "an agreement built for other salon terms is 409" (client text built with 24 h, scope has 48 h) |
| U13 | same | "an agreement built for another pet is 409" (text for a non-senior, body says age 10) |
| U14 | same | "another agreement version is 409" |
| U15 | same | "signedByName is the owner name, whatever the body's waiver says" |
| U16 | same | "a typed signature stores the method and no image" |
| U17 | same | "no verification id: the vaccine is missing, even with a vaccine object in the body" |
| U18 | same | "with a verification: dates, confidence and provider come from the server's record; tampered body values are not stored" |
| U19 | same | "status is computed at submission: a server record with a past date is stored as `expired`; a date inside 30 days as `expiring_soon`" (injected clock) |
| U20 | same | "an unknown, an expired (clock past `expiresAt`), a used, and another scope's verification id are each 409 `vaccine_verification_unavailable`: no AI call, nothing stored" |
| U21 | same | "a verification is used once: the second submission with it is 409 and the first card is unchanged" |
| U22 | same | "when the AI throws after the checks, the verification is still usable" |
| U23 | `server/ai-service.test.ts` | "verifyVaccine issues a verification that expires after the TTL; the session is ensured after the AI call" (call log order) |
| U24 | same | "an unreadable document (`missing`) issues nothing and creates no session"; "a demo-mode sample is issued with provider `demo`" |
| U25 | `server/dto.test.ts` | "`agreementCheck` is ok / mismatch / not_stored"; "an old record's DTO has no new key except `agreementCheck`"; "`verificationId` is never sent" |
| U26 | `server/postgres-mapping.test.ts` | "a sealed record round-trips exactly"; "an old-shaped record round-trips without new keys" |
| U27 | `server/repo-contract.ts` | step 4 list (memory and JSON) |
| U28 | `server/json-store.test.ts` | step 4 list (old sandbox file, old intake) |
| U29 | new `server/seed-agreements.test.ts` | "every seed card's stored agreement equals the builder's output for the demo salon and passes `checkAgreement`"; "`FIXTURE_POLICY` equals the demo salon" |

API (`tests/api`, JSON store):

| # | Case |
| :-- | :-- |
| A1 | `intakes.test.ts` "4. server-owned fields": extend with `waiver.signedByName` = owner name and `vaccine.status` = `missing` for the fixture's lying claim |
| A2 | "a tampered agreement is 409 and creates no card and no cookie" |
| A3 | "verify, then submit with the id: the card carries the server's dates; the same id again is 409" |
| A4 | "a verification id from another visitor is 409" |
| A5 | "the created response carries the agreement version and hash, and the list returns the stored text with `agreementCheck: ok`" |
| A6 | `ai-routes.test.ts` "verify-vaccine returns the labelled sample with a verification id and sets one session cookie" |
| A7 | "a policy change after the page loaded: a body built with the old terms is 409; rebuilt with the new terms it is 201 and the stored text has the new number" |
| A8 | `salon.test.ts` "GET and PUT return `agreementVersion`" |

DB (`tests/db`, skipped without `TEST_DATABASE_URL`):

| # | File | Case |
| :-- | :-- | :-- |
| D1 | `postgres-repos.test.ts` | the repo contract's verification cases run against Postgres |
| D2 | `integrity.test.ts` | "a row written before this change (old-shaped waiver and vaccine) reads back unchanged and its DTO says `not_stored`" |
| D3 | same | "the database refuses a malformed `agreementSha256`" (insert with `'xyz'` → check violation `23514`) |
| D4 | same | "tampered stored text: after `update app.intakes set waiver = jsonb_set(waiver, '{agreementText}', …)`, the listed card's `agreementCheck` is `mismatch`" |
| D5 | same | "a verification is visible only to its sandbox and its salon" (second sandbox; second salon with its own repos) |
| D6 | same | "an expired verification (`expires_at` set in the past by SQL) is not found, and an add that references it saves no intake row" |
| D7 | same | "two adds racing for one verification: exactly one card is stored, the other is 409" (`Promise.allSettled`) |
| D8 | same | "deleting a sandbox deletes its verifications; a sandbox keeps its five newest" |
| D9 | `api-postgres.test.ts` | "verify → submit through the routes: tampered `vaccine` values in the body are not stored; a verification row whose stored dates are in the past (inserted by SQL) is saved as `expired`" |

Browser (`tests/e2e/integrity.spec.ts`, demo mode):

| # | Case |
| :-- | :-- |
| E1 | "the desk shows the agreement as signed, after the salon changes its policy": submit in 中文 through the UI; read the receipt text; `PUT /api/v1/salon` `cancellationHours: 24`; open the card on the desk, `#view-signed-btn`; `#signed-waiver-doc` equals the receipt text, has `lang="zh-Hans"`, and no legacy note |
| E2 | "a policy change while the owner is on step 4 is refused, then accepted after re-signing": tick and sign; change the policy with `page.request.put`; Sign & send → `errAgreementChanged` visible, boxes unticked, no "Signed" badge, text shows the new hours; tick, sign, send → success; the stored text has the new hours |
| E3 | "a tampered agreement text is refused by the API": `signedIntakeBody` with one number changed → 409 `agreement_changed`; the list is unchanged |
| E4 | "a typed signature is the owner's name": Type mode; `#signature-typed-name` has count 0; `#signature-typed-preview` follows `#owner-name`; after sending, the card has `signedByName` = the name, `signatureMethod: "typed"`, `signatureDataUrl: ""`; the desk shows the name in `.sig-typed`. A direct post with `waiver.signedByName: "Mallory"` stores the owner name |
| E5 | "tampered vaccine dates and confidence are ignored": verify through the API, then post with the id plus `vaccine: { rabiesExpiry: "2099-01-01", confidence: 1, status: "verified" }` → the card has the sample's dates and 0.97. A post with only the `vaccine` object → `missing` |
| E6 | "a verification is single-use and private": the same id again → 409; a second browser context with the id → 409; neither creates a card |
| E7 | "expired dates read Expired on the intake and the desk": `page.clock.setFixedTime("2029-01-01T12:00:00Z")`; intake sample check → `#vaccine-result` contains `dashboard.vaxExpired` and the note; `/demo` card `cs-101` shows Expired and the summary counts 0 verified. With the clock at `2026-12-05`, `cs-103` reads "Expiring soon" and `cs-101` "Verified" |
| E8 | "an old card is labelled as a reconstruction": `page.route` on `GET /api/v1/intakes` returns one old-shaped card with `agreementCheck: "not_stored"` → `#signed-doc-legacy-note` visible; one with `"mismatch"` → `#signed-doc-mismatch-note` visible |
| E9 | "switching the language on step 4 clears the consent": tick, sign, choose 日本語 → boxes unticked, no badge, `agreement-updated-note` visible, no POST on Sign & send |

Existing tests that pin seed vaccine labels by date must set the browser clock (`page.clock.setFixedTime`) instead of relying on today's date.

## Data, API & i18n changes

- **Types** (`src/lib/types.ts`): `VaccineRecord.status` gains `"expired"`; optional `verifiedAt`, `verificationId`. `SignedWaiver`: optional `signatureMethod`, `agreementText`, `agreementVersion`, `agreementLocale`, `agreementSha256`.
- **`POST /api/v1/verify-vaccine`**: request unchanged. Response `{ vaccine: VaccineRecord, verification: { id: "vv-<32 hex>", expiresAt: ISO } | null }`. Now sets the demo cookie when a verification is issued. The deprecated alias `/api/verify-vaccine` follows.
- **`POST /api/v1/intakes`**: request: `vaccine` removed (ignored if sent); `vaccineVerificationId?`; `waiver` = `{ signatureMethod: "drawn", signatureDataUrl } | { signatureMethod: "typed" }` + `agreementVersion`, `agreementText`, the three booleans; `waiver.signedByName` ignored. Response 201: `{ intake: { id, status, createdAt, waiver: { signedByName, agreementVersion, agreementSha256 } } }`. New errors: `409 agreement_changed`, `409 vaccine_verification_unavailable`; `400 invalid_body` as before.
- **`GET /api/v1/intakes`, `PATCH /api/v1/intakes/[id]`**: each card's `waiver` gains the stored fields (when present) and `agreementCheck`; `vaccine` gains `verifiedAt` (when present).
- **`GET` / `PUT /api/v1/salon`**: response gains `agreementVersion`.
- **Storage**: JSON store: `Sandbox.vaccineVerifications?` (store version unchanged). Postgres: migration `20261202000200_integrity.sql` (table `app.vaccine_verifications`, check constraint on `app.intakes.waiver`). `waiver` / `vaccine` stay `jsonb`; no column is added to `app.intakes`.
- **Deploy order** (owner-gated, not part of this branch's commits): run `db:migrate`, then `db:seed` (rewrites the three shared seed rows with stored agreements), then deploy the code. The migration is safe to apply before the code.
- **Env vars**: none.
- **i18n**: the keys in the Design "Copy" table, en / zh / ja / ko; two keys removed.

## Security & privacy

- **Tenant isolation.** A verification is readable and usable only in the scope that issued it: JSON, inside that sandbox's object; Postgres, `salon_id` + `sandbox_id` on every statement, cascade on sandbox delete, RLS on with no policies, privileges revoked from the API roles. A foreign or guessed id gets the same 409 as an expired one.
- **No oracle, no secret.** Ids are 128 random bits from `crypto.randomUUID()`. One error for unknown / expired / used / foreign. Nothing is signed, so no key can leak or need rotation.
- **Input validation.** `agreementText` is bounded (12,000 characters), not trimmed, free of control characters and lone surrogates, and is never stored: only the server's rebuild is. `vaccineVerificationId` is format-checked before any lookup. The request-size cap (`BODY_LIMITS.intakeCreate`) is unchanged and still covers photo + drawn signature + text.
- **Server-owned fields.** `signedByName`, `signedAt`, the agreement text / version / locale / hash, and every vaccine field are set by the server from validated input or its own records. The checks run before any AI call, so a refused request costs nothing.
- **What the hash is and is not.** `agreementSha256` detects a stored text that was changed or damaged without its hash (database edit, bad migration, truncation) and gives owner and salon a short reference to compare copies. It is not proof against someone who can rewrite the whole row; that would need a keyed MAC or an external timestamp (out of scope, Open question 9).
- **PII.** The stored agreement contains the owner's and pet's names, which the record already holds. A typed signature stores no image. The verification row holds a clinic name and three dates, no owner data and never the document image. Error messages and logs carry none of it (`src/server/errors.ts` rule).
- **Cookie.** `verify-vaccine` may now set `cs_demo_sid` (same attributes, same helper). It is a POST with a JSON body; crawlers do not trigger it. A check that reads nothing (`missing`) sets no cookie.
- **Abuse.** Each issued verification is a small row, capped at five per sandbox and deleted with it; the existing sandbox caps bound the total. Rate limiting of the AI routes stays the roadmap item it already is.
- **Consent.** Ticks and signature are cleared whenever the clause text changes (language, salon terms, senior or double-coat clause), so what is stored is what was ticked.

## Verification

- `npm run check` passes (lint, typecheck, Vitest unit + API, build, bundle check with the new forbidden table name).
- `npm run db:up && npm run db:migrate && npm run db:seed && npm run db:audit`, then `npx vitest run tests/db` with `TEST_DATABASE_URL` set: all pass. If no local database is available, say so in the Review log; CI runs them.
- `npm run build && npm run test:e2e` passes (updated `intake.spec.ts`, `api.spec.ts`, new `integrity.spec.ts`). `npm run test:e2e:auth` if the test database is up.
- `npm run dev`, then `npm run ui:snapshots -- http://localhost:3000 .reviews/ui-snapshots/after`: `checks.md` reports **0 problems**. Open and compare with `before/`: `intake-step3-vaccine-mobile-01`, `intake-step4-typed-mobile-*` and `-desktop-*`, `intake-step4-mobile-*`, `demo-desk-signed-desktop-*`, `demo-desk-signed-mobile-*`, `demo-desk-laptop-01`, plus one zh or ja tile of the desk with the signed text open (switch the card language by hand and look).
- Walk `scripts/review/ui-checklist.md` rules 23 and 24 against the three state tables in Design.
- Manual checks:
  - `/intake/kumo-atelier` → step 3 → "Use sample record": the result shows "Sample"; Network: the response has `verification.id`.
  - Step 4 → Type: no second name field; the preview follows the name; emptying the name removes the "Signed" badge.
  - Step 4 with ticks and a signature → open `/demo` in another tab, Settings, save 24 hours → back, Sign & send: the message appears, boxes are empty, the text says 24 hours; sign again → success; receipt and desk show the same text and the same reference.
  - `/demo` → `cs-102` → View signed agreement: Chinese text; change the card language: the text does not change; Print preview: only this card's signed-waiver section, including a typed signature box when the card has one.
  - DevTools → set the system date past 2028 (or Playwright's clock): intake and desk say "Expired" in words.
- `pwsh -NoProfile -File scripts/review.ps1 -Plan docs/plans/2026-12-02-waiver-vaccine-integrity.md`: Codex and Antigravity both produce a report; every finding is triaged in the Review log.
- Commit on `feat/waiver-vaccine-integrity`. No push.

## Out of scope

- Any change to the waiver's clauses, the no-show fee wording or the three consent sentences.
- Real salon accounts and real intake links (Phase 4a-2). The verification table is ready for a salon-bound session; that phase swaps the scope.
- Rate limiting of the AI routes; storing the uploaded vaccine document; re-verification reminders.
- Changing a card's workflow status because a vaccine expired (`deriveIntakeStatus` is untouched); a vaccine filter or badge on queue cards.
- A translated reference copy of the signed agreement on the desk.
- A keyed signature or external timestamp over the stored agreement; PDF generation; emailing the receipt.
- Back-filling agreement texts for cards stored before this change (they stay labelled reconstructions).
- Moving the seed cards' fixed vaccine dates (see Open question 6).

## Open questions

Each with the default this plan uses. None blocks implementation.

1. **Stored text: who decides?** Default: the browser sends the text it showed; the server stores its own rebuild only if the two are identical; otherwise 409 and the owner signs again.
2. **Typed signature.** Default: it is the owner-name field's value; no image is stored; receipt, desk and print render the stored name in the script style. No extra "I adopt this signature" tick is added (the Sign & send click and the clause ticks are the act). Alternative: add that tick.
3. **Invalid or expired vaccine verification at submission.** Default: refuse with 409 and send the owner back to step 3, rather than quietly storing "missing".
4. **Verification life and reuse.** Default: 2 hours, single-use, five kept per visitor.
5. **Desk language.** Default: the stored agreement is shown only in the language it was signed in; the clause check list and labels follow the card language. Alternative: add a clearly labelled reference translation.
6. **Status shown on the desk.** Default: computed for today from the stored dates, so a card turns "Expired" when a date passes. Consequence: the sample card Yuzu (`cs-103`, rabies 2026-12-20) shows "Expired" from 21 December, and the other samples during 2027. That is correct behaviour and shows the new status in the demo; refreshing the sample dates is a separate content change.
7. **Expired record at check-in.** Default: the owner can still send the intake; the card is flagged in rust with a note; the workflow status does not change.
8. **Language switched on step 4.** Default: the ticks and signature are cleared and the owner is told, because the stored text is the one on screen at signing.
9. **Strength of the hash.** Default: plain SHA-256 stored with the text (detects damage and partial edits; gives a reference). A keyed MAC would need a new secret and is not added.
10. **Sample cards.** Default: the three seed cards get stored agreements built from the demo salon's default policies and `verifiedAt` = their creation time, so the demo shows the real behaviour. Their signatures stay images.
11. **Version identifier.** Default: `gs-waiver-2026-12-02`, a constant bumped by hand whenever the builder's output changes; a unit test enforces the bump.
12. **Production database (owner's call at deploy time).** The branch is not pushed. When it ships: `db:migrate`, `db:seed`, then the code.

## Deviations

- **Repo clock.** `VaccineVerificationRepo.find` and `IntakeRepo.add` take the app's `now` as a parameter (`find(scope, id, now)`, `add(scope, record, { consumeVerificationId, now })`) instead of each repo reading its own clock, so the service, the tests and Postgres agree on one instant (the Postgres queries compare `expires_at > ${now}`).
- **One expired-date string.** The intake uses `dashboard.dateExpired` and `dashboard.vaxExpired` instead of a separate `intake.vaccineDateExpired`: the words are identical on both screens and one key cannot drift.
- **Test fixtures.** `validIntakeBody(overrides, salon)` recomputes `waiver.agreementVersion` / `agreementText` after the overrides are applied, so every API test sends a valid agreement for the body it really posts; tests that need a wrong text change it afterwards. The body still carries the lying `vaccine` object and `signedByName` ("Mallory Liar") so every test also checks that both are dropped.
- **Receipt and desk ids.** Added `receipt-view-signed-btn`, `receipt-agreement-ref`, `receipt-typed-signature`, `signed-typed-signature`, `vaccine-checked-line` and `dash-stat-verified` for the browser tests (no visual change).
- **Snapshots.** Only the after-run was captured (`.reviews/ui-snapshots`, 0 problems); the before-state is the UI branch's run already on main. The new tiles were opened and checked by eye.
- **Database tests not run locally.** Docker's Linux engine is broken on this machine (`docker ps` returns 500). `tests/db/integrity.test.ts` (D2–D8b), the repo contract on Postgres (D1) and D9 in `tests/db/api-postgres.test.ts` are written and typecheck; they run in CI (postgres:17, `REQUIRE_DB_TESTS=1`) once the branch is pushed, which needs the owner's OK.

## Review log

Note: `scripts/review.ps1` could not start its own dev server on this machine (`Start-Process npx`: "not a valid Win32 application"); the rounds ran with `-BaseUrl` against a dev server started by hand. Follow-up for the script, not this plan.

### Round 1 (codex: REQUEST_CHANGES, agy: REQUEST_CHANGES)
| # | Source | Sev | Finding | Decision | Reason / evidence |
| - | ------ | --- | ------- | -------- | ----------------- |
| 1 | codex | P1 | Two first-time vaccine checks in flight each create a sandbox; the later `Set-Cookie` can orphan the id shown | Fix | Real: `ensure()` creates a sandbox per cookieless request. `runVaccineVerification` now waits for the previous request, so the next one carries its cookie. No browser test (needs two reordered first responses); the change is a small promise chain. |
| 2 | codex | P1 | Changing the selected card within 100 ms of Print prints the other card | Fix | Pre-existing (UI branch), but cheap: `PrepCardDetail` now has `key={card.id}`, so the old card's unmount cleanup clears the print timer and the isolation class. |
| 3 | codex | P1 | `acceptedSeniorClause: true` for a non-senior pet is stored, and the desk lists a clause the sealed text lacks | Fix | Real: the schema only requires it when the clause applies. The service stores `accepted && seniorClauseApplies(...)`; unit test added. |
| 4 | codex | P2 | `checkAgreement` throws on a non-string stored text (takes the queue down) and calls text-without-hash `not_stored` | Fix | `not_stored` only when both are absent; any other non-string or half-present value is `mismatch`; unit test added. |
| 5 | codex | P2 | Postgres consumes against the app's `now` captured before the sandbox lock | Fix | The update now requires `expires_at > greatest(${now}, clock_timestamp())`. Not run locally (no Docker); CI runs D6/D7. |
| 6 | codex | P2 | A lost 201 makes a retry look like an expired check and invites a second card | Defer | Real but needs an idempotency key per submission (new API contract). Follow-up. |
| 7 | codex | P2 | Receipt's pet/breed line reads live state after a late breed result | Fix | Receipt snapshot now holds the header line and the agreement locale. |
| 8 | codex, agy | P2/P3 | `vaccineVerifications.issue` skips the byte ceiling after `ensureSandbox` | Fix | Returns the key and runs `enforceByteCeiling` after commit, as the other first writes do. |
| 9 | codex | P2 | The hash `CHECK` passes JSON `null` (`->>` gives SQL NULL) | Fix | Constraint now requires `jsonb_typeof = 'string'` and the regex, wrapped in `coalesce(..., false)`; D3 covers `null` and a number (runs in CI). |
| 10 | codex | P2 | The intake's demo banner links to the desk and the product site | Defer | Pre-existing (`DemoBanner` from the UI branch), outside this diff; the demo intake needs a way back to the desk. Owner's call for the real salon links (Phase 4a-2). |
| 11 | codex | P2 | `.signed-doc` is 14px on phones | Fix | Same rule as the intake's agreement box: `--text-body` at <=640px in `desk.css`. |
| 12 | codex | P2 | A3 API test excluded ids starting `cs-10` (1-in-256 flake) | Fix | Excludes the three exact seed ids. |
| 13 | codex | P3 | Japanese home headline breaks inside words | Defer | Pre-existing, already in lessons "Still open"; not touched here. |
| 14 | agy | P2 | A stored record whose dates are invalid today reads green "Verified" | Fix | Both screens branch on the status computed for today; "Verified" only when it is `verified`. |
| 15 | agy | P2 | Two badges in `.vaccine-head` split apart (`space-between`) | Fix | Badges wrapped in one `.cluster-tight`; checked in `intake-step3-vaccine-*`. |
| 16 | agy | P2 | Out-of-date bundle shows both "page out of date" and "agreement changed" | Fix | Step 4 renders `{!outdated && errorAlert}`. |
| 17 | agy | P2 | Receipt agreement has no `lang` after a language switch | Fix | `lang={HTML_LANG[receipt.agreementLocale]}` (with #7). |
| 18 | agy | P2 | JSON store prunes at issue time with the host clock, not the caller's | Fix | Prunes against the verification's `issuedAt`; unit test with a clock hours behind. |
| 19 | agy | P3 | Desk waiver meta rows stack in one narrow column | Fix | Left column gets `.grow`; `demo-desk-signed-desktop-02` now shows two columns. |
| 20 | agy | P3 | An empty Type-mode pad counts as consent for the "agreement changed" notice | Fix | `hadConsent` counts a typed signature only when the name is not empty. |

After the fixes: `npm run check` (678 passed, DB suites skipped locally), `npm run test:e2e` 54/54, `npm run ui:snapshots` 0 problems.

### Round 2 (codex: REQUEST_CHANGES, agy: REQUEST_CHANGES)
Both confirm the round-1 fixes. New findings are mostly in the round-1 request queue.

| # | Source | Sev | Finding | Decision | Reason / evidence |
| - | ------ | --- | ------- | -------- | ----------------- |
| 1 | codex, agy | P1/P2 | A queued check takes its selection number only when it starts, so a check queued for one pet can fill the next pet's record | Fix | Real (introduced by round-1 #1). The number, the cleared record and the busy state are now set when the owner chooses; after waiting, a check that is no longer current returns without a request. |
| 2 | codex | P1 | A cancelled check still in flight can set the cookie after the intake POST created another session | Fix | Real: `clearPetRecords` frees Sign & send while the old request runs. The submit now awaits `vaccineRequest.current` before posting. |
| 3 | codex | P1 | Choosing another sample pet keeps the previous pet's notes, flags and (same clauses) ticks | Defer | Pre-existing `loadSampleDog` behaviour, unchanged by this diff; follow-up for the intake's state table (L11). |
| 4 | codex | P2 | A non-string stored hash crashes the desk at `.slice` | Fix | Version and hash are shown only when they are strings; E8 now renders a card with `agreementSha256: 123` and no text. |
| 5 | codex, agy | P2/P3 | A mismatch without text shows the legacy note and a rebuild under the owner's signature | Fix | Legacy note and rebuild only when `agreementCheck === "not_stored"`; a mismatch with no text shows only the warning (E8). |
| 6 | codex | P2 | Two Print clicks leave the first timer alive after a card change | Fix | The previous timer is cleared before a new one is set. |
| 7 | codex | P2 | Lost 201 → duplicate card | Defer | As round 1 #6 (idempotency key, new API contract). |
| 8 | codex | P2 | Status stays stale on a desk left open over midnight | Defer | Any interaction or reload recomputes it; a day ticker is a small follow-up, not an integrity risk (the stored dates are right). |
| 9 | codex | P2 | Product links above the salon's intake | Defer | As round 1 #10 (pre-existing `DemoBanner`). |
| 10 | codex | P3 | Signed text on the desk is wider than `--measure` | Defer | Pre-existing `.signed-doc` width; a desk layout change outside this plan. |
| 11 | codex | P3 | Japanese home headline breaks inside words | Defer | As round 1 #13. |

After the fixes: `npm run check` (678 passed; DB suites skipped locally), `npm run test:e2e` 54/54 (E8 extended), `npm run ui:snapshots` 0 problems. No third round (dev-loop rule); new lessons L14 and L15 in `docs/design/lessons.md`.

**Follow-ups:** idempotent intake submission (rounds 1 #6, 2 #7); reset pet-specific fields when another sample pet is chosen (2 #3); remove product links from the salon intake (1 #10); refresh vaccine status at midnight (2 #8); `.signed-doc` reading width (2 #10); `scripts/review.ps1` cannot start `npx` on Windows; run the DB suites in CI.
