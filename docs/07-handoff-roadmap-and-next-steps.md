# Engineering & Product Handoff: Remaining Work & Next-Step Roadmap

> **Purpose:** Complete handoff guide for the next engineer / collaborator taking over **GroomShield** (`https://github.com/Yunkai-Xiao/coatshield` · live at [https://groomshield.aokanalab.com](https://groomshield.aokanalab.com)).

---

## 1. Current State Snapshot (What Is Already Done & Live)

### Working & Deployed MVP Features (`https://groomshield.aokanalab.com`)
- **4-Language UI & Content (`EN` · `中文` · `日本語` · `한국어`):** Instant client-side switcher persisted via `useSyncExternalStore` (`src/components/LocaleProvider.tsx`, `src/lib/i18n.ts`).
- **White-Labeled Pet Parent 60s Intake (`/intake/[slug]`):**
  - Strict audience separation: renders a clean salon-only header (`src/components/Navbar.tsx`) and warm, zero-shame coat-care guidance (*"Extra-TLC Fluffy Coat"* instead of harsh red risk warnings).
  - **Real 2-Stage Neural Breed Detection (`src/lib/vision-breed-detector.ts` + `src/lib/breeds.ts`):** Runs `COCO-SSD` (`lite_mobilenet_v2`) in WebGL to crop the dog/cat out of cluttered indoor backgrounds, then classifies across 120 Stanford dog/cat synsets via `MobileNetV2` into 25 localized salon breeds (with Top-3 candidate chips + optional Multimodal LLM upgrade via `/api/detect-breed`).
  - **Full Dynamic Salon Waiver & Dual-Mode E-Signature (`src/lib/waiver-template.ts` + `src/components/SignaturePad.tsx`):** Displays the full personalized 4-language contract in Step 4 (auto-adding Senior Care & Double-Coat Shave clauses), captures finger/mouse drawn or typed cursive signatures, and shows a printable signed receipt.
- **Groomer Prep Desk (`/demo` public sandbox; `/dashboard` signed-in, Phase 4a):**
  - Blunt operational triage (`HIGH MATTING RISK`, `+45m demat`, `#5/#7 Humane Shave-Down`, `Quiet 1-on-1`, `Dryer Sensitive`), 1-click **Stylist Reading Language** toggle, salon policy settings, scannable QR code, and viewable/printable Signed Waiver Certificates.
- **Free Lead-Magnet Tool (`/waiver-generator`):**
  - Public 4-language Grooming Matting, Senior & Cancellation Policy Generator with 1-click copy, Print/PDF, and deep link to `/intake/kumo-atelier?step=4`.

### Codebase Map
```text
src/
├── app/
│   ├── page.tsx                      # Marketing / Salon Owner Overview
│   ├── intake/[slug]/page.tsx        # White-labeled 4-step Pet Parent Intake + E-Sign
│   ├── dashboard/page.tsx            # Private Groomer Prep Desk + Salon Policy Settings
│   ├── waiver-generator/page.tsx     # Free 4-Language Waiver Generator (SEO Lead Magnet)
│   └── api/v1/                       # Canonical API (/api/* are deprecated rewrites in next.config.ts)
│       ├── analyze-coat/route.ts     # Coat & matting assessment (LLM or heuristic demo)
│       ├── detect-breed/route.ts     # Server Multimodal LLM breed detection (optional)
│       ├── verify-vaccine/route.ts   # Vet vaccine receipt OCR (LLM or demo)
│       ├── intakes/route.ts          # List / create Prep Cards
│       ├── intakes/[id]/route.ts     # Update status / delete Prep Card
│       └── salon/route.ts            # Read / update salon policy config
├── components/
│   ├── LocaleProvider.tsx            # EN / ZH / JA / KO context (React 19 useSyncExternalStore)
│   ├── Navbar.tsx                    # Audience-aware header (B2B nav vs White-label salon header)
│   └── SignaturePad.tsx              # Dual-mode Draw + Type-to-Sign canvas component
├── lib/
│   ├── breeds.ts                     # 25 localized breeds + ImageNet-to-Breed composite mapper
│   ├── i18n.ts                       # Full 4-language UI dictionary
│   ├── types.ts                      # Core TypeScript domain models
│   ├── vision-breed-detector.ts      # Browser WebGL COCO-SSD + MobileNetV2 breed detector
│   └── waiver-template.ts            # Shared 4-language dynamic legal agreement builder
├── server/                           # Server only (lint-enforced layers, see README "Development")
│   ├── container.ts                  # Composition root: picks repo + AI implementations
│   ├── services/                     # Business rules (intakes, salon, AI checks)
│   ├── repos/types.ts                # Async, scoped repo interfaces
│   ├── repos/json/store.ts           # Current JSON /tmp demo persistence, sandboxed per visitor (REPLACE NEXT)
│   ├── repos/memory.ts               # In-memory repos for tests
│   ├── ai/provider.ts                # Provider-agnostic Gemini / OpenAI / Anthropic / Demo engine
│   ├── config/env.ts                 # The only reader of server env vars
│   └── http.ts, demo-session.ts, log.ts, errors.ts, dto.ts
└── shared/
    ├── schemas/                      # zod request schemas (both sides)
    └── api/                          # /api/v1 paths and response DTO types
tests/                                # Vitest: unit, services, repo contract, route handlers, lint boundaries
```

---

## 2. Important Repo / Deployment Gotcha (Read First!)

- **Git Object Format (`sha256`):** When `Yunkai-Xiao/coatshield` was created on GitHub, it was initialized with Git's newer `extensions.objectformat=sha256` (`git rev-parse --show-object-format` outputs `sha256`).
  1. **Requires Git `>= 2.42`** locally when cloning `https://github.com/Yunkai-Xiao/coatshield.git`.
  2. **Git integrations cannot clone it:** Vercel's and Cloudflare's GitHub cloners fail on `sha256` repos, so production is built and deployed from GitHub Actions instead: Actions → **Deploy (Cloudflare)** → Run workflow on `main` (`ref` empty, confirm `deploy`). Production is the Cloudflare Worker `groomshield` at https://groomshield.aokanalab.com; see `README.md` → Deploys and `docs/plans/2026-12-07-cloudflare-workers.md`.

---

## 3. Prioritized Backlog: Everything Left to Build for Production SaaS

### Priority 1 — Multi-Tenant Database & File Storage (Replace `src/server/repos/json/store.ts`)
Right now, `src/server/repos/json/store.ts` writes to `/tmp/coatshield-store-v2.json` + in-memory cache (which resets on serverless cold starts and shares one demo salon).

> **Update (Phase 0, 2026-12-01):** the store is now sandboxed per visitor (`coatshield-store-v3.json`, `cs_demo_sid` cookie, read-only seed cards) and every API route is validated and size-capped. See [`docs/plans/2026-12-01-phase-0-demo-lockdown.md`](./plans/2026-12-01-phase-0-demo-lockdown.md). Durable storage is still this priority.

> **Update (waiver and vaccine integrity, 2026-12-02):** each intake now stores the exact agreement text the owner accepted, with its version (`AGREEMENT_VERSION`), language and SHA-256 (`waiver.agreementText/Version/Locale/Sha256`); the server rebuilds the text with the shared builder (`src/shared/agreement.ts`) and stores its own copy only when it equals what the page showed, otherwise `409 agreement_changed`. The signer name is always the owner name; a typed signature stores no image. Vaccine records come only from a server-issued check (`app.vaccine_verifications`, 2 h, single use, scoped to salon and sandbox) that the intake references by `vaccineVerificationId`; an unknown, expired, used or foreign id is `409 vaccine_verification_unavailable`. Status `expired` is new, and screens read the status for today's date. Before deploying: `npm run db:migrate`, then `npm run db:seed` (the seed cards gain stored agreements). See [`docs/plans/2026-12-02-waiver-vaccine-integrity.md`](./plans/2026-12-02-waiver-vaccine-integrity.md).

**Recommended Stack:** **Supabase (Free Tier — Postgres + Auth + Storage)**
- Use **one shared Postgres database** with **`salon_id` Row-Level Security (RLS)** (do *not* create separate physical databases per salon).
- Upload coat photos, vaccine receipts, and signature PNGs to **Supabase Storage** (e.g., `coat-photos/{salon_id}/{intake_id}.jpg`) instead of storing raw `data:image/...` base64 strings in JSON rows.

#### Starter SQL Schema for Supabase:
> **Superseded (Phase 3a):** the real schema is [`supabase/migrations/`](../supabase/migrations/) and [`docs/plans/2026-12-01-phase-3-database.md`](./plans/2026-12-01-phase-3-database.md) (schema `app`, RLS on with no policies, no public insert or read). The draft below is kept for history only; do not run it.

```sql
-- 1. Salons (Tenants)
create table public.salons (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  slug text unique not null, -- e.g. 'kumo-atelier'
  name text not null,
  city text not null default 'Vancouver, BC',
  address text default '',
  phone text default '',
  currency text not null default 'CAD',
  demat_rate_per_15m integer not null default 20,
  cancellation_hours integer not null default 48,
  no_show_fee_percent integer not null default 100,
  senior_surcharge integer not null default 25,
  three_strike_matting_rule boolean not null default true,
  created_at timestamptz not null default now()
);

-- 2. Intakes (Prep Cards)
create table public.intakes (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons(id) on delete cascade,
  status text not null default 'pending', -- pending | approved | quiet_slot | call_needed
  client_locale text not null default 'en',
  owner_name text not null,
  owner_phone text not null,
  owner_email text default '',
  preferred_date text default '',
  pet_name text not null,
  pet_breed text not null,
  pet_weight_lbs numeric not null,
  pet_age_years numeric not null,
  weeks_since_last_groom integer not null,
  brush_frequency text not null,
  coat_photo_url text,
  assessment jsonb not null,
  temperament jsonb not null,
  style_spec jsonb not null,
  vaccine jsonb not null,
  waiver jsonb not null, -- { signedByName, signedAt, signatureUrl, acceptedMattingClause, ... }
  created_at timestamptz not null default now()
);

-- 3. Row-Level Security (RLS)
alter table public.salons enable row level security;
alter table public.intakes enable row level security;

-- Public pet parents can read basic salon config by slug (for /intake/[slug])
create policy "Public read salon by slug" on public.salons
  for select using (true);

-- Only salon owner can update their salon settings
create policy "Owner update salon" on public.salons
  for all using (auth.uid() = owner_user_id);

-- Public pet parents can INSERT intakes for a valid salon, but NEVER read other clients' intakes
create policy "Public create intake" on public.intakes
  for insert with check (true);

-- Only the owning salon can SELECT / UPDATE / DELETE its own intakes
create policy "Salon owner manage intakes" on public.intakes
  for all using (
    exists (
      select 1 from public.salons s
      where s.id = intakes.salon_id and s.owner_user_id = auth.uid()
    )
  );
```

---

### Priority 2 — Authentication & Public Demo Split
- **Salon Owners / Staff (`/login`, `/onboarding`, `/dashboard`):**
  - Add **Supabase Auth** or **Clerk** (Google Sign-In + Email Magic Link).
  - Build a 60-second `/onboarding` screen where a new salon enters its name, city, dematting fee, and claims its white-labeled URL (`/intake/your-salon-name`).
- **Keep `/demo` Unlocked (No Login):**
  - Move the current pre-seeded *Kumo Pet Atelier* Groomer Desk (*Boba, Mochi, Yuzu*) to `/demo` so prospective salon owners visiting from Google/Reddit can test the 4-language translator and signed waivers before creating an account.
- **Pet Parents (`/intake/[slug]`):**
  - **Keep 100% passwordless / zero-login** so mobile completion stays >80%.

---

### Priority 3 — Live Vision AI Keys, Rate Limiting & Notifications
1. **Enable Real Multimodal LLM in Production (GitHub → Settings → Environments → `production` → secrets; then deploy):**
   - Set `AI_PROVIDER=gemini` + `GEMINI_API_KEY=...` (or `openai` / `anthropic` — already implemented in `src/server/ai/provider.ts`!). On Cloudflare, `AI_PROVIDER` is a plain var in `wrangler.jsonc` (`vars`, change it in a commit), and the key is a GitHub Environment secret that the deploy workflow uploads as a Worker secret.
   - Verify real OCR on uploaded Canadian/US vet vaccine invoices (`/api/verify-vaccine`) and real 4-language cut-note translation (`translateCustomNotes` in `src/server/ai/provider.ts`).
2. **API Abuse & Cost Protection:**
   - Add IP rate-limiting (e.g., `@upstash/ratelimit` — 10 vision calls per IP per hour on `/api/analyze-coat`, `/api/detect-breed`, and `/api/verify-vaccine`) and payload size limits (`<= 2MB`).
3. **Transactional Email / SMS Receipts (Resend + Twilio):**
   - Email/SMS the pet parent their **Signed Salon Agreement PDF/link** upon submission.
   - Notify the salon owner when a new Prep Card arrives—highlighting urgent flags (`🔴 HIGH MATTING RISK` or `🟡 Quiet 1-on-1 Needed`).

---

### Priority 4 — SEO & AEO (Answer Engine Optimization) for Organic Acquisition

> **Update (Phase 1a, 2026-12-01):** implemented as planned in [`docs/plans/2026-12-01-seo-aeo-phase-1.md`](./plans/2026-12-01-seo-aeo-phase-1.md): locale URLs (`/zh`, `/ja`, `/ko`) with hreflang, sitemap/robots, `noindex` on `/dashboard` and `/intake/*`, JSON-LD, a generated `/llms.txt` (a route, not `public/`), and six template pages in four languages. New env vars: `NEXT_PUBLIC_SITE_URL`, `GOOGLE_SITE_VERIFICATION`, `BING_SITE_VERIFICATION`. Phase 1b items are outlined in that plan.
Because the go-to-market strategy avoids cold door-to-door sales, inbound discovery from Google Search + AI Answer Engines (ChatGPT, Perplexity, Claude, Google AI Overviews) is critical:

- [x] **Technical Metadata (`src/app/layout.tsx`, `app/sitemap.ts`, `app/robots.ts`):**
  - Allow indexing on `/`, `/waiver-generator`, and `/templates/*`; set `robots: { index: false }` on `/dashboard` and `/intake/*` client submissions.
  - Add OpenGraph social preview images.
- [x] **`public/llms.txt` + JSON-LD Schema (`SoftwareApplication` & `FAQPage`):**
  - Explicitly state in structured schema & `/llms.txt` that GroomShield provides:
    1. Free 4-language (`EN/中文/日本語/한국어`) Dog Grooming Matting & Cancellation Waiver Generator,
    2. Pre-groom photo coat/matting check & vaccine OCR, and
    3. Drop-in compatibility alongside **MoeGo, Square Appointments, Vagaro, Setmore, and Gingr**.
- [x] **Programmatic SEO Template Pages (`/templates/[slug]`):**
  - Create dedicated indexable pages targeting high-intent salon searches:
    - `/templates/doodle-matting-shave-down-waiver`
    - `/templates/senior-dog-grooming-release-form`
    - `/templates/dog-grooming-48-hour-cancellation-policy`
    - `/templates/bilingual-chinese-english-pet-grooming-waiver` (*low competition, high conversion in Vancouver, Toronto, LA, SF, NYC*).

- [ ] **Custom domain:** buy groomshield.com and migrate (owner follow-up in [`docs/plans/2026-12-02-rename-groomshield.md`](./plans/2026-12-02-rename-groomshield.md)).

---

### Priority 5 — Booking Software Plugin & Billing (Phase 2+)
- [ ] **Chrome Extension ("Calendar Overlay"):** Inject GroomShield status badges (`+45m Demat`, `Vax Verified`, `4-Lang Spec`) onto **MoeGo / Vagaro / Gingr** web calendar cards by matching client phone number.
- [ ] **Square Appointments Webhook Integration:** Listen to `booking.created` → auto-SMS `/intake/[slug]?booking_id=...` → write the completed Prep Summary back into the Square Appointment Note.
- [ ] **Stripe Subscription Billing:** Free tier (`Waiver Generator` + 15 intakes/mo) → Pro Salon tier ($49–$79 CAD/mo unlimited intakes, custom logo, SMS alerts).
