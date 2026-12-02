# Rename the product from CoatShield to GroomShield

- Status: implemented
- Date: 2026-12-02
- Task: Rename the product from "CoatShield" to "GroomShield" everywhere a visitor, search engine or AI crawler can see it, without changing the production URL or any internal identifier whose rename would cost state or risk production.

## Goal

- A salon owner, pet parent or groomer who opens any page sees **GroomShield**: in the navigation, the browser tab title, the "Powered by" line of the intake page, the marketing copy and FAQ in English, Chinese, Japanese and Korean, and the social preview image.
- Search engines and AI crawlers read **GroomShield** in `<title>`, Open Graph, JSON-LD (`Organization`, `WebSite`, `SoftwareApplication`) and `/llms.txt`. The string "CoatShield" no longer appears in any rendered page.
- Nothing else changes for anyone: the site stays at `https://coatshield.vercel.app`, saved language preference and in-progress intake drafts survive, the demo sandbox cookie still works, the database is untouched.
- A new engineer reading the README and `docs/` learns that the product is GroomShield and that `coatshield` survives only as an internal identifier.

## Context

Why: a web search for "CoatShield" / "Coat Shield" returns mostly paint, car ceramic-coating and industrial-coating products, and the name does not say "pet grooming". The owner chose GroomShield; `groomshield.com` and `groomshield.io` had no registration record (RDAP 404) and no grooming software of that name turned up. The site is new (no users to speak of, no backlinks, almost no brand search), so there is no brand equity to preserve. No trademark search has been done (Open question 1). The custom domain is not bought (Open question 2).

The brand appears in three kinds of places today (`git grep -i coatshield`, `docs/plans/` excluded):

**A. Visible brand strings (PascalCase `CoatShield`) in `src/` — all change**

| Where | What |
| :--- | :--- |
| `src/lib/seo/site.ts:4` | `SITE_NAME = "CoatShield"`; feeds the title template `%s \| ${SITE_NAME}`, `applicationName`, `og:site_name` (`src/lib/seo/metadata.ts:19-20,68`) and the three JSON-LD `name` fields (`src/lib/seo/jsonld.tsx:30,40,52`) |
| `src/lib/seo/site.ts:44` | `CONTENT_UPDATED = "2026-12-01"` (sitemap `lastModified`, template "updated" line, JSON-LD `dateModified`) |
| `src/lib/seo/metadata.ts:8-11` | `HOME_TITLE` for en / zh / ja / ko |
| `src/lib/seo/metadata.ts:47`, `src/app/opengraph-image.tsx:5` | Open Graph image alt text (two copies) |
| `src/app/opengraph-image.tsx:44,47` | Image text: monogram `C` and the word `CoatShield` |
| `src/lib/seo/llms.ts:13,17` | `/llms.txt` heading and first paragraph |
| `src/components/Navbar.tsx:81-82` | Marketing/staff nav: monogram `C` and `CoatShield` (line 31, monogram `K`, is the white-labelled salon header and stays) |
| `src/app/(default)/intake/[slug]/page.tsx:1728` | "Powered by CoatShield · White-labeled Pet Parent View" |
| `src/app/(default)/dashboard/page.tsx:110` | Server-render fallback `https://coatshield.app/intake/...` shown in the share-link input: a domain the owner does not own |
| `src/content/marketing/{en,zh,ja,ko}.ts` | 15 / 15 / 13 / 13 mentions: entity description (home meta description, JSON-LD, llms.txt), "What is …?", FAQ, footer tagline |
| `src/content/templates/copy.{en,zh,ja,ko}.ts` | 3 each (lines ~139-167): template FAQ |
| `src/lib/i18n.ts` | 12 mentions: home copy and the waiver-generator upgrade banner/CTA in four languages |
| Comments | `src/components/Navbar.tsx:25`, `src/content/marketing/types.ts:9,11`, `src/lib/breeds.ts:433`, `src/lib/seo/metadata.ts:37`, `src/lib/seo/pages.ts:3`, `src/lib/seo/site.ts:37` |

The generated waiver/agreement text (`src/lib/waiver-template.ts`) does not name the product; the only legal-flavoured mention is the FAQ answer at `src/content/marketing/en.ts:38` and its three translations ("CoatShield's templates are general information, not legal advice"), which gets a name swap only (Open question 4).

No test asserts a visible brand string today (`git grep CoatShield tests/` is empty), so no existing test changes; step 6 adds the missing guard.

**B. Internal identifiers (lowercase / uppercase `coatshield`) — all stay; see the table under Approach.**

**C. Docs and tooling prose** — `README.md`, `docs/README.md`, `docs/02`, `04`, `05`, `06`, `07`, `.env.example` comments, `.claude/agents/planner.md`, `.claude/skills/dev-loop/SKILL.md`, `scripts/review/prompt.md`.

Constraints:

- The production URL and `NEXT_PUBLIC_SITE_URL` do not change in this plan.
- `supabase/migrations/20261201000100_init_app_schema.sql` is applied to production and is immutable (the migration runner checks file content; see `tests/unit/migrate-status.test.ts`).
- `docs/plans/*` other than this file are a historical record and are not edited.
- The first block of `AGENTS.md` is rewritten by `next dev`; this plan does not touch `AGENTS.md` (it does not name the product).

Next.js 16 guides consulted: `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/01-metadata/opengraph-image.md` (the `alt`, `size`, `contentType` exports of a generated image stay as they are; only strings change). No routing, caching, proxy or config API is touched.

## Approach

A string rename driven from the one constant that already exists. `SITE_NAME` becomes `"GroomShield"`, and the SEO-layer and chrome files that hard-code the name today (`llms.ts`, the OG alt text, the OG image, the navbar, the intake footer) switch to `SITE_NAME` so the next rename is one line. Prose in the content modules (`src/content/**`, `src/lib/i18n.ts`) is a literal find-and-replace of `CoatShield` → `GroomShield`; the Latin name is kept in zh / ja / ko, and no surrounding grammar changes (the Korean particles after the name — `는`, `로`, `가` — depend on the final syllable "Shield", which is unchanged). The monogram `C` becomes `G`.

A new unit test scans `src/` and the content modules so that the old name cannot come back, and pins the list of files allowed to contain the lowercase identifier.

**Internal identifiers: keep all of them.** None is visible to a visitor or crawler, and each rename has a cost:

| Group | Where | Decision | Why |
| :--- | :--- | :--- | :--- |
| localStorage keys `coatshield-locale`, `coatshield-marketing-locale` | `src/components/LocaleProvider.tsx:22,25` | keep | Renaming drops every visitor's saved language |
| sessionStorage prefix `coatshield:` | `src/lib/use-session-state.ts:12` | keep | Renaming drops in-progress intake drafts |
| Cookie `cs_demo_sid`, seed ids `cs-101…` | `src/server/demo-session.ts:7`, seed data | keep | Do not spell the name; renaming resets demo sandboxes |
| Env var `COATSHIELD_DATA_DIR` (and `COATSHIELD_E2E_DATA_DIR`) | `src/server/config/env.ts:53`, `tests/setup.ts`, `tests/e2e/*`, `.env.example:43`, `README.md:149` | keep | A renamed var is silently ignored by existing `.env.local` files and the store falls back to another directory |
| JSON store files `coatshield-store-v3.json` / `-v2.json`, `.gitignore:48` | `src/server/repos/json/store.ts:42,44` | keep | Renaming orphans existing local/`/tmp` data and needs another legacy-file migration |
| `globalThis.__coatshield*` | `store.ts`, `postgres/client.ts`, 5 test files | keep | Pure churn across code and tests |
| Local/CI database names `coatshield`, `coatshield_test`; compose volume `coatshield-db` | `compose.yaml`, `scripts/db/docker-init.sql`, `.github/workflows/ci.yml`, `.env.example`, `tests/unit/test-database-url.test.ts`, `tests/unit/server/connection-options.test.ts` | keep | Renaming breaks every existing local Docker volume and `.env.local`; the test-URL guard is deliberately strict about the name |
| Supabase migration schema comment `'CoatShield server-only data…'` | `supabase/migrations/20261201000100_init_app_schema.sql:111` | keep | Applied migrations are immutable; the comment is visible only to database admins. Not worth a production migration |
| Postgres schema/role names | `app` schema etc. | keep | They do not contain the name |
| Temp-dir prefixes, `.coatshield-e2e-owner` marker | `tests/**` | keep | Test-only |
| `package.json` `"name": "coatshield"` (+ `package-lock.json`) | root | keep | Private, never published; matches repo, folder and Vercel project |
| Vercel project name, `coatshield.vercel.app` | Vercel | keep | Renaming the project can change the production `.vercel.app` hostname; the URL must not change before a domain is bought |
| GitHub repo `Yunkai-Xiao/coatshield`, local folder name | — | keep | Owner-only (Open question 3); README and docs links keep working |

**"Formerly CoatShield" signal: no.** No `alternateName`, no "formerly" line on the site. With no backlinks and no brand search there is nothing to carry over, and an `alternateName: "CoatShield"` would keep tying the entity to the paint/coating results that motivated the rename. The old name survives only in the hostname until the domain moves, and in one developer-facing note in the README and `docs/README.md` that explains the leftover identifiers.

**Docs: rename the living ones.** `README.md`, `docs/README.md` and the numbered docs `02`, `04`, `05`, `06`, `07` describe the product as it is today and are the first thing a collaborator (and the planner/reviewer models) read; leaving the old name would make reviewers flag every "GroomShield" in the code as a mismatch. Same reason for `.claude/agents/planner.md`, `.claude/skills/dev-loop/SKILL.md` and `scripts/review/prompt.md`. In all of them only the brand word changes; URLs, repo slugs, database names, file names and env var names stay. `docs/01` and `docs/03` do not mention the name. `docs/plans/*` are not rewritten.

Rejected alternative — rename everything including identifiers (`groomshield` database, storage keys, env var, package name) in one sweep: cleaner grep, but it loses visitors' saved state, breaks every local environment, touches ~15 test files for no visible gain, and cannot be completed anyway (the applied migration, the Vercel hostname and the repo name would still say `coatshield`).

## Steps

Work on a feature branch. If `node_modules` is missing, run `npm install` first.

1. **Site constants**
   - Files: `src/lib/seo/site.ts`
   - Change: `SITE_NAME = "GroomShield"`. `CONTENT_UPDATED = "2026-12-02"` (if implemented on a later day, use that day). In the comment above `PLATFORMS` replace `CoatShield` with `GroomShield`. Do not touch `resolveSiteUrl()`.
   - Done when: `git grep -n CoatShield src/lib/seo/site.ts` prints nothing.

2. **SEO layer: titles, alt text, llms.txt, OG image**
   - Files: `src/lib/seo/metadata.ts`, `src/lib/seo/pages.ts`, `src/lib/seo/llms.ts`, `src/app/opengraph-image.tsx`
   - Change:
     - `metadata.ts`: in the four `HOME_TITLE` strings replace the leading `CoatShield` with `GroomShield` (rest of each string unchanged). `OG_IMAGE.alt` becomes `` `${SITE_NAME} — pre-groom intake and matting waivers for pet grooming salons` ``. Comment on `absoluteTitle`: `"%s | GroomShield"`.
     - `pages.ts`: comment `"| GroomShield"`.
     - `llms.ts`: import `SITE_NAME` from `./site` (same import as `absoluteUrl`); line 13 → `` `# ${SITE_NAME}` ``; line 17 → `` `${SITE_NAME} is for boutique and Asian Fusion pet grooming salons. It is available in English, Simplified Chinese, Japanese and Korean.` ``.
     - `opengraph-image.tsx`: import `SITE_NAME` from `@/lib/seo/site`; `alt` → the same template string as `OG_IMAGE.alt`; the monogram `C` → `G`; the 64px word → `{SITE_NAME}`. Keep `size`, `contentType`, colours and layout.
   - Done when: `git grep -n CoatShield src/lib/seo src/app/opengraph-image.tsx` prints nothing and `npm run typecheck` passes.

3. **UI chrome**
   - Files: `src/components/Navbar.tsx`, `src/app/(default)/intake/[slug]/page.tsx`, `src/app/(default)/dashboard/page.tsx`
   - Change:
     - `Navbar.tsx`: import `SITE_NAME` from `@/lib/seo/site`; line 81 monogram `C` → `G`; line 82 → `<span className="brand-name">{SITE_NAME}</span>`; comment at line 25 → `GroomShield's`. Leave the salon header (monogram `K`, "Kumo Pet Atelier") alone.
     - Intake page line 1728: import `SITE_NAME` from `@/lib/seo/site` and render `Powered by {SITE_NAME} · White-labeled Pet Parent View`.
     - Dashboard page line 110: import `absoluteUrl` from `@/lib/seo/site` and return `absoluteUrl(`/intake/${salon?.slug || "kumo-atelier"}`)` in the `typeof window === "undefined"` branch. The browser branch (`window.location.origin`) is unchanged. This removes the unowned `coatshield.app` host and does not introduce another one.
   - Done when: `git grep -n -i "coatshield" "src/components/Navbar.tsx" "src/app/(default)"` prints nothing; `npm run lint` passes (these files may import `@/lib/seo/site`, as `src/app/(default)/layout.tsx` already does).

4. **Marketing, template and UI copy in four languages**
   - Files: `src/content/marketing/en.ts`, `zh.ts`, `ja.ts`, `ko.ts`, `types.ts`; `src/content/templates/copy.en.ts`, `copy.zh.ts`, `copy.ja.ts`, `copy.ko.ts`; `src/lib/i18n.ts`; `src/lib/breeds.ts` (comment)
   - Change: replace every `CoatShield` with `GroomShield`, case-sensitive, whole files. Nothing else: no rewording, no spacing changes around the name (zh keeps its spaces, ja/ko keep the attached particles), `Matting Shield` / `Signed Shield` feature phrases stay, `REVIEW_STATUS` stays as is.
   - Done when: `git grep -c GroomShield src/content src/lib/i18n.ts` shows 15 / 15 / 13 / 13 for marketing en / zh / ja / ko, 2 for `types.ts`, 3 for each template copy file and 12 for `i18n.ts`; `git grep -n CoatShield src/content src/lib/i18n.ts src/lib/breeds.ts` prints nothing.

5. **Sweep `src/`**
   - Files: any remaining file under `src/`
   - Change: run `git grep -n -i "coat[ _-]\?shield" src`. The only remaining hits must be the kept identifiers in exactly these five files: `src/components/LocaleProvider.tsx`, `src/lib/use-session-state.ts`, `src/server/config/env.ts`, `src/server/repos/json/store.ts`, `src/server/repos/postgres/client.ts`. Fix anything else as in steps 1-4.
   - Done when: the grep output matches that list.

6. **Guard test**
   - Files: new `tests/unit/seo/brand.test.ts`
   - Change: Vitest, node environment, no mocks. Four tests:
     1. `SITE_NAME` equals `"GroomShield"`.
     2. `buildLlmsTxt()` (from `@/lib/seo/llms`) starts with `"# GroomShield\n"` and does not match `/Coat ?Shield/` (case-sensitive, because the site URL inside it legitimately contains `coatshield.vercel.app`).
     3. `JSON.stringify` of each of `MARKETING` (`@/content/marketing`), `UI` (`@/lib/i18n`), `HOME_TITLE` (`@/lib/seo/metadata`), `GENERATOR_TITLE` (`@/lib/seo/pages`) and of `getTemplateCopy(locale, slug)` for every `MARKETING_LOCALES` × `TEMPLATE_SLUGS` does not match `/coat[\s_-]?shield/i`; and `MARKETING[locale].entityDescription` contains `"GroomShield"` for all four locales.
     4. Source scan: read every file under `src/` recursively with `node:fs` (paths relative to `process.cwd()`, normalised to `/`). No file matches `/Coat ?Shield/` (case-sensitive). The set of files matching `/coatshield/i` equals exactly the five files listed in step 5 (compare sorted arrays, so removing an identifier later also forces this list to be updated).
   - Done when: `npx vitest run tests/unit/seo/brand.test.ts` passes; temporarily putting `CoatShield` back in `src/components/Navbar.tsx` makes test 4 fail (then revert).

7. **README, env example, living docs**
   - Files: `README.md`, `.env.example`, `docs/README.md`, `docs/02-industry-glossary-en-zh.md`, `docs/04-software-adoption-vancouver-vs-north-america.md`, `docs/05-product-strategy-and-starter-evaluation.md`, `docs/06-product-architecture-integration-and-deployment.md`, `docs/07-handoff-roadmap-and-next-steps.md`
   - Change:
     - In all of them replace the brand word `CoatShield` with `GroomShield` (case-sensitive). Do **not** change lowercase `coatshield` in URLs (`coatshield.vercel.app`), the repo slug (`Yunkai-Xiao/coatshield`), database names, store file names, or `COATSHIELD_DATA_DIR`.
     - `README.md` line 1 becomes `# GroomShield — AI Pre-Groom Intake, Breed Selector & Matting Shield`. Directly under the "Live Production App" line add: `> **Naming:** the product was renamed from CoatShield to GroomShield on 2026-12-02. The repository, Vercel project, production hostname, database names, the `COATSHIELD_DATA_DIR` variable and browser storage keys keep the old `coatshield` identifier on purpose; see [`docs/plans/2026-12-02-rename-groomshield.md`](docs/plans/2026-12-02-rename-groomshield.md).`
     - `docs/README.md`: same note (relative link `./plans/2026-12-02-rename-groomshield.md`) after the first paragraph.
     - `docs/05` line 12: the example link `coatshield.app/intake/salon-name` → `coatshield.vercel.app/intake/salon-name` (the first host is not owned).
     - `docs/07`: under "Priority 4 — SEO & AEO" add one unchecked item: `- [ ] **Custom domain:** buy groomshield.com and migrate (owner follow-up in docs/plans/2026-12-02-rename-groomshield.md).`
     - `.env.example` lines 1 and 3: comments say `GroomShield`. Lines 21-43 unchanged.
   - Done when: `git grep -n "CoatShield" -- README.md .env.example docs ":!docs/plans"` prints only the two "renamed from CoatShield" notes.

8. **Agent and reviewer prompts**
   - Files: `.claude/agents/planner.md` (lines 3, 8), `.claude/skills/dev-loop/SKILL.md` (lines 3, 6), `scripts/review/prompt.md` (line 1)
   - Change: `CoatShield` → `GroomShield`. Nothing else.
   - Done when: `git grep -n CoatShield .claude scripts` prints nothing.

9. **Full check and built-page verification**
   - Run the commands in **Verification**. Fix anything that fails before requesting review.
   - Done when: every item in **Verification** holds.

### Owner follow-up (not implementation steps)

**After this change is merged**

1. Deploy as usual (`npx vercel --prod` from a clean `main` after `npm run check` and `npm run test:e2e`). No env var changes.
2. Google Search Console (existing `coatshield.vercel.app` property): URL Inspection → "Request indexing" for `/`, `/zh`, `/ja`, `/ko`; resubmit `/sitemap.xml`. No "Change of address" yet: the address has not changed. Titles in results update when Google recrawls.
3. Trademark check for "GroomShield" (Open question 1) before buying the domain or printing anything.

**When `groomshield.com` is bought** (reuses the draft in `docs/plans/2026-12-01-seo-aeo-phase-1.md`, "Owner actions" item 5)

1. Vercel → Project → Domains: add `groomshield.com` (and `www.groomshield.com` redirecting to the apex). Set DNS as Vercel instructs and wait for the certificate.
2. Make `groomshield.com` the primary production domain and set `coatshield.vercel.app` to redirect to it with a permanent redirect (Vercel shows 308; search engines treat it like 301). Keep the redirect indefinitely.
3. Vercel → Environment Variables (Production): `NEXT_PUBLIC_SITE_URL=https://groomshield.com`, then redeploy. This one variable moves canonical URLs, hreflang, sitemap, `robots.txt`, JSON-LD `url`/`@id` and `/llms.txt` (all derive from `SITE_URL` in `src/lib/seo/site.ts`). No code change is needed.
4. Check: `curl -sI https://coatshield.vercel.app/zh` returns a permanent redirect to `https://groomshield.com/zh`; `curl -s https://groomshield.com/sitemap.xml` and `/robots.txt` list only `groomshield.com` URLs; view source of `/` shows the new canonical.
5. Google Search Console: add a property for `https://groomshield.com` (the existing `GOOGLE_SITE_VERIFICATION` token works for a URL-prefix property owned by the same account; if Google issues a new token, update the variable and redeploy), submit `/sitemap.xml`, then in the **old** property use Settings → "Change of address" to the new property. Keep both properties.
6. Bing Webmaster Tools (not set up yet): add `https://groomshield.com` directly (or import from Search Console), put the `msvalidate.01` token in `BING_SITE_VERIFICATION`, redeploy, verify, submit the sitemap. There is no old Bing property to move.
7. Then, optionally and in a separate change: update the production URLs in `README.md` and `docs/`, and decide on renaming the Vercel project and GitHub repo (Open question 3). Existing visitors' saved language and drafts are stored per origin, so they reset once at the domain move regardless of key names.

## Data, API & i18n changes

- No type, schema, API route, DTO, storage, cookie, database or env var changes.
- `SITE_NAME` value changes; `CONTENT_UPDATED` → `2026-12-02`.
- i18n: no new keys. Existing strings in en / zh / ja / ko change only by the brand word (`src/content/marketing/*`, `src/content/templates/copy.*`, `src/lib/i18n.ts`, `HOME_TITLE`). The Latin spelling `GroomShield` is used in all four languages. The zh / ja / ko copy keeps its existing native-review status.
- New test file `tests/unit/seo/brand.test.ts`.

## Security & privacy

- No change to tenant isolation, auth, validation or PII handling; no new input reaches any page.
- Storage keys, the demo cookie and the data directory variable are deliberately unchanged, so no visitor state is lost or re-keyed and no stale data is left behind under old names.
- The dashboard share-link fallback stops rendering `coatshield.app`, a domain the owner does not control (anyone could register it and receive scans of a QR code generated from it).
- No secrets involved. The applied Supabase migration is not edited.

## Verification

- `npm run check` passes (lint, typecheck, Vitest including the new `tests/unit/seo/brand.test.ts`, build, bundle check). `npm run test:e2e` passes.
- Grep, visible name gone from the app: `git grep -n "CoatShield" -- src tests scripts .claude .env.example` prints nothing.
- Grep, kept identifiers only: `git grep -n -i "coatshield" -- src` lists hits only in
  `src/components/LocaleProvider.tsx` (`coatshield-locale`, `coatshield-marketing-locale`),
  `src/lib/use-session-state.ts` (`coatshield:`),
  `src/server/config/env.ts` (`COATSHIELD_DATA_DIR`),
  `src/server/repos/json/store.ts` (`coatshield-store-v3.json`, `coatshield-store-v2.json`, `__coatshieldStore`, `__coatshieldLegacyRemoved`, `__coatshieldWriteFailed`),
  `src/server/repos/postgres/client.ts` (`__coatshieldSql`).
- Grep, docs: `git grep -n "CoatShield" -- . ":!docs/plans" ":!supabase"` prints only the two naming notes (README, `docs/README.md`); `git diff --stat` shows no file under `docs/plans/` other than this plan, and no change to `supabase/`, `compose.yaml`, `scripts/db/`, `.github/`, `package.json`, `package-lock.json`, `.gitignore`.
- Built pages: `npm run build && npm run start`, then for each of `/`, `/zh`, `/ja`, `/ko`, `/templates/dog-grooming-matting-waiver`, with `curl -s http://localhost:3000<path>`:
  - `<title>` contains `GroomShield` (home pages: starts with `GroomShield — `; template page: ends with `| GroomShield`).
  - The element `id="nav-brand"` contains `G` and `GroomShield`; on `/`, `/zh`, `/ja`, `/ko` the "What is GroomShield?" heading (`GroomShield 是什么？`, `GroomShieldとは？`, `GroomShield는 무엇인가요?`) is present.
  - `og:site_name` is `GroomShield`; `og:title` and `og:image:alt` contain `GroomShield`; the meta description on home pages contains `GroomShield`.
  - JSON-LD: every `"name"` of `Organization`, `WebSite` and `SoftwareApplication` is `"GroomShield"`; `dateModified` (template page) is `2026-12-02`.
  - `curl -s <page> | grep -c "CoatShield"` is `0` for all five pages.
- `curl -s http://localhost:3000/llms.txt`: first line `# GroomShield`; no `CoatShield`.
- `curl -s http://localhost:3000/sitemap.xml`: `lastmod` is `2026-12-02`.
- Open `http://localhost:3000/opengraph-image` in a browser: monogram `G`, word `GroomShield`, nothing clipped.
- Manual: `/intake/kumo-atelier` footer reads "Powered by GroomShield · White-labeled Pet Parent View" and the header is still the salon's; `/dashboard` → settings/share section shows a share link on the current origin and the QR code renders; switch language to 中文, reload, the language is remembered (storage key unchanged).

## Out of scope

- Buying a domain, changing `NEXT_PUBLIC_SITE_URL`, the Vercel primary domain or the production URL.
- Renaming the Vercel project, GitHub repo, local folder, `package.json` name, databases, the applied migration, env vars, storage keys, cookies, store files or test temp prefixes.
- A new logo or `src/app/favicon.ico` (unchanged since the first commit; a lettered or drawn mark needs an asset from the owner).
- Rewording any copy beyond the brand word; native-speaker review of zh / ja / ko.
- Editing historical plans in `docs/plans/`.
- Trademark clearance and Bing Webmaster setup.

## Open questions

1. **Trademark (legal, owner):** no trademark search has been done for "GroomShield" (USPTO, CIPO for Canada). Default: proceed with the rename now; the owner checks before buying the domain or spending on the brand. Not a blocker.
2. **Domain purchase (money, owner):** `groomshield.com` is not bought. Default: stay on `coatshield.vercel.app`; follow the "When groomshield.com is bought" steps afterwards. A free `groomshield.vercel.app` alias is possible but would mean two address migrations, so the default is to skip it.
3. **Repo / Vercel project / folder rename (scope, owner):** default: keep `coatshield` for all three. Revisit only together with the domain move, because renaming the Vercel project can change the production `.vercel.app` hostname.
4. **Legal wording:** the FAQ sentence "…'s templates are general information, not legal advice; have them reviewed locally." (and its zh / ja / ko versions) gets the name swapped and no other change. Default: accept the swap as-is.
5. **No "formerly CoatShield" signal on the site** (no JSON-LD `alternateName`). Default: none, for the reasons under Approach. If the owner wants one later it is a one-line addition in `organizationLd()`.

## Deviations

1. **`CONTENT_UPDATED` stays `2026-12-01`.** The machine date on the implementation day is 2026-12-01, which already equals the constant; setting `2026-12-02` would put a future `lastmod` / `dateModified` in the sitemap and JSON-LD. The README / `docs/README.md` naming notes also say 2026-12-01. The plan file keeps its `2026-12-02` name so the links stay stable.
2. **Guard test comment** names the plan file; otherwise as planned.
3. **Rebased onto `main` after Phase 4a-1 (PR #6) landed.** Phase 4a-1 turned `/dashboard` into a sign-in gate and moved the old dashboard to `/demo`. The rebase therefore keeps `main`'s `/dashboard` and applies the `coatshield.app` → `absoluteUrl(...)` fix in `src/app/(default)/demo/page.tsx` instead. The new Supabase sign-in email templates (`supabase/templates/{confirm-signup,magic-link}.html` and the subject in `supabase/templates/README.md`) say GroomShield too; whoever pastes them into the Supabase dashboard uses these renamed copies.

Verification done (implementer): `npm run check` passed (lint 0 errors / 10 pre-existing `<img>` warnings, typecheck, 415 tests incl. the new `tests/unit/seo/brand.test.ts`, build, bundle check). The guard test fails when `CoatShield` is put back into `src/components/Navbar.tsx`. `next start` + curl: `/`, `/zh`, `/ja`, `/ko`, `/templates/dog-grooming-matting-waiver` contain 0 `CoatShield`; titles, `og:site_name`, `og:image:alt`, Organization / WebSite / SoftwareApplication names all `GroomShield`; "What is" headings present in four languages; `/llms.txt` starts `# GroomShield`; intake footer renders "Powered by GroomShield"; `/dashboard` HTML has no `coatshield`; `/opengraph-image` renders monogram G + GroomShield (inspected). Not run: `npm run test:e2e`; in-browser language-persistence and dashboard QR check.

## Review log

### Round 1 (codex: REQUEST_CHANGES, agy: APPROVE_WITH_NITS)

Codex diffed against a stale local `main` (5be0861e63), so its first three findings are in code from earlier merged work that this branch does not touch.

| # | Source | Sev | Finding | Decision | Reason / evidence |
| - | ------ | --- | ------- | -------- | ----------------- |
| 1 | codex | P1 | `sslOption()` returns `undefined` for an empty `sslrootcert=`, so the driver may connect without TLS (`src/server/repos/postgres/connection-options.ts:31`) | Defer | Confirmed in code (`params.has` is true for an empty value). Not in this diff; follow-up: treat a blank value as absent, add a test |
| 2 | codex | P1 | Signed waiver stores no copy/version of the terms; dashboard regenerates them from current salon settings (`src/server/services/intakes.ts:104`, dashboard `:765`) | Defer | Confirmed: the `waiver` record has only signer, timestamp, signature and acceptance flags. Not in this diff; product/legal follow-up (snapshot agreement text at submission) |
| 3 | codex | P1 | Client-sent vaccine dates are attributed to the live provider and can show "Verified" without a document read (`src/server/services/intakes.ts:62`) | Defer | Confirmed: `vaccineProvider` is `ai.activeProvider()` unless the client sends `"demo"`. Not in this diff; follow-up |
| 4 | codex | P2 | Template `og:title` lacks the brand; plan verification expects `GroomShield` in `og:title` | Fix | `buildMetadata()` now sets `openGraph.title` to `"<title> \| GroomShield"` unless `absoluteTitle` (home titles already start with the name). Built `/templates/dog-grooming-matting-waiver` shows `… (Free Template) \| GroomShield`; home unchanged. New unit test |
| 5 | codex | P2 | Intake footer "Powered by … · White-labeled Pet Parent View" is English in all locales | Defer | True, but pre-existing (the line was English before the rename; only the name changed). Translating needs four new strings and native review: follow-up |
| 6 | codex | P3 | Guard-test comment contains the old name, so the plan's `git grep CoatShield -- tests` check fails once tracked | Fix | Comment reworded; `git grep -n CoatShield -- src tests scripts .claude .env.example` prints nothing |
| 7 | agy | P3 | Identifier scan uses `/coatshield/i`, missing `coat shield` / `coat-shield` variants | Fix | Scan now uses `OLD_NAME_ANY_CASE`; the allowlisted five files still match exactly |

After fixes: `npm run check` passed (416 tests). No round 2: no P0/P1 was fixed and the fixes are a few lines.
