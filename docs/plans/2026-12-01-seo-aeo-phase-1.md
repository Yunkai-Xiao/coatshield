# Phase 1: SEO & AEO (answer-engine optimisation)

- Status: implemented (Phase 1a, 2026-12-01; checkpoint + final independent review, see Review log). Phase 1b outlined below.
- Date: 2026-12-01
- Owner decisions: launch on `coatshield.vercel.app` (Open question 5 default); allow all crawlers including training bots (Open question 9 default). Other open questions: defaults stand.
- Review checkpoints: independent review after step 6 (routing restructure) and again after step 16.
- Task: Make CoatShield discoverable through Google/Bing and AI answer engines (ChatGPT search, Perplexity, Google AI Overviews, Claude) in English, Chinese, Japanese and Korean: indexable locale URLs, technical SEO, structured data, `llms.txt`, and programmatic waiver-template pages. No database, no auth.

## Goal

**Salon owner (searcher).** Someone who searches "dog grooming matting waiver template", "宠物美容免责协议 模板", "トリミング 同意書 テンプレート" or "애견미용 동의서 양식", or asks an AI assistant the same thing, can land on a CoatShield page written in their language that answers the question in the first paragraph, shows a ready-to-copy template, and leads to the free generator and the intake demo.

**AI answer engine.** A crawler that does not run JavaScript gets the full marketing text, a consistent one-sentence description of what CoatShield is, question-shaped headings with quotable answers, JSON-LD, and `/llms.txt`.

**Pet parent / groomer.** Nothing changes: `/intake/*` and `/dashboard` behave exactly as today (client-side language switcher, same URLs) and are kept out of search indexes.

The work is split (see "Scope split" in Approach):

- **Phase 1a (this plan, full detail, about 6.5 working days):** 36 indexable URLs (home, waiver generator, templates index, 6 templates; each in 4 languages) with hreflang, canonicals, sitemap, robots, JSON-LD, `llms.txt`, one OG image, verification tags, performance guardrails.
- **Phase 1b (outline only):** more template/platform/glossary pages, `llms-full.txt`, per-page OG images, Traditional Chinese, analytics.

## Context

What exists today:

- `src/app/layout.tsx:21-25` — one static `metadata` export (title + description). No `metadataBase`, canonical, Open Graph, robots, or verification. `src/app/layout.tsx:33` hard-codes `<html lang="en">`.
- `src/app/layout.tsx:48-49` — footer text is hard-coded English.
- `src/components/LocaleProvider.tsx:35-46` — locale is `localStorage` state read through `useSyncExternalStore`; the server snapshot is always `"en"`. Crawlers therefore only ever see English, at one URL per page. There are no locale URLs.
- `src/app/page.tsx:1` and `src/app/waiver-generator/page.tsx:1` are `"use client"` pages. They are still server-rendered (English HTML is in the response), but they cannot export `metadata`, and all copy comes from the client `useLocale()` context.
- `src/components/Navbar.tsx:9-17` — switcher calls `setLocale`; `/intake/*` gets a white-label header (`Navbar.tsx:19-50`). This must keep working unchanged.
- `src/lib/waiver-template.ts:42` — `generateSalonWaiverDocument(params)` returns a plain-text agreement per locale. Structure in every locale: title line, intro paragraph, then numbered sections separated by a blank line: `1.` matting (always; `threeStrike` adds a bullet), `2.` cancellation (always; `latePickup` adds a bullet), `3.` senior (if `seniorClause`), `4.` double coat (if `doubleCoat`), optional signature footer.
- `src/app/waiver-generator/page.tsx:9-176` has its **own** inline `generatePolicyDocument` whose wording differs slightly from `src/lib/waiver-template.ts`. This plan does not unify them (see Open questions 8).
- TF.js is only reached through `src/lib/vision-breed-detector.ts:40-45` (dynamic `import()`), imported only by `src/app/intake/[slug]/page.tsx:25`. Marketing pages do not load it today; this plan adds a guard so that stays true.
- `public/images/{boba,mochi,yuzu}.jpg` are 690–795 KB each and are used as the home hero / cards with plain `<img>` (`src/app/page.tsx:110-113`, `:187`); `next.config.ts` sets `images.unoptimized: true`. The hero image is the LCP element.
- Platform names are inconsistent: `src/lib/i18n.ts:283` says "MoeGo, Gingr, Square, Setmore", `src/app/layout.tsx:25` says "MoeGo, Gingr, and Square", README says "MoeGo, Square Appointments, Vagaro, or Setmore".
- `next.config.ts` has no `cacheComponents`, so the "previous model" route segment config (`dynamicParams`, `dynamic = 'force-static'`) applies.
- `docs/07-handoff-roadmap-and-next-steps.md:168-184` (Priority 4) is the starting checklist. Differences from it in this plan: `/dashboard` and `/intake/*` are noindexed by meta tag and header rather than blocked in robots.txt; `llms.txt` is a generated route, not a file in `public/`; the template slugs are regrouped by clause to avoid near-duplicate pages; the doodle-specific page moves to 1b.
- `docs/plans/2026-12-01-product-roadmap.md` did not exist when this plan was written. It may move the app to `apps/web` and add a database. Nothing here reads files by path at runtime, uses a database, or needs auth, so the new folders move as-is.

Next.js 16 guides consulted (all under `node_modules/next/dist/docs/01-app/`):

- `02-guides/internationalization.md` (sub-path routing, `app/[lang]`, `generateStaticParams` in the root layout, `LayoutProps`/`PageProps` helpers)
- `03-api-reference/03-file-conventions/layout.md` (multiple root layouts; full page load when navigating across them; root layout under a dynamic segment)
- `03-api-reference/03-file-conventions/route-groups.md` (multiple root layouts via groups; home route must live in a group)
- `03-api-reference/04-functions/next-root-params.md` (read, not used: locale is passed as a prop so the views also work under the non-parameterised root layout)
- `03-api-reference/04-functions/generate-metadata.md` (`metadataBase`, `title.template`, `alternates`, `robots`, `verification`, shallow merging of `openGraph`, streaming metadata)
- `03-api-reference/04-functions/generate-static-params.md` and `03-api-reference/03-file-conventions/02-route-segment-config/dynamicParams.md`
- `03-api-reference/03-file-conventions/01-metadata/sitemap.md` (localized sitemap `alternates.languages`), `robots.md`, `opengraph-image.md`
- `02-guides/json-ld.md` (native `<script type="application/ld+json">`, escape `<`)
- `03-api-reference/03-file-conventions/not-found.md` (`global-not-found` is experimental; not used)
- `01-getting-started/16-proxy.md` (Middleware is now Proxy; **not used** in this plan)
- `02-guides/caching-without-cache-components.md` (`dynamic = 'force-static'` for a GET route handler; GET handlers are dynamic by default since v15 per `03-file-conventions/route.md`)
- `03-api-reference/05-config/01-next-config-js/headers.md`, `redirects.md`

## Approach

### 1. Locale URLs: English unprefixed, `/zh`, `/ja`, `/ko` prefixed, marketing pages only

Two root layouts:

```
src/app/
  (default)/            root layout A, <html lang="en">
    layout.tsx
    page.tsx                         /
    waiver-generator/page.tsx        /waiver-generator
    templates/page.tsx               /templates
    templates/[slug]/page.tsx        /templates/<slug>
    dashboard/…                      /dashboard          (moved, unchanged, noindex)
    intake/[slug]/…                  /intake/<slug>      (moved, unchanged, noindex)
  [lang]/               root layout B, <html lang> from the URL; lang ∈ {zh, ja, ko} only
    layout.tsx
    page.tsx                         /zh  /ja  /ko
    waiver-generator/page.tsx
    templates/page.tsx
    templates/[slug]/page.tsx
  api/…                 unchanged
  sitemap.ts  robots.ts  opengraph-image.tsx  llms.txt/route.ts  favicon.ico
```

- Existing URLs keep working and keep their English content, so nothing already linked or indexed moves.
- `[lang]` exports `generateStaticParams` → `zh`, `ja`, `ko` and `dynamicParams = false`, so any other first segment is a 404 and every locale page is prerendered. `/en` and `/en/*` redirect permanently to the unprefixed URL.
- Each page is a thin wrapper in both trees that renders a shared **server** view from `src/components/marketing/` with a `locale` prop. Copy comes from server-only content modules, not from the client context.
- `hreflang` values: `en`, `zh-Hans` (the existing Chinese copy is Simplified), `ja`, `ko`, plus `x-default` → English. Every page is self-canonical and lists all five alternates, both in `<head>` and in the sitemap.
- **Coexistence with the client switcher.** `LocaleProvider` gains a "route locale": on a marketing path the locale comes from the URL (so server HTML, navbar and the generator widget all agree); on `/intake/*` and `/dashboard` it comes from `localStorage` exactly as today. On marketing pages the switcher buttons become links to the same page in the other language and also store the choice, so the intake demo opens in the language the visitor was reading. No automatic redirect by `Accept-Language` or stored locale (crawlers must be able to fetch every language from any location, and a redirect would need Proxy on every request).

Rejected alternative: a single `app/[lang]` root for all four languages with a Proxy that rewrites unprefixed URLs to `/en`. It puts Proxy in front of every request, forces `/dashboard` and `/intake` either under `[lang]` or into matcher exclusions, and changes far more files, for no SEO gain over unprefixed English.

Rejected alternative: keep one URL per page and vary language by `Accept-Language`. Search engines index one language per URL; this would leave zh/ja/ko unindexed.

Known cost: switching language, or going from `/zh/...` to `/dashboard`, crosses root layouts and is a full page load (documented in `layout.md`). Acceptable for marketing pages.

### 2. Technical SEO

One helper, `buildMetadata()`, produces title, description, canonical, hreflang alternates, Open Graph, Twitter card and robots for every page, so pages cannot forget a field (`openGraph` is merged shallowly, so each page must return the whole object). The site URL comes from `NEXT_PUBLIC_SITE_URL`, falling back to Vercel's `VERCEL_PROJECT_PRODUCTION_URL`, then `http://localhost:3000`. Non-production Vercel deployments emit `noindex` and a disallow-all robots.txt.

`/dashboard` and `/intake/*` get `noindex, nofollow` through a server `layout.tsx` in each segment plus an `X-Robots-Tag` header. They are **not** disallowed in robots.txt: a crawler that is blocked from fetching a page never sees its `noindex`, and the URL can still be indexed from links. `/api/*` is disallowed in robots.txt and also gets the header.

### 3. AEO

- One canonical entity description and one canonical platform list live in `src/lib/seo/site.ts` and are reused by the home page, JSON-LD and `llms.txt`.
- Home, generator and every template page get a visible FAQ whose text is identical to its `FAQPage` JSON-LD.
- JSON-LD: `Organization`, `WebSite`, `SoftwareApplication` (home); `WebApplication` + `HowTo` + `FAQPage` (generator; the HowTo describes the real four steps of the tool); `BreadcrumbList` + `WebPage` + `FAQPage` (templates). No `aggregateRating`, `review`, customer counts, or prices other than the free generator. Google no longer shows HowTo rich results and limits FAQ rich results; the markup is for machine understanding, not for a rich-result promise.
- `/llms.txt` is generated from the same content modules by a static route handler so it uses the correct absolute URLs and cannot drift.

### 4. Template pages

Six slugs, one per clause or bundle, so the pages do not duplicate each other. The template text is produced at build time by `generateSalonWaiverDocument` with placeholder values; a small splitter extracts single clauses. Same English slug in every locale (simple hreflang mapping).

### 5. Scope split

| | Phase 1a (this plan) | Phase 1b (outline at the end) |
| :-- | :-- | :-- |
| Routing | 4-locale marketing URLs, hreflang | Traditional Chinese (`zh-Hant`) |
| Pages | home, generator, templates index, 6 templates | doodle/breed pages, `/works-with/[platform]`, glossary from `docs/02`, more policies |
| AEO | `llms.txt`, JSON-LD, FAQs | `llms-full.txt`, Markdown twins of template pages |
| Images | one Latin-text OG image, compressed hero | per-page / per-locale OG images with CJK fonts |
| Measurement | verification meta tags, manual checks | analytics, Speed Insights, query-driven copy iteration |

1a alone already gives: every marketing page indexable in four languages with correct hreflang; private routes out of the index; structured data and `llms.txt`; 24 template landing pages targeting the highest-intent queries.

## Steps

All paths are relative to the repo root. "Locale" means the existing `Locale` type (`src/lib/types.ts:1`).

0. **Pre-flight**
   - Files: none.
   - Change: if `node_modules/` is missing run `npm install`. Create a feature branch. Run `npm run lint` and `npm run build` and keep the route table printed by the build for comparison.
   - Done when: both commands pass on the untouched tree.

1. **SEO core modules**
   - Files: new `src/lib/seo/site.ts`, new `src/lib/seo/locales.ts`, `.env.example`.
   - Change, `site.ts` (no `"use client"`, no Node-only imports):
     - `SITE_NAME = "CoatShield"`.
     - `SITE_URL`: `process.env.NEXT_PUBLIC_SITE_URL`, else `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` when that variable is set, else `http://localhost:3000`; strip any trailing slash.
     - `IS_INDEXABLE_DEPLOYMENT`: `true` when `process.env.VERCEL_ENV` is unset or equals `"production"`, otherwise `false`.
     - `absoluteUrl(path: string): string` → `SITE_URL + path`, with `"/"` giving `SITE_URL` exactly.
     - `PLATFORMS = ["MoeGo", "Square Appointments", "Vagaro", "Gingr", "Setmore"] as const` (the single source for platform names in all new copy).
     - `CONTENT_UPDATED = "2026-12-01"` (ISO date string; used for `lastModified` / `dateModified`; bump by hand when copy changes).
   - Change, `locales.ts`:
     - `MARKETING_LOCALES: Locale[] = ["en","zh","ja","ko"]`, `PREFIXED_LOCALES = ["zh","ja","ko"] as const`, `isPrefixedLocale(v: string): v is "zh"|"ja"|"ko"`.
     - `HREFLANG: Record<Locale,string> = { en:"en", zh:"zh-Hans", ja:"ja", ko:"ko" }`; `HTML_LANG` with the same values; `OG_LOCALE = { en:"en_US", zh:"zh_CN", ja:"ja_JP", ko:"ko_KR" }`.
     - `localizedPath(locale, path)`: `path` is an unprefixed marketing path starting with `/`. Returns `path` for `en`; for others `/${locale}` when `path === "/"`, else `/${locale}${path}`.
     - `stripLocalePrefix(pathname)`: removes a leading `/zh`, `/ja` or `/ko` segment; returns `"/"` if nothing is left.
     - `isMarketingPath(unprefixedPath)`: true for `/`, `/waiver-generator`, `/templates`, and anything starting with `/templates/`.
     - `routeLocaleFromPathname(pathname): Locale | null`: the prefixed locale if the first segment is one; else `"en"` if `isMarketingPath(pathname)`; else `null`.
     - `languageAlternates(path): Record<string,string>`: `{ en, "zh-Hans", ja, ko, "x-default" }` → `localizedPath(...)` values (relative; `x-default` equals the English path).
   - Change, `.env.example`: append a commented "SEO" block documenting `NEXT_PUBLIC_SITE_URL` (example `https://coatshield.vercel.app`), `GOOGLE_SITE_VERIFICATION`, `BING_SITE_VERIFICATION` (all optional).
   - Done when: `npm run lint` passes; `localizedPath("zh","/")` is `/zh`, `localizedPath("ja","/templates/x")` is `/ja/templates/x`, `routeLocaleFromPathname("/dashboard")` is `null`, `routeLocaleFromPathname("/ko/templates")` is `"ko"` (check by reading the code or a throwaway `node -e`; the repo has no test runner and this plan does not add one).

2. **Move the existing app under the `(default)` root layout**
   - Files: `src/app/layout.tsx` → `src/app/(default)/layout.tsx`; `src/app/page.tsx` → `src/app/(default)/page.tsx`; `src/app/page.module.css` → `src/app/(default)/page.module.css` (delete instead if `grep -r "page.module" src` shows it is unused); `src/app/dashboard/` → `src/app/(default)/dashboard/`; `src/app/intake/` → `src/app/(default)/intake/`; `src/app/waiver-generator/` → `src/app/(default)/waiver-generator/`; new `src/lib/fonts.ts`; new `src/components/SiteFooter.tsx`. `src/app/api/`, `src/app/globals.css`, `src/app/favicon.ico` stay where they are.
   - Change:
     - Use `git mv` so history follows.
     - `src/lib/fonts.ts`: move the two `next/font/google` calls (`layout.tsx:7-19`) here unchanged and export `cormorant`, `jakarta`, and `fontClassName = \`${cormorant.variable} ${jakarta.variable}\``.
     - `SiteFooter.tsx`: a **server** component `SiteFooter({ locale }: { locale: Locale })` rendering the current footer markup (`layout.tsx:38-51`). For now it renders the existing two English strings for every locale; step 8 localises it.
     - `(default)/layout.tsx`: import `../globals.css`, `fontClassName`, `LocaleProvider`, `Navbar`, `SiteFooter`; body is `<LocaleProvider><Navbar /><main>{children}</main><SiteFooter locale="en" /></LocaleProvider>`. Keep the existing `metadata` export for now.
   - Done when: `npm run build` passes and its route table lists the same URLs as step 0 (`/`, `/dashboard`, `/intake/[slug]`, `/waiver-generator`, the six API routes); a manual pass through `/`, `/intake/kumo-atelier`, `/dashboard`, `/waiver-generator` shows no visual or behavioural difference.

3. **Route-aware locale in `LocaleProvider` and `Navbar`**
   - Files: `src/components/LocaleProvider.tsx`, `src/components/Navbar.tsx`, `src/lib/i18n.ts`.
   - Change, `LocaleProvider.tsx`:
     - Call `usePathname()` and compute `routeLocale = routeLocaleFromPathname(pathname)`.
     - Keep the `useSyncExternalStore` code as is; name its result `storedLocale`.
     - Context `locale` becomes `routeLocale ?? storedLocale`; `t` follows it. `setLocale` is unchanged (writes `localStorage`, notifies listeners).
     - Add one `useEffect` keyed on `routeLocale`: if `routeLocale` is not null **and** `window.localStorage.getItem("coatshield-locale") === null`, write `routeLocale` to `localStorage` (inside `try/catch`; do not call React state setters; do not notify listeners). This makes a first-time visitor who lands on `/ja/...` get the intake demo in Japanese, without overwriting a language a returning user chose in the dashboard.
   - Change, `Navbar.tsx`:
     - Leave the `isClientIntake` branch (`Navbar.tsx:19-50`) byte-for-byte unchanged.
     - Compute `const unprefixed = stripLocalePrefix(pathname)` and `const onMarketing = isMarketingPath(unprefixed) && routeLocaleFromPathname(pathname) !== null`.
     - Nav links: Overview → `localizedPath(locale, "/")`; new item **Templates** (`t.nav.templates`) → `localizedPath(locale, "/templates")`, placed before the waiver tool; waiver tool → `localizedPath(locale, "/waiver-generator")`; intake demo and dashboard stay `/intake/kumo-atelier` and `/dashboard`. Active state compares against `unprefixed` (Overview active when `unprefixed === "/"`; others when `unprefixed` starts with the item's unprefixed path).
     - Brand link → `localizedPath(locale, "/")`.
     - Switcher: when `onMarketing`, render each language as `<Link href={localizedPath(code, unprefixed)} hrefLang={HREFLANG[code]} onClick={() => setLocale(code)}>` with the same `id` (`lang-btn-${code}`) and classes (`locale-btn`, `active` when `locale === code`). Otherwise render the existing `<button>` code unchanged.
   - Change, `i18n.ts`: add `templates: string` to `UIStrings.nav` and to all four locales: en `"Templates"`, zh `"协议模板"`, ja `"テンプレート"`, ko `"양식 모음"`.
   - Done when: on `/dashboard` and `/intake/kumo-atelier` the switcher behaves exactly as before (click 中文 → UI switches without navigation, survives reload). On `/` with `localStorage` locale `zh`, the page and navbar are English (URL wins). `npm run lint` passes (watch the React 19 `set-state-in-effect` rule: the effect must not set state).

4. **Server-rendered home view + `[lang]` root layout**
   - Files: new `src/components/marketing/HomeView.tsx`; rewrite `src/app/(default)/page.tsx`; new `src/app/[lang]/layout.tsx`, `src/app/[lang]/page.tsx`.
   - Change, `HomeView.tsx`: a **server** component (no `"use client"`) `HomeView({ locale })`. Move the JSX and the `scenarios` array from the old page into it; replace `useLocale()` with `const t = UI[locale]`. Link targets: `/waiver-generator` → `localizedPath(locale, "/waiver-generator")`; `/intake/kumo-atelier`, `/dashboard`, `/dashboard?selected=…` unchanged. Keep every existing element `id`.
   - Change, `(default)/page.tsx`: server component, `export default function Page() { return <HomeView locale="en" />; }`.
   - Change, `[lang]/layout.tsx`:
     - `export function generateStaticParams() { return PREFIXED_LOCALES.map((lang) => ({ lang })); }` and `export const dynamicParams = false;`.
     - `export default async function LangRootLayout({ children, params }: LayoutProps<'/[lang]'>)`: `const { lang } = await params; if (!isPrefixedLocale(lang)) notFound();` then the same shell as `(default)/layout.tsx` but `<html lang={HTML_LANG[lang]} …>` and `<SiteFooter locale={lang} />`. Import `../globals.css`.
   - Change, `[lang]/page.tsx`: `export default async function Page({ params }: PageProps<'/[lang]'>)`; validate `lang` the same way; render `<HomeView locale={lang} />`.
   - Done when: `npm run build` lists `/zh`, `/ja`, `/ko` as prerendered (static/SSG marker); after `npm run start`, `curl -s http://localhost:3000/ja | grep -c "毛玉"` is ≥ 1 and the response starts with `<html lang="ja"`; `curl -s http://localhost:3000/zh` contains `lang="zh-Hans"`; `curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/fr` prints `404`; `/dashboard` still returns 200.

5. **Metadata helper, root metadata, noindex, headers, redirects**
   - Files: new `src/lib/seo/metadata.ts`; `src/app/(default)/layout.tsx`; `src/app/[lang]/layout.tsx`; `src/app/(default)/page.tsx`; `src/app/[lang]/page.tsx`; new `src/app/(default)/dashboard/layout.tsx`; new `src/app/(default)/intake/layout.tsx`; `next.config.ts`.
   - Change, `metadata.ts`:
     - `baseMetadata(locale): Metadata` → `{ metadataBase: new URL(SITE_URL), title: { default: <home title for locale>, template: "%s | CoatShield" }, applicationName: "CoatShield", verification: { google: process.env.GOOGLE_SITE_VERIFICATION, other: process.env.BING_SITE_VERIFICATION ? { "msvalidate.01": process.env.BING_SITE_VERIFICATION } : undefined }, robots: IS_INDEXABLE_DEPLOYMENT ? { index: true, follow: true } : { index: false, follow: false } }`.
     - `buildMetadata({ locale, path, title, description, absoluteTitle? }): Metadata` → `title` (as `{ absolute: title }` when `absoluteTitle` is true), `description`, `alternates: { canonical: localizedPath(locale, path), languages: languageAlternates(path) }`, `openGraph: { type: "website", siteName: "CoatShield", title, description, url: localizedPath(locale, path), locale: OG_LOCALE[locale], alternateLocale: <the other three OG locales> }`, `twitter: { card: "summary_large_image", title, description }`. Do **not** set `openGraph.images` here (step 14 supplies the image by file convention).
     - `NOINDEX: Metadata = { robots: { index: false, follow: false } }`.
   - Change, layouts: replace the old `metadata` export in `(default)/layout.tsx` with `export const metadata = baseMetadata("en")`; in `[lang]/layout.tsx` add `export async function generateMetadata({ params }: LayoutProps<'/[lang]'>)` returning `baseMetadata(lang)`.
   - Change, home pages: export metadata via `buildMetadata({ locale, path: "/", title: <home title>, description: <home description>, absoluteTitle: true })` (`export const metadata` in `(default)/page.tsx`, `generateMetadata` in `[lang]/page.tsx`). Home titles:
     - en: `CoatShield — Pre-Groom Intake & Matting Waivers for Pet Grooming Salons`
     - zh: `CoatShield — 宠物美容店到店前预检与开结免责协议（中英日韩四语）`
     - ja: `CoatShield — トリミングサロン向け事前受付・毛玉同意書（4言語対応）`
     - ko: `CoatShield — 애견미용실 사전 접수·엉킴 동의서 (4개 국어)`
     - Home descriptions come from `ENTITY_DESCRIPTION[locale]` defined in step 7 (until then use the existing description string from the old layout for all locales).
   - Change, noindex layouts: `dashboard/layout.tsx` and `intake/layout.tsx` are server components: `export const metadata: Metadata = { ...NOINDEX, title: "Groomer Desk" }` (intake: `title: "Pre-Groom Check-In"`) and `export default function Layout({ children }) { return children; }`.
   - Change, `next.config.ts`: keep `images`; add
     - `async redirects()` → `[{ source: "/en", destination: "/", permanent: true }, { source: "/en/:path*", destination: "/:path*", permanent: true }]`
     - `async headers()` → one entry each for `"/api/:path*"`, `"/dashboard"`, `"/intake/:path*"` with `[{ key: "X-Robots-Tag", value: "noindex, nofollow" }]`.
   - Done when (against `npm run start`):
     - `curl -s localhost:3000/zh | grep -o '<link rel="canonical"[^>]*>'` shows `…/zh`; the same page has five `rel="alternate" hreflang=` links (`en`, `zh-Hans`, `ja`, `ko`, `x-default`).
     - `curl -s localhost:3000/dashboard | grep -o '<meta name="robots"[^>]*>'` shows `noindex, nofollow`; same for `/intake/kumo-atelier`.
     - `curl -sI localhost:3000/api/salon | grep -i x-robots-tag` prints the header.
     - `curl -sI localhost:3000/en/templates | grep -i location` points to `/templates` with status 308.
     - With `GOOGLE_SITE_VERIFICATION=test123` set at build time, `/` contains `<meta name="google-site-verification" content="test123"`; with it unset, the tag is absent.

6. **Split the waiver generator into a server page + client widget**
   - Files: new `src/components/WaiverGenerator.tsx`; new `src/components/marketing/WaiverGeneratorView.tsx`; rewrite `src/app/(default)/waiver-generator/page.tsx`; new `src/app/[lang]/waiver-generator/page.tsx`.
   - Change:
     - `WaiverGenerator.tsx` (`"use client"`): the current page file moved as is (including its inline `generatePolicyDocument`), exported as `WaiverGenerator`, **minus** the header block containing the `<h1>` and subtitle (`waiver-generator/page.tsx` around lines 218-228), which moves to the server view. It keeps using `useLocale()` (which now follows the URL). Change its `/intake/kumo-atelier?step=4` link target: unchanged. No wording changes.
     - `WaiverGeneratorView.tsx` (server): `WaiverGeneratorView({ locale })` renders the moved header using `UI[locale].waiver.title` / `.subtitle` in an `<h1>`, then `<WaiverGenerator />`, then (added in steps 8-9) the HowTo steps, FAQ and template links.
     - Both pages render the view and export metadata through `buildMetadata` with `path: "/waiver-generator"`. Titles (the template appends `| CoatShield`):
       - en: `Free Dog Grooming Waiver Generator — Matting & Cancellation Policy`
       - zh: `免费宠物美容免责协议生成器 — 开结与取消预约政策`
       - ja: `無料トリミング同意書ジェネレーター — 毛玉・キャンセル規定`
       - ko: `무료 애견미용 동의서 생성기 — 엉킴·취소 규정`
       - Description: reuse `UI[locale].waiver.subtitle`.
   - Done when: `/waiver-generator` works as before (toggle clauses, copy, print); `/ko/waiver-generator` shows the Korean form and Korean policy text on first paint with JavaScript disabled in the browser; `curl -s localhost:3000/ja/waiver-generator | grep -c "<h1"` is 1.

7. **Marketing content modules (copy)**
   - Files: new `src/content/marketing/types.ts`, `src/content/marketing/en.ts`, `zh.ts`, `ja.ts`, `ko.ts`, `src/content/marketing/index.ts`.
   - Change: these modules must never be imported by a `"use client"` file (keeps copy out of the client bundle). `types.ts` defines `MarketingContent`; each locale file exports an object of that type, so a missing key fails the type check. `index.ts` exports `MARKETING: Record<Locale, MarketingContent>` and `REVIEW_STATUS: Record<Locale, "reviewed" | "needs-native-review">` (`en: "reviewed"`, the other three `"needs-native-review"`). Put a first-line comment `// NEEDS NATIVE-SPEAKER REVIEW` in `zh.ts`, `ja.ts`, `ko.ts`.
   - `MarketingContent` fields and copy rules:
     - `entityDescription` — one sentence, ≤ 160 characters in English (CJK: ≤ 80 full-width characters). English, verbatim: `CoatShield is a pre-groom intake link for pet grooming salons: coat photo check, cut notes, vaccine records and e-signed matting and cancellation waivers in four languages.` Translate faithfully; do not add claims.
     - `entityLong` — 2 short paragraphs, 60–90 English words total: who it is for (boutique and Asian Fusion grooming salons), what the pet owner does before the appointment, what the groomer sees, the four languages, and that it is used next to the salon's existing booking software.
     - `worksAlongside: { title, body }` — title en `Works alongside your booking software` (zh `与现有预约软件并行使用`, ja `今の予約ソフトと併用できます`, ko `기존 예약 프로그램과 함께 사용`). Body, 30–50 words: names every entry of `PLATFORMS` in that order, and states plainly that CoatShield is a separate link sent to the client, with **no data sync or official integration** with those products today.
     - `homeFaq: { q, a }[]` — exactly these six questions, in this order:
       1. en `What is CoatShield?` · zh `CoatShield 是什么？` · ja `CoatShieldとは何ですか？` · ko `CoatShield는 무엇인가요?` — answer: `entityDescription` plus one sentence on who it is for.
       2. en `Does CoatShield replace MoeGo, Square Appointments or Vagaro?` · zh `CoatShield 会取代 MoeGo、Square Appointments 或 Vagaro 吗？` · ja `MoeGo・Square Appointments・Vagaroの代わりになりますか？` · ko `MoeGo, Square Appointments, Vagaro를 대체하나요?` — answer starts with "No." and repeats the no-integration statement.
       3. en `Which languages does CoatShield support?` · zh `CoatShield 支持哪些语言？` · ja `対応している言語は？` · ko `어떤 언어를 지원하나요?` — English, Simplified Chinese, Japanese, Korean; owner and groomer can each read in their own language.
       4. en `Is the grooming waiver generator free?` · zh `美容免责协议生成器是免费的吗？` · ja `同意書ジェネレーターは無料ですか？` · ko `동의서 생성기는 무료인가요?` — yes, no account needed, copy or print.
       5. en `How does the photo matting check work?` · zh `照片打结预检是如何工作的？` · ja `写真による毛玉チェックの仕組みは？` · ko `사진 엉킴 체크는 어떻게 작동하나요?` — the owner uploads a coat photo; the tool gives an **estimate** of matting risk and extra time for the groomer to confirm in person. No accuracy figures.
       6. en `Is a grooming waiver legally binding?` · zh `美容免责协议具有法律效力吗？` · ja `トリミング同意書に法的効力はありますか？` · ko `미용 동의서는 법적 효력이 있나요?` — it documents informed consent and salon policy; enforceability depends on local law; the templates are not legal advice.
       - Every answer: 35–70 English words (or equivalent), first sentence a complete standalone answer, no superlatives, no numbers that are not in the product.
     - `generatorHowTo: { title, steps: { name, text }[] }` — title en `How to create a grooming waiver in four steps`; steps (en names): `Enter your salon name and city`, `Set your cancellation window and fees`, `Choose the clauses you need`, `Copy the text or print it as a PDF`; each `text` one sentence describing the real control in the form.
     - `generatorFaq` — three questions, en: `What does the generated waiver cover?`, `Can I edit the wording?`, `Can clients sign the waiver online?` (answer to the last: the generator produces text; online signing is part of the CoatShield intake link, shown in the demo). Translate questions and answers.
     - `templatesIndex: { title, intro }` — title en `Free Pet Grooming Waiver & Policy Templates` · zh `免费宠物美容协议与政策模板` · ja `無料トリミング同意書・ポリシーテンプレート集` · ko `무료 애견미용 동의서·규정 양식 모음`; intro 30–50 words.
     - `templateUi` — labels: `templateHeading` (en `The template`), `copy` (`Copy template`), `copied` (`Copied`), `customise` (`What to customise`), `faqHeading` (`Frequently asked questions`), `related` (`Related templates`), `ctaGenerator` (`Customise it in the free generator`), `ctaIntake` (`See how pet owners e-sign it`), `updated` (`Last updated`), `breadcrumbHome` (`Home`), `breadcrumbTemplates` (`Templates`), `legalNote` (en, verbatim: `This template is general information, not legal advice. Have it reviewed for the laws where your salon operates.`). Provide all four languages.
     - `footer: { tagline, worksWith, linksTitle }` — tagline replaces `layout.tsx:48`, `worksWith` replaces `layout.tsx:49` and must list `PLATFORMS`.
   - Done when: `npm run build` type-checks with all four locale objects complete; `grep -rn "content/marketing" src/components/LocaleProvider.tsx src/components/Navbar.tsx src/components/WaiverGenerator.tsx` returns nothing.

8. **Render the AEO blocks on home, generator and footer**
   - Files: new `src/components/marketing/Faq.tsx`; `src/components/marketing/HomeView.tsx`; `src/components/marketing/WaiverGeneratorView.tsx`; `src/components/SiteFooter.tsx`; `src/app/globals.css` (only if new classes are needed; reuse `section-band`, `section-title`, `surface-card`, `lead-copy`).
   - Change:
     - `Faq({ heading, items })` (server): `<section>` with an `<h2>` and, per item, `<h3>` question + `<p>` answer. Plain visible text, not collapsed.
     - `HomeView`: after the existing "how it works" section add (a) a "What is CoatShield?" block: `<h2>` + `entityLong`; (b) the `worksAlongside` block; after the scenarios section add (c) a templates teaser: `<h2>` = `templatesIndex.title`, a list of the six template titles linking to `localizedPath(locale, "/templates/<slug>")` (data from step 10; add this sub-step after step 10 if implementing strictly in order), and a link to the index; (d) `<Faq>` with `homeFaq`. Keep the existing hero and sections; the page keeps exactly one `<h1>`.
     - `WaiverGeneratorView`: below the widget add the HowTo as an `<h2>` + ordered list, `<Faq>` with `generatorFaq`, and a "Related templates" list linking to all six templates (after step 10).
     - `SiteFooter`: use `MARKETING[locale].footer`; add a small link row: Home, Templates, Waiver generator (all through `localizedPath`), `/llms.txt`.
   - Done when: `curl -s localhost:3000/ | grep -c "<h1"` is 1; `curl -s localhost:3000/ko` contains the Korean text of FAQ question 2; the footer on `/ja` is Japanese; `/dashboard` footer is English as before.

9. **JSON-LD**
   - Files: new `src/lib/seo/jsonld.tsx`; `HomeView.tsx`; `WaiverGeneratorView.tsx`.
   - Change:
     - `JsonLd({ data })` (server component): `<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />` (pattern from `02-guides/json-ld.md`).
     - Builders, all returning plain objects with `"@context": "https://schema.org"`:
       - `organizationLd()` → `Organization`, `@id: absoluteUrl("/") + "#organization"`, `name`, `url`. No `logo`, `sameAs`, address or contact until the owner supplies them (Open questions 6).
       - `websiteLd(locale)` → `WebSite`, `@id … "#website"`, `name`, `url: absoluteUrl(localizedPath(locale,"/"))`, `inLanguage: HREFLANG[locale]`, `publisher: { "@id": …#organization }`.
       - `softwareLd(locale)` → `SoftwareApplication`, `name: "CoatShield"`, `applicationCategory: "BusinessApplication"`, `operatingSystem: "Web"`, `description: entityDescription`, `inLanguage: ["en","zh-Hans","ja","ko"]`, `url`, `publisher`, `featureList` (array of four strings in the page language: coat photo matting check, 4-language cut notes, vaccine record check, e-signed waivers), `offers: { "@type": "Offer", price: "0", priceCurrency: "CAD", description: <"Free grooming waiver generator" in the page language> }`. **No** `aggregateRating`, `review`, or paid price.
       - `faqLd(items)` → `FAQPage` with `mainEntity` built from the same `{ q, a }` array that is rendered.
       - `howToLd(locale)` → `HowTo` from `generatorHowTo` (name + `HowToStep` list).
       - `webAppLd(locale)` (generator page) → `WebApplication`, `name` = generator title, `applicationCategory: "BusinessApplication"`, `operatingSystem: "Web"`, `isAccessibleForFree: true`, `offers` price `"0"` `CAD`, `url`, `inLanguage`.
       - `breadcrumbLd(items: { name, path }[])` and `webPageLd({ locale, path, name, description })` (`WebPage`, `inLanguage`, `dateModified: CONTENT_UPDATED`, `isPartOf: { "@id": …#website }`) for step 11.
     - Home: render `organizationLd`, `websiteLd`, `softwareLd`, `faqLd(homeFaq)`. Generator: `webAppLd`, `howToLd`, `faqLd(generatorFaq)`.
   - Done when: `curl -s localhost:3000/ja | grep -c 'application/ld+json'` is 4; pasting the HTML of `/` and `/waiver-generator` into https://validator.schema.org/ reports no errors; the FAQ text in JSON-LD is character-identical to the visible FAQ (same source array).

10. **Template definitions and clause extraction**
    - Files: new `src/content/templates/types.ts`, `src/content/templates/index.ts`, `src/content/templates/copy.en.ts`, `copy.zh.ts`, `copy.ja.ts`, `copy.ko.ts`; new `src/lib/seo/template-text.ts`. Do **not** modify `src/lib/waiver-template.ts`.
    - Change, `template-text.ts`:
      - `PLACEHOLDERS: Record<Locale, { salonName; city; noShowFee }>`: en `[Your Salon Name]`, `[City]`, `50% of the booked service price`; zh `【您的店名】`, `【城市】`, `预约服务价格的50%`; ja `【サロン名】`, `【所在地】`, `ご予約料金の50%`; ko `[매장명]`, `[지역]`, `예약 서비스 금액의 50%`. Fixed values: `cancelHours: 48`, `dematFee: 15`.
      - `fullAgreement(locale): string` → `generateSalonWaiverDocument` with the placeholders, all four toggles `true`, `includeSignatureFooter: true`.
      - `clause(locale, key: "matting" | "cancellation" | "senior" | "doubleCoat"): { heading: string; body: string }` → generate with all four toggles `true` and `includeSignatureFooter: false`; split on `/\n\n(?=\d\. )/`; drop the first chunk (title + intro); map leading digit `1`→matting, `2`→cancellation, `3`→senior, `4`→doubleCoat; `heading` is the first line without the `N. ` prefix, `body` the remaining lines. **Throw an `Error`** if the split does not yield exactly four numbered chunks `1..4` for the locale, so a future wording change in `waiver-template.ts` breaks the build instead of silently publishing a wrong clause.
    - Change, `templates/index.ts`: `TEMPLATE_SLUGS` (const tuple, in the order below), `TEMPLATES: Record<slug, { kind: "matting" | "cancellation" | "senior" | "doubleCoat" | "full" | "bilingual"; related: slug[] }>`, `getTemplateCopy(locale, slug)`, and `BILINGUAL_PAIR: Record<Locale, Locale> = { en: "zh", zh: "en", ja: "en", ko: "en" }`.
    - Change, copy files: per slug `{ title, metaDescription, answer, customise: string[], faq: { q, a }[] }`. `copy.zh.ts`, `copy.ja.ts`, `copy.ko.ts` start with `// NEEDS NATIVE-SPEAKER REVIEW`.
    - The six templates (title is used for `<h1>`, `<title>` and Open Graph):

      | # | slug | kind | Search intent | Titles |
      | :- | :-- | :-- | :-- | :-- |
      | 1 | `dog-grooming-matting-waiver` | matting | "matting waiver", "matted dog release form", "shave down release form", 开结/剃毛同意书, 毛玉 同意書, 엉킴 미용 동의서 | en `Dog Grooming Matting Waiver & Shave-Down Release Form (Free Template)` · zh `宠物美容毛发打结（开结/剃短）免责协议模板` · ja `トリミング毛玉・バリカン仕上げ同意書テンプレート` · ko `애견미용 털 엉킴·클리핑 동의서 양식` |
      | 2 | `dog-grooming-cancellation-policy` | cancellation | "grooming cancellation policy template", "48 hour cancellation", "no-show policy", 爽约政策, キャンセルポリシー, 노쇼 규정 | en `Dog Grooming Cancellation & No-Show Policy Template (48-Hour)` · zh `宠物美容预约取消与爽约政策模板（48小时）` · ja `トリミングサロンのキャンセルポリシー・無断キャンセル規定テンプレート` · ko `애견미용 예약 취소·노쇼 규정 양식 (48시간)` |
      | 3 | `senior-dog-grooming-release-form` | senior | "senior dog grooming release form/waiver", 老年犬 美容 同意书, シニア犬 トリミング 同意書, 노령견 미용 동의서 | en `Senior Dog Grooming Release Form Template` · zh `老年犬美容知情同意书模板` · ja `シニア犬トリミング同意書テンプレート` · ko `노령견 미용 동의서 양식` |
      | 4 | `double-coat-shave-waiver` | doubleCoat | "double coat shave waiver", "shaving husky/pomeranian consent form", 双层毛 剃毛, ダブルコート サマーカット 同意書, 이중모 클리핑 동의서 | en `Double-Coated Dog Shave-Down Waiver Template` · zh `双层毛犬种剃毛风险告知书模板` · ja `ダブルコート犬種のサマーカット（丸刈り）同意書テンプレート` · ko `이중모 견종 클리핑 동의서 양식` |
      | 5 | `dog-grooming-waiver-template` | full | head terms: "dog grooming waiver template", "grooming release form", 宠物美容协议, トリミング 同意書, 애견미용 동의서 | en `Dog Grooming Waiver & Release Form Template (Full Salon Agreement)` · zh `宠物美容服务协议与免责声明模板（完整版）` · ja `トリミング利用規約・同意書テンプレート（完全版）` · ko `애견미용 이용 동의서 양식 (전체 약관)` |
      | 6 | `bilingual-pet-grooming-waiver` | bilingual | "bilingual Chinese English grooming waiver", 中英文 宠物美容协议, 英語 トリミング同意書, 영문 애견미용 동의서 (low competition; Vancouver, Toronto, LA, SF, NYC) | en `Bilingual Chinese–English Pet Grooming Waiver Template` · zh `中英双语宠物美容协议模板` · ja `日英バイリンガル トリミング同意書テンプレート` · ko `한영 이중 언어 애견미용 동의서 양식` |

    - `related`: 1→[2,5,4]; 2→[1,5,3]; 3→[5,1,4]; 4→[1,5,3]; 5→[1,2,6]; 6→[5,1,2].
    - Copy rules for every template and locale:
      - `metaDescription`: 120–155 English characters (CJK 60–80), states what the template is and that it is free and available in four languages.
      - `answer`: 40–70 English words, placed directly under the `<h1>`. First sentence defines the document ("A dog grooming matting waiver is …"); second says what it must contain; third says what this template includes. Must stand alone when quoted.
      - `customise`: 3–4 bullets naming the placeholders a salon must change (salon name, city, hours, fees) and any clause-specific decision.
      - `faq`: 3 or 4 items; answers 40–80 English words, first sentence a direct answer. English questions (translate for zh/ja/ko):
        1. matting: `What should a dog grooming matting waiver include?` / `Should a groomer get consent before shaving a matted dog?` / `How is dematting usually charged?` / `What is a 3-strike matting rule?`
        2. cancellation: `What is a reasonable cancellation window for a grooming salon?` / `How much should a grooming no-show fee be?` / `How do I introduce a new cancellation policy to existing clients?`
        3. senior: `At what age is a dog considered senior for grooming?` / `What should a senior dog grooming release cover?` / `Can a groomer stop a senior dog's groom partway through?`
        4. double coat: `Why do groomers advise against shaving double-coated dogs?` / `Which breeds are double-coated?` / `What if the owner still wants a short shave?`
        5. full: `What is the difference between a grooming waiver and a release form?` / `How often should clients sign a grooming waiver?` / `Can clients sign a grooming waiver online?`
        6. bilingual: `Why offer a grooming waiver in two languages?` / `Which language version applies if the two differ?` / `Which languages does CoatShield provide?`
      - Honesty rules: answers describe what the template says (e.g. "this template uses 48 hours and a per-15-minute dematting fee") rather than market statistics; no invented prices, percentages, legal conclusions or veterinary claims beyond what the clause text already states; legal questions answer "depends on local law; not legal advice"; the age threshold answer says the template uses 9+ years and that it varies by breed and size.
    - Done when: `npm run build` type-checks; a temporary `node`/`tsx`-free check is not available, so rely on step 11's build (the splitter throws at prerender if it fails).

11. **Template pages and index**
    - Files: new `src/components/marketing/TemplateView.tsx`, `TemplatesIndexView.tsx`, `CopyButton.tsx`; new `src/app/(default)/templates/page.tsx`, `src/app/(default)/templates/[slug]/page.tsx`, `src/app/[lang]/templates/page.tsx`, `src/app/[lang]/templates/[slug]/page.tsx`; new `src/app/(default)/not-found.tsx`.
    - Change, `[slug]` pages (both trees): `export function generateStaticParams() { return TEMPLATE_SLUGS.map((slug) => ({ slug })); }`, `export const dynamicParams = false;`, `generateMetadata` via `buildMetadata({ locale, path: \`/templates/${slug}\`, title, description: metaDescription })`, and a default export that awaits `params` (`PageProps<'/templates/[slug]'>` / `PageProps<'/[lang]/templates/[slug]'>`), validates `lang`, and renders `<TemplateView locale slug />`. Index pages: `buildMetadata` with `path: "/templates"`, title = `templatesIndex.title`, description = `templatesIndex.intro`.
    - Change, `TemplateView` (server), in this order:
      1. Breadcrumb `<nav aria-label="Breadcrumb">`: Home › Templates › title (localized links).
      2. `<h1>` title.
      3. Answer paragraph (`answer`), with class `lead-copy`.
      4. Meta line: "Last updated" + `CONTENT_UPDATED` in a `<time dateTime>`; then `legalNote`.
      5. `<h2>` `templateUi.templateHeading`, then the template text in `<div className="policy-paper" id="template-text" lang={HTML_LANG[locale]}>` (the class already renders pre-wrapped text in the generator) and `<CopyButton text=… />`. Content by `kind`: single-clause kinds render `clause().heading` as an `<h3>` and `clause().body`; `full` renders `fullAgreement(locale)`; `bilingual` renders `fullAgreement(locale)` followed by a second `policy-paper` block with `fullAgreement(BILINGUAL_PAIR[locale])` and the matching `lang` attribute, each under an `<h3>` naming the language (`LOCALE_FULL_NAMES`).
      6. `<h2>` "What to customise" + `<ul>` from `customise`.
      7. `<Faq>` with the template FAQ.
      8. CTA band (reuse the `surface-muted` block style from the home page): primary button → `localizedPath(locale, "/waiver-generator")` (`ctaGenerator`); secondary → `/intake/kumo-atelier?step=4` (`ctaIntake`).
      9. "Related templates": the three `related` slugs + a link to the index.
      10. JSON-LD: `breadcrumbLd`, `webPageLd`, `faqLd`.
    - Change, `CopyButton` (`"use client"`, the only client code on template pages besides the navbar): props `{ text, label, copiedLabel }`; `navigator.clipboard.writeText(text)` in a `try/catch`; shows `copiedLabel` for 2 s. No other imports than React and one lucide icon.
    - Change, `TemplatesIndexView` (server): `<h1>`, intro, a card per template (title as link, first sentence of `answer`), then a link to the generator; JSON-LD `breadcrumbLd` + an `ItemList` of the six template URLs.
    - Change, `not-found.tsx`: server component, short English "Page not found" with links to `/` and `/templates`.
    - After this step, add the template links deferred in step 8 (home teaser, generator "Related templates").
    - Done when: the build output lists `/templates`, 6 `/templates/<slug>`, and 3 × 7 locale equivalents as prerendered (28 template-related pages total); `curl -s localhost:3000/zh/templates/dog-grooming-cancellation-policy` contains `48 小时` and exactly one `<h1`; `/ja/templates/bilingual-pet-grooming-waiver` contains both a Japanese and an English agreement; `/templates/nope` returns 404; every template page links to the generator, the intake demo, three related templates and the index.

12. **`sitemap.ts` and `robots.ts`**
    - Files: new `src/app/sitemap.ts`, `src/app/robots.ts`.
    - Change, `sitemap.ts`: marketing paths = `["/", "/waiver-generator", "/templates", ...TEMPLATE_SLUGS.map((s) => \`/templates/${s}\`)]`. For each path and each of the four locales emit `{ url: absoluteUrl(localizedPath(locale, path)), lastModified: CONTENT_UPDATED, changeFrequency: "monthly", priority: path === "/" ? 1 : path === "/waiver-generator" ? 0.9 : 0.8, alternates: { languages: <languageAlternates(path) mapped through absoluteUrl> } }`. 36 entries. Do not include `/dashboard`, `/intake/*`, `/api/*`, `/llms.txt`.
    - Change, `robots.ts`: if `!IS_INDEXABLE_DEPLOYMENT` return `{ rules: { userAgent: "*", disallow: "/" } }`. Otherwise `{ rules: { userAgent: "*", allow: "/", disallow: ["/api/"] }, sitemap: absoluteUrl("/sitemap.xml") }`. One `*` rule on purpose: it admits search and AI crawlers alike (Open questions 9). `/dashboard` and `/intake/` are deliberately not disallowed (see Approach 2).
    - Done when: `curl -s localhost:3000/sitemap.xml | grep -c "<loc>"` prints 36 and each `<url>` has five `xhtml:link` alternates; `curl -s localhost:3000/robots.txt` shows the rules and the sitemap line; building with `VERCEL_ENV=preview` yields `Disallow: /`.

13. **`/llms.txt`**
    - Files: new `src/app/llms.txt/route.ts`; new `src/lib/seo/llms.ts`.
    - Change: `llms.ts` exports `buildLlmsTxt(): string`; the route is `export const dynamic = "force-static"; export function GET() { return new Response(buildLlmsTxt(), { headers: { "Content-Type": "text/plain; charset=utf-8" } }); }`. Content, in Markdown per the llms.txt convention, English, built from `MARKETING.en`, `PLATFORMS`, `TEMPLATE_SLUGS` and `absoluteUrl`:
      - `# CoatShield`
      - `> ` + `entityDescription`
      - A short paragraph: who it is for; languages (English, Simplified Chinese, Japanese, Korean); "Used alongside MoeGo, Square Appointments, Vagaro, Gingr and Setmore as a separate link; no data sync or official integration with those products."; "Templates are general information, not legal advice."
      - `## Free tools` — generator (absolute URL, one-line description).
      - `## Templates` — six links with their `metaDescription`.
      - `## Product` — home URL; live demo of the owner intake (`/intake/kumo-atelier`, labelled "demo with sample data").
      - `## Languages` — the `/zh`, `/ja`, `/ko` home URLs with language names.
      - `## Optional` — `/sitemap.xml`.
    - Done when: `curl -sI localhost:3000/llms.txt` returns 200 with `text/plain`; the body's URLs all start with `SITE_URL`; the build marks the route static.

14. **Open Graph image**
    - Files: new `src/app/opengraph-image.tsx`.
    - Change: `ImageResponse` from `next/og`, `size = { width: 1200, height: 630 }`, `contentType = "image/png"`, `alt = "CoatShield — pre-groom intake and matting waivers for pet grooming salons"`. Latin text only (the default font has no CJK glyphs): brand mark "C" tile + "CoatShield", the line "Pre-groom intake & matting waivers for pet grooming salons", and "English · Chinese · Japanese · Korean". Use the site's warm paper background and ink colours from `globals.css` custom properties (copy the hex values). No `readFile`, no remote fetch, no request-time API.
    - Done when: `/opengraph-image` returns a PNG; `curl -s localhost:3000/zh/templates/dog-grooming-matting-waiver | grep -o '<meta property="og:image"[^>]*>'` prints an absolute URL, and the same check passes on `/` and `/waiver-generator`. **If** the tag is missing under either root layout, add `openGraph.images: [{ url: "/opengraph-image", width: 1200, height: 630, alt }]` and `twitter.images: ["/opengraph-image"]` inside `buildMetadata` and re-check.

15. **Performance guardrails**
    - Files: `public/images/marketing/` (new files), `src/components/marketing/HomeView.tsx`, `eslint.config.mjs`.
    - Change:
      - With `sharp` (already in `node_modules` as a Next dependency) run a one-off command (do not commit a script) to produce `mochi-1280.webp`, `mochi-640.webp`, `boba-640.webp`, `yuzu-640.webp` at quality 72 from the existing JPEGs. Targets: `mochi-1280.webp` ≤ 150 KB, each 640 file ≤ 70 KB. Keep the original JPEGs (dashboard/intake use them).
      - `HomeView`: hero `<img>` → `src="/images/marketing/mochi-1280.webp"`, `srcSet` with the 640 and 1280 files, `sizes="(max-width: 900px) 100vw, 560px"`, explicit `width`/`height` matching the intrinsic ratio, `fetchPriority="high"`, `decoding="async"`. Scenario card images → the 640 files, explicit `width`/`height`, `loading="lazy"`. Localise the hero `alt` (short, 4 languages, add to `MarketingContent` as `heroAlt`).
      - `eslint.config.mjs`: add a config object for `files: ["src/components/marketing/**", "src/content/**", "src/lib/seo/**"]` with `no-restricted-imports` patterns `@tensorflow/*`, `@tensorflow-models/*`, `@/lib/vision-breed-detector`, `@/lib/ai-provider`, `@/lib/store`, message "Marketing and template pages must not load AI models or server storage".
    - Budgets (mobile Lighthouse in Chrome DevTools against `npm run build && npm run start`, pages `/`, `/zh`, `/templates/dog-grooming-matting-waiver`): LCP ≤ 2.5 s, CLS ≤ 0.1, TBT ≤ 200 ms (lab proxy for INP ≤ 200 ms), Performance ≥ 90, SEO = 100. Template pages ship no client components other than `Navbar`, `LocaleProvider` and `CopyButton`.
    - Done when: the budgets are met; in DevTools Network on `/` and on a template page there is no request whose URL or response contains `tfjs`, `coco-ssd` or `mobilenet`, and no request to a model host; `npm run lint` passes; adding `import "@tensorflow/tfjs"` to `HomeView.tsx` makes lint fail (then remove it).

16. **Docs touch-up**
    - Files: `README.md`, `docs/07-handoff-roadmap-and-next-steps.md`.
    - Change: add `/templates`, `/templates/[slug]` and the `/zh|/ja|/ko` variants to the README routes table; tick the Priority 4 items that are done and link this plan; note the three new env vars.
    - Done when: both files mention the new routes and env vars.

### Owner actions (not implementation steps)

1. In Vercel → Project → Environment Variables (Production): set `NEXT_PUBLIC_SITE_URL=https://coatshield.vercel.app`, then redeploy.
2. Google Search Console: add a URL-prefix property for the site URL, choose "HTML tag", put the token in `GOOGLE_SITE_VERIFICATION`, redeploy, verify, submit `/sitemap.xml`.
3. Bing Webmaster Tools: add the site (or import from Search Console), put the `msvalidate.01` token in `BING_SITE_VERIFICATION`, redeploy, verify, submit the sitemap. Bing's index also feeds ChatGPT search and Copilot.
4. Arrange native-speaker review of `src/content/marketing/{zh,ja,ko}.ts` and `src/content/templates/copy.{zh,ja,ko}.ts`; when a language is done, flip its `REVIEW_STATUS`.
5. When a custom domain is bought: add it in Vercel, set it as primary with `coatshield.vercel.app` redirecting to it, change `NEXT_PUBLIC_SITE_URL`, redeploy, add the new property in both webmaster tools, and use Search Console "Change of address".
6. Supply the facts for Open questions 3 and 6.

### Checking indexing after deploy

- Day 0: `curl -s https://<site>/robots.txt`, `/sitemap.xml`, `/llms.txt`; view source of `/ja` for `lang`, canonical and hreflang; run two URLs through https://search.google.com/test/rich-results and https://validator.schema.org/.
- Day 0 (owner): Search Console → URL Inspection → "Test live URL" for `/`, `/zh`, one template; request indexing for the four home pages and the six English templates.
- Week 1–2 (owner): Search Console → Pages (indexed count should approach 36; `/dashboard` and `/intake/...` appear under "Excluded by noindex", not "Blocked by robots.txt"); Sitemaps report "Success"; International/hreflang errors none. Bing → Site Explorer and URL Inspection.
- Week 2+: `site:<domain>` and `site:<domain>/zh` in Google and Bing; ask ChatGPT search and Perplexity "free bilingual Chinese English dog grooming waiver template" and "what is CoatShield" and note whether the site is cited. Record results in `docs/07`.

## Data, API & i18n changes

- **No** database, storage, auth, or API route changes. `src/lib/types.ts`, `src/lib/store.ts`, `src/lib/ai-provider.ts`, `src/lib/waiver-template.ts` are untouched.
- New static route handlers: `GET /sitemap.xml`, `GET /robots.txt`, `GET /llms.txt`, `GET /opengraph-image`. No inputs.
- New page routes: `/templates`, `/templates/[slug]` (6), and `/{zh|ja|ko}` × {home, `/waiver-generator`, `/templates`, `/templates/[slug]`}.
- Redirects: `/en` and `/en/*` → unprefixed (308).
- Env vars (all optional, all non-secret): `NEXT_PUBLIC_SITE_URL`, `GOOGLE_SITE_VERIFICATION`, `BING_SITE_VERIFICATION`. Read-only use of Vercel's `VERCEL_ENV` and `VERCEL_PROJECT_PRODUCTION_URL`.
- i18n:
  - `src/lib/i18n.ts`: one new key, `nav.templates` (en/zh/ja/ko given in step 3).
  - `src/content/marketing/*` and `src/content/templates/*`: all new marketing copy, typed so that every key exists in en/zh/ja/ko. Short strings (titles, FAQ questions, labels) are given in this plan where listed; where only English is listed the implementer drafts zh/ja/ko. All zh/ja/ko text in these folders is marked **needs native-speaker review**.
  - Chinese is Simplified (`zh-Hans`), matching the existing UI copy.

## Security & privacy

- No user input reaches any new page, JSON-LD block, sitemap or `llms.txt`; all content is build-time constants. JSON-LD is still serialised with `<` escaped.
- `/dashboard`, `/intake/*` and `/api/*` are excluded from the sitemap and `llms.txt` listings of indexable pages (the intake demo is mentioned in `llms.txt` only as a demo link) and carry `noindex, nofollow`. This is **not** access control: `/dashboard` and the API remain unauthenticated exactly as today; auth is a separate roadmap item.
- No PII is added. Template pages use bracketed placeholders, never the demo owners' names or signatures (`DEMO_SIGNATURES` is not imported).
- Verification tokens are public by design (they are rendered in HTML); they are still read from env so that forks and previews do not claim the production property.
- Preview deployments are noindexed twice (metadata + robots.txt) so preview URLs with test copy cannot be indexed.
- No new dependencies. No third-party scripts, analytics or cookies in 1a.
- No fake reviews, ratings, customer counts, "integrates with" claims, accuracy figures or legal assurances anywhere in copy or structured data (rules in steps 7, 9, 10).

## Verification

- `npm run lint` and `npm run build` pass.
- Build route table: `/`, `/waiver-generator`, `/templates`, six `/templates/<slug>` and all 27 locale-prefixed pages are prerendered; `/dashboard` and `/intake/[slug]` behave as before.
- Manual checks (against `npm run start`):
  - `/` → English; click 日本語 in the header → URL becomes `/ja`, page, navbar and footer are Japanese, `<html lang="ja">`.
  - `/ja` → click "Try intake" → `/intake/kumo-atelier` opens in Japanese on a fresh browser profile (empty `localStorage`).
  - `/intake/kumo-atelier` → all four steps, photo upload, breed detection, signature, submit: identical to the pre-change build; the white-label header and its client-side switcher work without navigation.
  - `/dashboard` → loads intakes, translator, settings, QR: identical; language switcher is client-side.
  - `/ko/waiver-generator` → Korean form; toggling clauses updates the text; copy and print work.
  - `/zh/templates/bilingual-pet-grooming-waiver` → Chinese agreement followed by the English one; "Copy template" copies both.
  - View source (JavaScript disabled) of `/zh`, `/ja/templates/senior-dog-grooming-release-form`: all body copy, FAQ and JSON-LD present in the HTML.
  - `/fr`, `/zh/dashboard`, `/templates/unknown` → 404. `/en/templates` → redirects to `/templates`.
  - The curl checks listed under each step's "Done when".
- Structured data: Schema Markup Validator shows no errors on `/`, `/waiver-generator`, one template page per locale.
- Performance budgets of step 15 met.

## Out of scope

- Database, auth, tenant-specific pages, per-salon intake metadata.
- Changing the intake flow, the dashboard, the API routes, or the wording produced by `waiver-template.ts` / the generator.
- Unifying the generator's inline policy text with `waiver-template.ts`.
- Proxy (`src/proxy.ts`), `Accept-Language` detection, automatic locale redirects.
- `experimental.globalNotFound`; a branded 404 for unmatched URLs under both root layouts (the Next default 404 is used).
- Analytics, cookie banners, A/B tests, backlink or outreach work, Google Business Profile.
- Everything in Phase 1b below.

### Phase 1b outline (separate plan when 1a has two weeks of Search Console data)

1. **More template pages**, chosen from Search Console queries: `doodle-matting-shave-down-waiver` (needs unique doodle-coat copy), `late-pickup-policy`, `puppy-first-groom-consent`, `cat-grooming-waiver`, `vaccination-requirement-policy`; language-pair pages for Japanese–English and Korean–English as separate slugs.
2. **Platform pages** `/works-with/[platform]` for each entry of `PLATFORMS`: how to paste the policy or link into that product's client message; strictly "used alongside", verified against each product's current UI.
3. **Glossary pages** from `docs/02-industry-glossary-en-zh.md` (`/glossary/[term]`: pelted coat, dematting, humane shave-down, Asian Fusion grooming) with `DefinedTerm` JSON-LD.
4. **`/llms-full.txt`** (all template text and FAQs as plain Markdown) and `.md` twins of template pages.
5. **Per-page, per-locale OG images** with bundled CJK font subsets.
6. **Traditional Chinese** (`/zh-hant`, hreflang `zh-Hant`) if Open question 1 says so.
7. **Measurement**: Vercel Web Analytics / Speed Insights or a cookieless alternative; a quarterly AEO check script (fixed prompts, citations logged).
8. Move `UI` strings out of the client bundle per locale (today all four languages ship to every page through `LocaleProvider`).
9. Generator ↔ `waiver-template.ts` unification; branded `global-not-found`.

## Open questions

Each with the default this plan uses.

1. **Simplified vs Traditional Chinese.** Many Vancouver, Hong Kong and Taiwan-origin owners read Traditional. Default: ship the existing Simplified copy at `/zh` with hreflang `zh-Hans`; Traditional is 1b.
2. **Publish zh/ja/ko before native review?** Default: yes, publish and index now (the existing in-app copy in those languages is already live and unreviewed), track with `REVIEW_STATUS`, and fix after review.
3. **Is production running a real vision provider or `AI_PROVIDER=demo`?** Default: copy says the photo check gives an "estimate the groomer confirms in person" and gives no accuracy claims, which is true in both cases. If production is demo-only, the owner should say so and the FAQ answer 5 should add "the public demo uses sample analysis".
4. **Platform list and wording.** Default: one list everywhere in new copy: MoeGo, Square Appointments, Vagaro, Gingr, Setmore, always described as "used alongside, no data sync or official integration". Existing strings in `src/lib/i18n.ts` that say "plugs into"/"연동" are left as they are in 1a; confirm whether to align them.
5. **Custom domain timing.** Default: launch on `https://coatshield.vercel.app`; everything derives from `NEXT_PUBLIC_SITE_URL`, so the switch is Owner action 5.
6. **Organization facts** (legal/brand name, contact email, logo file, social profiles). Default: `Organization` JSON-LD has only `name` and `url`; no logo, `sameAs` or contact.
7. **Pricing in structured data.** Default: only the free generator is expressed as an `Offer` (price 0, CAD). The planned paid tier is not mentioned anywhere until it exists.
8. **Two different waiver texts** (generator inline text vs `waiver-template.ts`). Template pages use `waiver-template.ts` as instructed; the generator keeps its own text. Default: leave as is in 1a; unify in 1b.
9. **AI crawlers.** Default: allow all crawlers, including AI search and AI training bots, since AI answers are a target channel. Say so if training crawlers (for example `GPTBot`, `Google-Extended`, `CCBot`) should be blocked while search bots stay allowed.
10. **Behaviour change on `/`.** A returning visitor whose stored language is Chinese now sees English at `/` until they click 中文 (which takes them to `/zh`). Default: accept; no auto-redirect.
11. **Slugs.** Default: the same English slug in every locale (`/ja/templates/dog-grooming-matting-waiver`). Localised slugs would need a slug map and are not planned.
12. **Roadmap interaction.** `docs/plans/2026-12-01-product-roadmap.md` was not available. Default: this plan assumes the current single-app layout; if the app moves to `apps/web`, `src/app`, `src/components/marketing`, `src/content`, `src/lib/seo` and `public/images/marketing` move together unchanged.
13. **`opengraph-image` under two root layouts.** The file convention at `src/app/` is expected to apply to both trees; step 14 has an explicit fallback if it does not.

## Deviations

Recorded by the implementer (Opus). Phase 0 (demo lockdown) landed first, so this phase starts from `feat/phase-0-demo-lockdown`.

1. **Step 5 home description:** until step 7's `entityDescription` exists, `src/lib/seo/home.ts` returns the old layout description for every locale (the plan allowed this); step 7 replaces the helper's body.
2. **Generator titles** live in `src/lib/seo/pages.ts` (the plan gave the strings but no location).
3. **Step 6 split:** `WaiverGenerator` returns a fragment (the form/preview grid and the upgrade banner); `WaiverGeneratorView` keeps the `dash-shell`/`container` wrappers and the header, so the page markup and CSS are unchanged.
4. **`src/app/page.module.css`** was unused and is deleted (the plan's step 2 option).
5. **Checkpoint review after step 6** (as planned): base `feat/phase-0-demo-lockdown`.

Verification so far (steps 0–6): build route table unchanged plus `/zh|/ja|/ko` and their generator pages prerendered (SSG); curl: `<html lang>` per locale, Japanese copy in `/ja` HTML, `/fr` 404, `/dashboard` 200, self-canonical + 5 hreflang alternates on `/zh`, `noindex, nofollow` meta on `/dashboard` and `/intake/*`, `X-Robots-Tag` on `/api/*`, `/en/templates` → 308 `/templates`, `index, follow` on `/`, one `<h1>` and Korean form text on `/ko/waiver-generator`. Browser: dashboard switcher still switches in place and stores the choice; `/` stays English with stored `zh`; clicking 日本語 on `/` goes to `/ja` with Japanese nav and `lang="ja"`.

6. **Copy drafting:** the implementer wrote the English masters; zh, ja and ko were drafted by three parallel translation sub-agents against the same types and the existing in-repo agreement text, then type-checked. All three files carry `// NEEDS NATIVE-SPEAKER REVIEW` and `REVIEW_STATUS` = `needs-native-review`.
7. **Content types gained fields** not listed in step 7: `whatIsTitle`, `templateUi.allTemplates`, `templateUi.versionLabel`, `freeGeneratorOffer` and `featureList` (used by JSON-LD and the bilingual headings), so no visible or structured string is hard-coded in English.
8. **Step 14 used the planned fallback:** `src/app/opengraph-image.tsx` above the two root layouts is not attached automatically, so `buildMetadata` references `/opengraph-image` explicitly (og:image and twitter:image now present on every marketing page).
9. **Step 3 locale memory changed after the checkpoint review:** instead of writing the route locale into `coatshield-locale` when it is empty, the provider keeps the explicit choice (`coatshield-locale`, switcher clicks only) separate from the last marketing locale (`coatshield-marketing-locale`). Intake/dashboard use explicit → last marketing → English. All storage access is guarded.
10. **Generator inputs persist per tab** (`src/lib/use-session-state.ts`, sessionStorage + in-memory fallback, via `useSyncExternalStore` so hydration matches), and the no-show fee is stored as a language-independent choice with localized labels; the hour options are localized. This changes `WaiverGenerator` beyond "moved as is".
11. **Hero image:** the original is 1200 px wide, so `mochi-1280.webp` is 1200×896 (42 KB; cards 18–34 KB). The English hero alt now comes from `heroAlt` like the other locales.
12. **Navbar order** follows the plan: Overview, Owner Intake, Groomer Desk, Templates, Free Waiver Tool.

13. **`src/lib/waiver-template.ts` was changed** although the plan put it out of scope: the final review showed the ja and ko agreements imposed different terms from the English one (late-arrival fee trigger, skin/aftercare responsibility, senior pause-and-contact, double-coat breed list), which made the bilingual template contradictory and meant intake visitors signed different terms by language. ja/ko clauses were aligned with the English terms (zh needed only the Husky in the breed list), and the English 3-strike rule now reads "may be declined" like the other three languages. The aligned ja/ko text needs the same native-speaker review as the marketing copy. The generator's own inline text (Open question 8) is still separate.

Known content gaps found while translating (not fixed here; `waiver-template.ts` is out of scope): the ja and ko agreements omit clauses the English one has (skin-redness note, "stop and call the owner" for seniors, Husky/Corgi in the double-coat list), so those pages describe their own agreement text; the existing Korean home subheadline says "바로 연동됩니다" (integrates directly), which contradicts the no-integration wording (plan Open question 4).

Verification after steps 7–16: build route table lists `/templates`, 6 templates, and the zh/ja/ko versions (36 indexable URLs) as prerendered; sitemap has 36 `<loc>` and 180 hreflang alternates and no private routes; robots.txt as specified (preview build: `Disallow: /`, `noindex`, verification tags present when env vars are set); `/llms.txt` 200 `text/plain` with absolute URLs; og:image on home, generator and template pages; JSON-LD script tags 4 (home), 3 (generator), 3 (template); one `<h1>` per page; `/zh/templates/dog-grooming-cancellation-policy` contains 48 小时; `/ja/templates/bilingual-pet-grooming-waiver` contains the Japanese and English agreements; `/templates/nope` and `/zh/dashboard` 404; template pages link to generator, intake demo, 3 related templates and the index; no TF.js script on home or template pages; the lint guard rejects a `@tensorflow/tfjs` import in `HomeView`. Browser: generator inputs survive EN → JA; `/` then `/ja` then "Try intake" opens the intake in Japanese.
Not verified: Lighthouse budgets (LCP/CLS/TBT) were not measured; Schema Markup Validator and Search Console checks need the deployed site.

## Review log

### Checkpoint review after step 6 (codex: REQUEST_CHANGES, agy: REQUEST_CHANGES)

| # | Source | Sev | Finding | Decision | Reason / evidence |
| - | ------ | --- | ------- | -------- | ----------------- |
| 1 | codex | P1 | Switching language (now a navigation) resets the waiver generator to defaults | Fix | Confirmed (cross-root-layout navigation is a full load). Inputs persist per tab via `useSessionState`; browser check: salon name, 24 h and senior-off survive EN → JA and the Japanese text is regenerated. |
| 2 | codex, agy | P2/P1 | Templates nav link 404s at this checkpoint | Reject (transient) | Steps 10–11 add `/templates` and `/[lang]/templates` on this same branch before anything ships; verified 200 after step 11. |
| 3 | agy | P1 (part) | Templates item in the wrong nav position vs plan step 3 | Fix | Moved before the waiver tool. |
| 4 | codex | P2 | Localized generator inserts English no-show fee text and shows "hours" | Fix | Pre-existing but now indexed. Fee stored as `full`/`half`/`flat45` with per-locale labels; hour labels localized. curl: `/ko/waiver-generator` shows 위약금(예약 서비스 금액의 100%) and 48시간. |
| 5 | codex, agy | P2/P3 | A passive visit to `/` stores `en` and blocks `/ja` from carrying Japanese into the intake | Fix | Explicit choice and last marketing locale stored separately (Deviation 9). Browser check reproduces the scenario: intake opens in Japanese. |
| 6 | agy | P2 | Unguarded `localStorage` in `getLocaleSnapshot` / `setLocale` | Fix | All reads and writes go through try/catch helpers. |

### Final review (codex: REQUEST_CHANGES, agy: REQUEST_CHANGES)

| # | Source | Sev | Finding | Decision | Reason / evidence |
| - | ------ | --- | ------- | -------- | ----------------- |
| 1 | codex | P1 | Bilingual halves impose different terms (ja: fee for any 15+ min late arrival; en: only when it cannot be accommodated) | Fix | Confirmed in `waiver-template.ts`. ja/ko clauses aligned with English (Deviation 13); `/ja/templates/bilingual-pet-grooming-waiver` now shows matching late-arrival, skin-aftercare and senior terms. |
| 2 | agy | P1 | Explicit width/height on home images without `height: auto` renders the hero 896 px tall | Fix | Confirmed (regression from step 15). `height: auto` on `.hero-visual-frame img` and `.scenario-card-img`; browser: hero 398×298 and cards 302×227 (4:3), `srcSet` picks the 640 px file at 1024 px. |
| 3 | codex | P1 | Home copy tells salons to paste the link for real clients, but intake is a browser-isolated demo | Fix | Works-alongside copy (4 locales) and `/llms.txt` now say salon accounts are not open yet and the flow can be tried as a public demo. |
| 4 | codex | P1 | "Customise it" opens the general generator with different defaults (100% vs the template's 50%) | Fix | Relabelled in 4 locales as creating your own agreement in the free generator (a separate, general tool). |
| 5 | codex | P2 | FAQ promises free-text translation that demo mode does not do | Fix | Languages FAQ (4 locales) distinguishes the 4-language interface/presets/waiver from AI translation of free-text notes. |
| 6 | codex, agy | P2 | Blocked localStorage makes the in-page switcher do nothing | Fix | In-memory fallback used only when storage access throws (cross-tab sync unchanged). |
| 7 | codex, agy | P2 | Single-clause templates tell readers to replace placeholders that are not in the clause | Fix | First customise bullet of the 4 single-clause slugs (4 locales) now says to add salon name, city and a signature line; full and bilingual keep the replace instruction. |
| 8 | codex, agy | P2/P3 | English labels on localized pages (generator eyebrow, hero caption, scenario breeds, breadcrumb aria-label) | Fix | All localized; curl: no "Free Salon Utility" on `/ko/waiver-generator`, Japanese hero caption on `/ja`, `aria-label="パンくずリスト"`. |
| 9 | codex | P2 | Clipboard failures are silent (template button) or unhandled (generator) | Fix | Both catch the error and show a localized "select and copy manually" message. |
| 10 | agy | P3 | Two AEO cards sit in the three-column steps grid | Fix | New responsive `.two-col-grid`; browser: two equal columns. |

No further round (dev-loop rule). Verification after the fixes: `npm run lint` (0 errors), `npm run build`, 16 HTTP checks (aligned ja/ko clauses on the bilingual and cancellation pages, localized eyebrow/caption/breadcrumb, new customise bullet on single-clause pages only, softened 3-strike wording, availability line in `/llms.txt`, relabelled CTA, sitemap still 36 URLs, 4 JSON-LD blocks on `/ja`, intake 200) and the browser layout check above.
Not verified: clipboard-denied and storage-blocked behaviour in a real browser (code paths only), Lighthouse budgets, native-speaker review of zh/ja/ko copy and the aligned ja/ko agreement text, external validators and Search Console.
