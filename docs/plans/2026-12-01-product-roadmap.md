# CoatShield Product & Engineering Roadmap

- Status: draft
- Date: 2026-12-01
- Task: Owner asked to "start optimizing the product: SEO/AEO first, then the database, integration with existing platforms, frontend/backend separation, UI improvements, and anything else worth improving." This is the roadmap; each phase below becomes its own plan run through `/dev-loop`.

## Goal

A salon owner in Vancouver finds CoatShield through Google or an AI answer engine, signs up, gets a private dashboard and a branded intake link, and can trust that client photos, phone numbers and signed waivers are stored durably and seen only by their salon. A pet parent finishes the intake on a phone in about a minute in their own language. The owner of CoatShield can ship each improvement independently, with tests and automatic deploys.

Today the product is a convincing single-tenant demo. The roadmap turns it into a multi-tenant product in ten shippable phases, without building anything twice.

## Context: honest current state

Sizes of what exists: 7.8k lines, four client-rendered pages, six API routes, a JSON-file store, no tests.

### What is real

| Thing | Evidence |
| :--- | :--- |
| 4-language UI strings and waiver text | `src/lib/i18n.ts`, `src/lib/waiver-template.ts` |
| In-browser breed detection (COCO-SSD + MobileNetV2), lazy-loaded | `src/lib/vision-breed-detector.ts:38-50` |
| Provider-agnostic LLM calls (Gemini / OpenAI / Anthropic), with demo fallback | `src/lib/ai-provider.ts:10-17`, `:44-149` |
| Draw/type e-signature capture | `src/components/SignaturePad.tsx` |
| Intake → Prep Card flow end to end (within one server instance) | `src/app/api/intakes/route.ts:16-75` |

### What is demo or fake

| # | Finding | Evidence | Verified |
| :- | :--- | :--- | :--- |
| 1 | **No auth anywhere.** Anyone can read every intake (names, phones, emails, medical notes, signature images), change status, delete cards. | `src/app/api/intakes/route.ts:6-14`, `src/app/api/intakes/[id]/route.ts:4-40` | Yes. `GET https://coatshield.vercel.app/api/intakes` returned 200 with 3 records, unauthenticated (seed data only at the time of the check). |
| 2 | **Anyone can rewrite the salon's policy.** `PUT /api/salon` spreads the raw body into the config. The waiver a pet parent signs is generated from that config, so a stranger can change the fees and terms. | `src/app/api/salon/route.ts:16-20`, `src/lib/store.ts:338-343`, `src/app/intake/[slug]/page.tsx:225-239` | Code read |
| 3 | **Storage is one JSON file in `/tmp` plus a module variable.** It resets on cold start, differs between concurrent instances, and has read-modify-write races. | `src/lib/store.ts:11-15`, `:288-332` | Code read |
| 4 | **Single tenant.** The slug in `/intake/[slug]` is ignored: every slug loads the same salon, and the white-label header hard-codes "Kumo Pet Atelier". Unknown slugs do not 404. | `src/app/intake/[slug]/page.tsx:242`, `src/components/Navbar.tsx:27`, `src/lib/store.ts:334-336` | Code read |
| 5 | **No input validation.** The server trusts the client's `assessment` (risk, price), `vaccine`, `status` and any salon field. | `src/app/api/intakes/route.ts:31-64`, `src/app/api/intakes/[id]/route.ts:11-14` | Code read |
| 6 | **AI is demo by default and fails silently to demo.** In demo mode the vaccine check returns `verified`, confidence 0.97, a made-up clinic, even with no file uploaded. That fake "verified" is saved on the Prep Card. Free-text notes are not translated, only wrapped in a "[Client Note]" label. | `src/lib/ai-provider.ts:144-148`, `:347-356`, `:382-388`; `src/app/intake/[slug]/page.tsx:1258-1263` | Code read |
| 7 | **No abuse or cost control.** No rate limit, no payload cap, no fetch timeout on the three vision routes. Harmless while in demo mode; an open wallet once a key is set. | `src/app/api/analyze-coat/route.ts`, `detect-breed/route.ts`, `verify-vaccine/route.ts` | Code read |
| 8 | **Locale is client state only.** Server always renders English with `<html lang="en">`; the choice lives in `localStorage`. zh/ja/ko content is not addressable by URL, so it is not indexable. Every page is a client component. | `src/components/LocaleProvider.tsx:34-45`, `src/app/layout.tsx:33`; `"use client"` at line 1 of all four pages | Code read |
| 9 | **No SEO surface.** No `robots`, `sitemap`, OpenGraph, JSON-LD or `llms.txt`. | grep of `src/` and `public/`; live `/robots.txt` and `/sitemap.xml` return 404 | Yes |
| 10 | **No tests, no CI.** `package.json` has only `dev/build/start/lint`; there is no `.github/`. | `package.json:5-10` | Yes |
| 11 | **Photos travel and persist as base64 data URLs,** un-resized, inside JSON bodies and inside the store. A phone photo of several MB is posted twice (analysis, then submit). Likely to exceed Vercel's function body limit. | `src/app/intake/[slug]/page.tsx:273-277`, `:318`, `:424`; `src/lib/types.ts:70`, `:92` | Code read; **needs verification** with a real phone photo on production |
| 12 | **The signed waiver is not evidence-grade.** Only the name, a timestamp, the signature image and three booleans are stored; the text that was signed, its language and version are not. Consent boxes are pre-ticked. | `src/lib/types.ts:67-74`, `src/app/intake/[slug]/page.tsx:210-212` | Code read |
| 13 | **The intake form opens pre-filled with a sample dog** (Boba, 38 lb Goldendoodle, 94% confidence) for real visitors. | `src/app/intake/[slug]/page.tsx:158-175` | Code read |
| 14 | **No privacy policy, consent text, retention rule or legal disclaimer** on the waiver generator. | grep for privacy/consent/legal in `src/` returns nothing | Yes |
| 15 | **TF.js weight.** The library is dynamically imported (good), but it is warmed up on every intake page load, including for people who never upload a photo. `tf.min.js` alone is 1.4 MB before the model weights, which are fetched at runtime from `storage.googleapis.com`. | `src/app/intake/[slug]/page.tsx:250`, `src/lib/vision-breed-detector.ts:40-49` | Package size measured; real transfer size **needs verification** with a production build |
| 16 | **Docs overstate.** `?booking_id=` (docs/06 Layer 1) is not read anywhere in `src/`. `src/app/page.module.css` and `data/store.json` are unused. | grep | Yes |
| 17 | **The sha256 deploy blocker looks stale.** This checkout, cloned from the same GitHub origin, reports `sha1` (`git rev-parse --show-object-format`). | local git | **Needs verification**: connect the repo in Vercel → Git and see if a push deploys |

Next.js 16 guides consulted (`node_modules/next/dist/docs/01-app/`): `02-guides/backend-for-frontend.md`, `data-security.md`, `authentication.md`, `multi-tenant.md`, `internationalization.md`, `03-api-reference/03-file-conventions/proxy.md` (`middleware` is deprecated and renamed `proxy`).

### Where this roadmap differs from `docs/07`

| docs/07 says | This roadmap |
| :--- | :--- |
| DB first, SEO fourth | SEO first as the owner asked, but with a two-day security fix (Phase 0) before or alongside it. |
| RLS policy `Public create intake … with check (true)` and `Public read salon … using (true)` | Disagree. The first lets anyone holding the public key insert unlimited rows into any salon; the second exposes every salon column including `owner_user_id`. All writes go through our server, which validates and rate-limits. RLS stays on as a second line of defence. |
| Two tables, `owner_user_id` on `salons`, everything else in `jsonb` | Refine: add `clients`, `pets`, `waivers`, `files`, `salon_members`. The strategy in docs/05 is the pet identity graph; returning pets need their own rows. |
| Chrome extension is the "highest-leverage next step" (docs/06) | Disagree. It is the most brittle and the most effort. It comes last, after cheaper integrations prove demand. |
| Rate limiting in Priority 3 | Must ship in the same phase that turns on a live AI key, not after. |
| Move the demo desk to `/demo` | Agree. |
| Supabase free tier | Agree to start; budget for the paid tier before the first paying salon (see Decisions). |

## Architecture decision: frontend/backend separation

| | (a) One Next.js app, enforced layers | (b) Monorepo: `apps/web` + `apps/api` (Hono/Fastify) + `packages/shared` | (c) Next.js UI + Supabase as the backend (browser talks to Postgres through RLS, Edge Functions for logic) |
| :--- | :--- | :--- | :--- |
| Hosting | Vercel only, as today | Vercel + a second host for the API | Vercel + Supabase |
| Monthly cost at start | 0 | One more service to pay for and monitor | 0 to about US$25 |
| Deploys / CI | One | Two, plus CORS and version skew | One, plus Edge Function deploys |
| Webhooks (Square, Stripe) | Route handlers | Native | Edge Functions (Deno, second runtime) |
| Chrome extension / future mobile app | Needs a versioned JSON API with token auth: `/api/v1/*` route handlers do this | Best fit | Workable, but business rules end up in SQL policies |
| Where business rules live | TypeScript services | TypeScript services | Split between SQL policies, Edge Functions and the client |
| Fit for a team of one or two | Best | Heaviest | Fast at first, hard to test and review later |
| Migration effort from today | About one week | Three to four weeks, no user-visible gain | Two weeks, and a rewrite of every data call |

**Recommendation: (a), using Supabase as managed Postgres, Auth and Storage behind our own server layer.** That takes the useful half of (c) (no database to run) without putting business rules in the browser or in SQL.

The separation the owner wants is real but logical, not physical:

```
src/app/**            UI only. No fetch to third parties, no storage access.
src/app/api/v1/**     Thin route handlers: parse → call a service → return a DTO.
src/server/services/  Business rules (create intake, triage status, quotas).
src/server/repos/     Data access. Interface first; JSON-file impl today, Postgres impl in Phase 3.
src/shared/           Types and zod schemas used by both sides; i18n.
```

Rules enforced by lint: `src/app/**` pages may not import `src/server/**`; only repos touch the database or `process.env` secrets (the Data Access Layer pattern in `data-security.md` and `authentication.md`).

Move to (b) only when one of these is true: a native mobile app is being built, a job needs to run longer than a serverless function allows, or the API must be hosted off Vercel. Because services and repos have no Next.js imports, that move is then a lift of two folders.

**How this interacts with the database:** the layer split (Phase 2) lands before the database (Phase 3). Phase 3 then only adds a second implementation of the repo interfaces; no page or route changes. Doing them in the other order means writing Supabase calls into today's route handlers and rewriting them a phase later.

## Database

- **Choice:** Supabase Postgres, one shared database, `salon_id` on every tenant table. Choose the Canadian region. Residency is not, to my knowledge, a legal requirement for private-sector data in BC, but it removes a sales objection; **needs verification** by whoever reviews privacy (Decision 8).
- **Access:** server only, through repos. RLS enabled on every table with deny-by-default policies keyed on `salon_members`. No table is writable with the public key.
- **Schema evolution from `src/lib/types.ts`:**

| Table | From | Notes |
| :--- | :--- | :--- |
| `salons` | `SalonConfig` | Plus `id`, `plan`, `created_at`. A view exposes only the columns the public intake page needs. |
| `salon_members` | new | `user_id`, `salon_id`, `role` (owner / staff). Replaces `owner_user_id`. |
| `clients` | `ownerName/Phone/Email`, `clientLocale` | Unique on (`salon_id`, normalised phone). This is the join key for every integration. |
| `pets` | `petName/Breed/WeightLbs/AgeYears` | Belongs to a client. Store birth year, not age. |
| `intakes` | rest of `IntakeRecord` | `assessment`, `temperament`, `style_spec`, `vaccine` stay `jsonb` for now. Add `external_ref` (booking id from another platform) and `source`. |
| `waivers` | `SignedWaiver` | Immutable. Adds the full signed text, locale, template version, SHA-256 of the text, IP and user agent. |
| `files` | `coatPhotoUrl`, `signatureDataUrl`, vaccine upload | Storage path, kind, size, `delete_after`. Never a public URL. |
| `usage_events` | new | AI calls and intakes per salon per month: quotas, billing, cost tracking. |

- **File storage:** private Supabase Storage bucket, path `{salon_id}/{intake_id}/{kind}`. The browser downsizes the photo (long edge about 1600 px, JPEG) before upload, uploads straight to storage with a short-lived signed URL issued by our server, and the dashboard reads through signed URLs. This also removes finding 11.
- **Migration from `store.ts`:** there is no real data to migrate. The three seed cards become a seed script for the demo salon. SQL migrations live in the repo (`supabase/migrations`) and run in CI.
- **Multi-tenancy and auth:** the slug resolves to a `salon_id` on the server; the dashboard resolves the salon from the session, never from a request parameter. Pet parents stay login-free.

## Integration with existing platforms

Nothing in the repo verifies any vendor's API. docs/06 asserts Square has open OAuth, webhooks and custom attributes and that MoeGo restricts its API; both are treated as unverified here.

| Rank | Platform / pattern | Plausible surface | Realistic pattern | Needs verification | Value / effort for Vancouver boutiques |
| :- | :--- | :--- | :--- | :--- | :--- |
| 1 | **All of them: Smart Link** | The confirmation SMS/email template every booking tool has; Instagram, WeChat, Xiaohongshu, Google Business Profile | Salon pastes its intake link. We add: prefill by query (`?ref=`, pet name), a per-platform setup guide (also SEO content), "copy prep summary" for pasting into the appointment note, email to the salon on each new card | Whether each tool lets the salon edit confirmation templates and insert a link on its cheapest plan | Highest / low. Covers the 35–40% on phone, WeChat and paper (docs/04) as well. |
| 2 | **Zapier / Make** | Our own outbound webhook + inbound "create intake invite" endpoint | One generic connector reaches most tools without per-vendor work | Which of the five have Zapier/Make apps with a "new appointment" trigger, and on which plan | High / low–medium |
| 3 | **Square Appointments** | Public API, OAuth, booking webhooks (per docs/06) | Booking created → we send the intake link → on completion write a summary to the booking or customer note | Current API scopes and plan requirements for Bookings; whether notes are writable; webhook event names; app review requirements | High / medium. Square, Setmore and Vagaro together are 30–35% of Metro Vancouver and the Asian Fusion studios lean this way (docs/04). |
| 4 | **Setmore** | Unknown | Smart Link; calendar feed if available | Whether a public API or an iCal feed exists | Medium / unknown |
| 5 | **Vagaro** | Unknown | Smart Link; Zapier if available | Whether API access is open or partner-only | Medium / unknown |
| 6 | **MoeGo** | Unknown; docs/06 says write access is restricted on lower plans | Smart Link first; partner API if obtainable | Whether a partner or open API programme exists and its terms | High reach among larger salons, but they are not the first target / high effort |
| 7 | **Gingr** | Unknown | Smart Link | Whether an API exists and on which plan | Low for this market (daycare and boarding focus per docs/03) / unknown |
| 8 | **Chrome extension overlay** (MoeGo, Vagaro, Gingr) | DOM of their web calendars | Match by phone number on screen, inject a badge | Each vendor's terms of service on DOM injection; Chrome Web Store review for an extension that reads client data; breakage rate when vendors change markup | Good demo / highest effort and highest maintenance. Build only after three or more paying salons ask for it. |

The verification work is a two-day research spike that precedes Phase 8 and produces a short findings doc; it is not engineering.

## UI/UX audit

| Area | Finding | Evidence |
| :--- | :--- | :--- |
| Component structure | The intake page is one 1,567-line client component with about 45 `useState` calls and four steps inline. The dashboard is 853 lines in one component. Only three shared components exist. | `src/app/intake/[slug]/page.tsx:142-219`; `src/components/` |
| Design system | 85 inline `style={{}}` in the intake page, 60 in the dashboard, next to an 858-line global stylesheet. Spacing and type sizes are ad hoc. | counts by grep; `src/app/globals.css` |
| i18n consistency | 43 inline `locale === "zh" ? …` ternaries in the intake page bypass `i18n.ts`. Validation errors exist only in zh and en, so ja and ko users get English. Two error strings are English only. | `src/app/intake/[slug]/page.tsx:81-140`, `:363-386`, `:326`, `:458` |
| Mobile-first intake | No `capture` attribute on the photo input, so the camera is not offered first. No `inputMode`, `autoComplete` or `type="tel"` hints were found on the contact fields. Preferred date is free text. The four-step tab bar wraps to 2×2 on phones. No draft is saved, so a reload or an app switch to find the vaccine photo loses everything. | `src/app/intake/[slug]/page.tsx:660-661`, `:209`, `:1446-1466`; `src/app/globals.css:832-834` |
| Accessibility | Zero `aria-*` attributes in any page file. Step tabs are plain buttons without `aria-current`. Errors are not announced (`role="alert"` absent). Focus outline is removed on inputs and no `:focus-visible` style exists for buttons or chips. No `prefers-reduced-motion`. | grep counts; `src/app/globals.css:500-505` |
| Loading / empty / error states | Dashboard swallows fetch errors and shows nothing; no empty-queue state; no skeleton. Intake submit does not check `res.ok`, so a 500 leaves the user on step 4 with no message. `updateStatus` has no error path. | `src/app/dashboard/page.tsx:56-83`, `:118-128`; `src/app/intake/[slug]/page.tsx:452-457` |
| Performance | Three demo JPEGs of 690–795 KB served through plain `<img>` with `images.unoptimized: true`; the home page loads them above the fold. TF.js warm-up on every intake visit. Fonts load Latin subsets only, so CJK text falls back to system fonts while headings use a serif that has no CJK glyphs. | `next.config.ts:4-6`, `public/images/`, `src/app/layout.tsx:7-19` |
| Home (`/`) | Fully client-rendered, so the marketing copy depends on hydration for the non-English versions. Every call to action leads to the demo; there is no sign-up or contact path. | `src/app/page.tsx:1`, `:85-100` |
| Waiver generator | The strongest acquisition page has no legal disclaimer, no shareable URL per configuration, and its call to action points to the demo salon's intake. | `src/app/waiver-generator/page.tsx:342`, `:395` |
| Dashboard | The delete endpoint exists but there is no delete control, so a salon cannot remove a client's data on request. Timestamps render in the viewer's locale with no time zone. | `src/app/dashboard/page.tsx:641` |

## Other improvements, prioritised

1. **Privacy and consent (PIPEDA / BC PIPA).** Privacy policy, a clear statement at the photo step of what is collected and why, un-ticked consent boxes, retention periods (proposed default: photos and vaccine documents 12 months, waivers 7 years, both **needs legal confirmation**), deletion and export on request, and a data-processing statement naming the AI provider that receives the photos.
2. **Waiver legal review.** One-off review by a BC lawyer of the English text; label the zh/ja/ko versions as translations with English prevailing; add "template, not legal advice" to the generator.
3. **AI cost control and honesty.** Per-IP and per-salon rate limits, payload cap, timeouts, a monthly spend ceiling, and an explicit "not checked" vaccine state instead of a fake "verified". Treat model output as untrusted: validate it with the same schemas as client input.
4. **Testing and CI.** Vitest for services and schemas, Playwright for the intake happy path in two locales, GitHub Actions running lint, type-check, test and build on every push. Guides: `02-guides/testing/vitest.md`, `playwright.md`.
5. **Deployment.** Confirm finding 17, connect Vercel Git, get preview deploys per branch. If the GitHub repo really is sha256, re-create it as SHA-1 (ten minutes).
6. **Observability.** Error tracking (Sentry or equivalent) and structured logs with no PII in them.
7. **Funnel analytics.** Privacy-friendly page analytics plus four intake events (photo added, step 2, step 4, signed) so drop-off is measurable before the UX phase changes anything.
8. **Onboarding and billing.** 60-second onboarding that claims a slug; Stripe subscriptions with a free tier. Billing waits until at least one salon is using the product weekly.
9. **Notifications.** Email the pet parent a copy of what they signed; email the salon on each new card. SMS later (cost and Canadian sender registration **need verification**).

## Phases

Sizes: S = up to 2 days, M = about a week, L = about two weeks. Every phase is one `/dev-loop` plan.

| # | Phase | Goal | Key deliverables | Depends on | Size | User-visible outcome |
| :- | :--- | :--- | :--- | :--- | :- | :--- |
| 0 | Demo lockdown | The live site stops exposing or accepting real personal data | Demo banner on intake and dashboard; submissions visible only to the browser session that made them; `PUT /api/salon`, `PATCH`, `DELETE` limited to that session's sandbox copy; schema validation and 2 MB cap on all routes; `noindex` on `/dashboard` and `/intake/*` | none | S | Visitors can still try everything; nobody can read another visitor's data or change the demo salon for others |
| 1 | SEO / AEO | Salon owners find CoatShield through search and AI answers | See [`2026-12-01-seo-aeo-phase-1.md`](./2026-12-01-seo-aeo-phase-1.md). Roadmap-level scope: metadata, sitemap, robots, structured data, `llms.txt`, indexable template pages, and locale-in-URL for zh/ja/ko (finding 8) or an explicit decision to defer it | none (Phase 0 in parallel) | M | CoatShield pages appear for waiver and matting-policy searches |
| 2 | Foundations | Changes are safe and the backend is cleanly separated | Layer split from the architecture decision; zod schemas in `src/shared`; repo interfaces with the JSON store behind them; `/api/v1`; Vitest + Playwright; GitHub Actions; Vercel Git deploys; error tracking | 0 | M | None directly; preview link on every change |
| 3 | Database and file storage | Data survives and photos are stored properly | Supabase project; migrations for the schema above; Postgres repos; client-side photo downsizing; signed-URL upload and read; demo seed script | 2 | L (split: 3a tables and repos, 3b files) | Submitted cards no longer disappear; photo upload works with real phone photos |
| 4 | Accounts and tenancy | A real salon can sign up and has a private desk | Auth (magic link + Google); `salon_members`; `/onboarding` claims a slug; slug-driven intake and header; unknown slug → 404; `/demo` keeps the public sandbox; `/dashboard` requires login; RLS policies tested | 3 | L (split: 4a auth and dashboard gate, 4b onboarding and slug tenancy) | First real salon can be onboarded. 4a plan: [`2026-12-02-phase-4a-auth.md`](./2026-12-02-phase-4a-auth.md) |
| 5 | Privacy and waiver evidence | Safe to hold real client data | Privacy policy and consent copy in four languages; un-ticked consent; `waivers` snapshot with hash; delete and export per client; retention job; waiver disclaimer | 4 | M | Pet parents see what is collected; salons can delete a client on request |
| 6 | Intake UX | More pet parents finish on a phone | Split intake into step components and a form reducer; all strings in `i18n.ts` for four locales; camera-first input; input hints; saved draft; accessible stepper and errors; lazy model load only after a photo is chosen; no sample-dog defaults outside `/demo`; funnel events | 2 (best after 4) | M | Faster, clearer intake; ja and ko users see no English fallbacks |
| 7 | Live AI with guard rails | Real coat, breed, vaccine and translation results at bounded cost | Provider key in production; rate limits; timeouts; schema-validated model output; honest "not checked" states; per-salon monthly quota in `usage_events`; spend alert | 4 | M | Vaccine status and translated notes are real, or clearly marked as not checked |
| 8 | Integrations v1 | CoatShield fits beside any booking tool without code | Research spike on the eight "needs verification" rows; link prefill and `external_ref`; copy-summary; new-card email to salon and signed-copy email to parent; outbound webhook; setup guides per platform | 4, 5 | M | Salon gets an email per card and pastes the summary into its calendar |
| 9 | Dashboard UX and design system | Staff can run a day from the desk | Shared primitives replacing inline styles; empty, loading and error states; search by phone or pet; delete control; time zone per salon | 6 | M | Cleaner desk that explains itself when empty or failing |
| 10 | Billing | Revenue | Stripe subscriptions; free tier limit from `usage_events`; plan gates | 7 | M | Salons can upgrade |
| Later | Square integration; Chrome extension; post-groom report card (docs/05 Option 3) | | Each gated on the Phase 8 spike and on demand from paying salons | 8 | L each | |

### Why this order

- **Phase 0 comes before or with Phase 1, and I recommend this plainly.** SEO's purpose is to send strangers to the site. Today a stranger who tries the demo with their real name, phone and signature has it served to anyone who requests `/api/intakes`, and any visitor can alter the waiver terms the next visitor signs. The fix is two days and does not delay SEO; the two phases touch different files and can run in parallel.
- **Phase 1 can go first** because the marketing pages and the waiver generator need no database or accounts.
- **Phase 2 before Phase 3** so that the database is a new implementation behind an existing interface, with tests already in place. This is the point where the architecture decision must be final.
- **Phase 3 before Phase 4** because accounts need tables to belong to; Phase 4 before any real salon data.
- **Phase 5 before a real salon is invited**, even though it is not glamorous: it is the difference between a demo and a product that holds signatures.
- **Phase 6 may run in parallel with 3 and 4** once Phase 2's tests exist; it touches only the UI layer. That is the practical payoff of the layer split.
- **Live AI (7) after accounts** so that cost can be attributed and capped per salon.
- **Billing last** among the core phases: charge once there is weekly use to charge for.

## Out of scope

- The detailed Phase 1 plan (separate file, separate planner).
- Building a booking calendar, POS, payroll or an AI phone receptionist (docs/03 advises against these).
- A native mobile app.
- Replacing the in-browser breed model or training a custom one.
- French localisation (worth revisiting for Canada-wide expansion).

## Decisions needed from the owner

1. **Architecture.** (a) one Next.js app with enforced layers and Supabase behind a server layer; (b) monorepo with a separate API; (c) Supabase-direct from the browser. **Default: (a).**
2. **Phase 0 before SEO.** Ship the two-day demo lockdown first or in parallel, or accept the exposure until Phase 4. **Default: in parallel with Phase 1, released first.**
3. **Database and hosting.** Supabase (Canadian region) on Vercel; or Neon/Vercel Postgres plus separate auth and storage. **Default: Supabase.**
4. **Auth provider.** Supabase Auth (one vendor, ties into RLS) or Clerk (better prebuilt UI, second vendor and bill). **Default: Supabase Auth with email magic link and Google.**
5. **Locale in the URL.** `/zh/…`, `/ja/…`, `/ko/…` for public pages (needed for indexing, changes every public link) now in Phase 1, or later. **Default: in Phase 1, for marketing pages and the waiver generator only; intake keeps its current switcher.**
6. **Domain.** Stay on `coatshield.vercel.app` or buy a domain before SEO work accrues to the wrong host. The dashboard code already assumes `coatshield.app` (`src/app/dashboard/page.tsx:83`). **Default: buy a domain before Phase 1 ships; confirm which one is available.**
7. **First integration after the Smart Link.** Zapier/Make connector, Square, or the Chrome extension. **Default: email + copy-summary + outbound webhook in Phase 8, Square next if the spike confirms the API, extension only on demand.**
8. **Legal review.** Pay a BC lawyer to review the English waiver and the privacy policy before the first real salon, or launch with a "template, not legal advice" label only. **Default: label now (Phase 5), review before charging money (Phase 10).**
9. **Monthly budget.** Roughly: domain, Supabase paid tier before the first paying salon, error tracking and email on free tiers, AI usage capped per salon. All prices **need verification** at purchase time. **Default: approve up to about US$50 per month through Phase 8.**
10. **Live AI provider.** Gemini, OpenAI or Anthropic for production, which also determines which company receives client photos and must be named in the privacy policy. **Default: decide in Phase 7 after a side-by-side test on 20 real coat photos and 10 vaccine documents.**

## Owner decisions (2026-12-01)

| # | Decision | Answer |
| :- | :--- | :--- |
| 1 | Architecture | **(a)** one Next.js app with lint-enforced layers; Supabase behind the server layer. |
| 2 | Phase 0 vs SEO | **Phase 0 first, then Phase 1a**, sequentially (both touch `/dashboard` and `/intake`). |
| 6 | Domain | **Launch on `coatshield.vercel.app`** for now; switch later via `NEXT_PUBLIC_SITE_URL` + Search Console change of address. |
| — | AI crawlers (SEO plan Q9) | **Allow all**, including training crawlers. |

Decisions 3, 4, 5, 7, 8, 9 and 10 are taken when their phase is planned; until then the defaults above apply.

## Open questions

Each with the default this roadmap assumes.

- Is the GitHub repo still sha256? Default: no (finding 17), so Phase 2 simply connects Vercel Git.
- Do real phone photos fail on submit today? Default: yes for larger photos; fixed by Phase 3b, not worth a separate patch.
- Does the Phase 1 plan include locale routing? Default: yes; if it defers it, Phase 6's i18n consolidation must leave the public pages alone until that is decided.
- Is there any real salon waiting? Default: no. If one is, Phases 3–5 move ahead of Phase 1's programmatic pages.
- Does the Supabase free tier pause idle projects, and is the Canadian region available on it? Default: assume it pauses; move to the paid tier at the first real salon.

## Review log

_Filled in by the implementer after independent review._
