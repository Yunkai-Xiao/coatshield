# UI design system and product-wide UI repair

- Status: implemented (2 review rounds; see Review log). Follow-ups A2 and F1 deferred.
- Date: 2026-12-02
- Task: The owner says the UI has become messy and unprofessional after the SEO, auth and rename releases. Write down a design system, then repair every page against it (all P1 and P2 findings of `docs/design/ui-audit-2026-12-02.md` except A2), and add guards so the drift cannot return.

## Goal

- A salon owner opening the site on a phone or a laptop sees a calm, consistent product site: a header that fits (four short links, one language menu, one button), a working mobile menu, one clear action per screen, no developer text, the same type sizes and spacing everywhere, and Chinese / Japanese / Korean pages that look as deliberate as the English ones.
- A pet parent opening a salon's intake link sees only the salon's page: no GroomShield navigation, footer or sales links. The waiver boxes start empty; they tick them themselves. Every control works with a keyboard and on a 390px phone without sideways scrolling.
- A groomer at the desk sees figures that read as figures, a queue that never shows actions for a pet that is filtered out, tabs that look different from filters, and one primary action per prep card.
- A developer or reviewer has `docs/design/design-system.md` to build and review against, and lint and unit tests fail when someone adds a static inline style, a one-off font size or a low-contrast token.

## Context

Inputs (read these before starting):

- `docs/design/ui-audit-2026-12-02.md`: the merged audit. Finding numbers below (1–18, 8a, 8b, A1–A14) refer to it.
- `docs/design/lessons.md` (L1–L7) and `scripts/review/ui-checklist.md` (rules 1–22): the review bar.
- Screenshots of the current state: `.reviews/claude-ui-design-review-010bf3/ui-audit-1/ui/*.png` and `.reviews/ui-snapshots/before/*.png` (adds intake steps 2–4). Automated baseline: 176 problems in `checks.md`.
- `docs/design/design-system.md` does not exist yet. Step 1 creates it.

What exists today:

- `src/app/globals.css` (889 lines): color, radius and shadow tokens at `:1-35`; no type scale, no spacing scale. `.nav-links { display: none }` at ≤960px (`:864-866`) with no replacement menu. `transition: all` at `:192, :526, :568, :598, :700`. No `:focus-visible`, no `prefers-reduced-motion`. `.stat-value` uses the serif face (`:660-666`). Inputs are 0.94rem (`:494`).
- Two root layouts: `src/app/(default)/layout.tsx` (English marketing pages and all app pages) and `src/app/[lang]/layout.tsx` (`/zh`, `/ja`, `/ko`). Both render `<Navbar />` and `<SiteFooter />` around every page, including the intake.
- `src/components/Navbar.tsx`: intake branch with a hardcoded salon header (`:83-117`); marketing branch with five links, a four-button locale switch, a static Sign in link and a CTA (`:124-203`). The language links are real `<a hrefLang>` on marketing pages and buttons elsewhere; ids `lang-btn-<code>` are used by `tests/e2e/marketing-locale.spec.ts` and `tests/e2e/intake.spec.ts`. The comment at `:193` records that the navbar never calls `/api/v1/me`.
- Sign-in is on only when `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `DATABASE_URL` are all set on the server (`.env.example`, `authService.status()` in `src/server/services/auth.ts:62`). The browser learns it only from `GET /api/v1/me`. UI code may not import `src/server/**` (`eslint.config.mjs`, block 1), and only `src/lib/seo/site.ts` and `metadata.ts` may read (public) env vars (block 4, `PUBLIC_SEO_ENV`).
- `src/components/SiteFooter.tsx`: three unstyled lines and an `llms.txt` link (`:33`).
- `src/components/marketing/HomeView.tsx`: three hero CTAs (`:96-119`), two repeat cards (`:167-186`), bare template `<ul>` (`:273-281`), the `.env.local` note (`:292-331`), locale ternaries for scenario copy (`:38-80`). `Faq.tsx` uses an 820px container. `TemplateView.tsx` mixes 860px and 820px columns. `WaiverGeneratorView.tsx` uses 720/820px columns and bare lists.
- `src/app/(default)/intake/[slug]/page.tsx` (1750 lines, 87 inline styles, 21 `locale === "zh"` branches): waiver boxes default to `true` (`:237-239`); senior clause shown for `isSenior || ageYears >= 9` (`:1608`) but saved only when `isSenior` (`:557`); file inputs are `display: none` (`:812-818`, `:1414-1421`); `var(--surface-muted)` is undefined (`:933`); three breed pickers (`:925-1053`); "Powered by" row and product links (`:1717-1737`); stepper declares `role="tablist"` without tab semantics (`:787`).
- `src/app/(default)/demo/page.tsx` (933 lines, 61 inline styles): `selectedCard` is looked up in all intakes (`:141-144`); four stat cards (`:285-311`); tabs and filters share the button look (`:262-279`, `:322-340`); "AI Engine: DEMO" eyebrow (`:253-255`); hardcoded English flags and zh-only button labels in the detail panel.
- `src/components/WaiverGenerator.tsx`: labels without `htmlFor` (`:264-305`); black "Copy" above rust "Preview e-sign" (`:357-390`); "this exact policy" copy (`src/lib/i18n.ts`, `waiver.upgradeBannerBody`).
- `src/app/(default)/not-found.tsx` exists, but unmatched URLs show Next's bare 404 because the app has two root layouts.
- Tests that touch the UI: `tests/e2e/intake.spec.ts`, `load-errors.spec.ts`, `marketing-locale.spec.ts`, `auth-off.spec.ts`, `tests/e2e-auth/sign-in.spec.ts`, `tests/unit/lint-boundaries.test.ts`. Element ids they use, which must all survive: `clause-cancel-checkbox`, `clause-matting-checkbox`, `coat-photo-input`, `confirm-continue`, `confirm-error`, `confirm-login-link`, `dash-load-error`, `dash-retry-btn`, `dash-stat-total`, `intake-step-tab-1..4`, `lang-btn-<code>`, `login-*`, `no-salon-title`, `owner-name`, `owner-phone`, `prep-card-detail`, `queue-item-<id>`, `salon-load-error`, `salon-retry-btn`, `sample-vaccine-btn`, `sign-out`, `signature-signed-badge`, `signature-unavailable`, `signed-in-email`, `step1-continue-btn`, `step2-continue-btn`, `step3-continue-btn`, `submit-intake-btn`, `success-view-dashboard`, `vaccine-file-input`, `waiver-full-text`, `waiver-signature-canvas`. `scripts/ui/snapshots.mjs` also clicks the step buttons.

Constraints:

- Keep the palette (owner's call). Two token values change for contrast only (A7), see Design.
- Marketing pages stay server-rendered and static; JSON-LD is unchanged; every template link that exists today still exists in the HTML; the language links stay real `<a hrefLang>` anchors.
- Marketing components may not import AI models or server code (lint blocks 3 and 4).
- A2 (store the accepted waiver text) is out of scope.

Next.js 16 guides consulted:

- `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/not-found.md`: `global-not-found.js` (experimental, `experimental.globalNotFound: true`) is the documented way to serve one 404 for unmatched URLs when the app has multiple root layouts; it bypasses layouts, must return a full `<html>` document and import its own global CSS and fonts; Next adds `noindex` itself.
- `.../03-file-conventions/route-groups.md` and `layout.md`: several root layouts are allowed; navigating between them is a full page load; `/` must live in one of the groups (it does: `(default)/page.tsx`).
- `node_modules/next/dist/docs/01-app/02-guides/production-checklist.md` (lists the global 404 as recommended).
- `node_modules/next/dist/server/config-shared.d.ts` confirms `experimental.globalNotFound` exists in the installed 16.4.6.

## Approach

**Foundation first.** Step 1 writes the design system as a document; step 2 turns it into CSS tokens (type scale, spacing scale, widths, CJK stacks, focus, motion); step 3 builds the component classes. Every later step only uses those tokens and classes. Static inline `style` props are moved into classes page by page, and the last step turns on a lint rule that rejects them, plus unit tests that check the tokens (contrast, no `transition: all`, no raw font sizes). That addresses root causes L2 and L3 instead of patching 270 inline styles one at a time.

**CSS stays plain CSS**, split into a few files imported by `globals.css` so both root layouts and the global 404 keep importing one entry file. No Tailwind, no CSS-in-JS, no new dependency.

**Header.** Four nav links, one language menu built on `<details>` (works before hydration, links stay crawlable anchors), one primary button, and a menu button below 900px. Sign in appears only when a public build-time flag says accounts are open (see below).

**Intake gets its own root layout** in a new route group `src/app/(salon)/`, so the marketing header and footer are not in the tree at all (L5). The URL `/intake/[slug]` does not change.

**One 404** through `global-not-found.tsx`.

**Sign-in link.** The navbar still does not call `/api/v1/me`. A new public flag `NEXT_PUBLIC_SIGN_IN_ENABLED` (read in `src/lib/seo/site.ts`, the file already allowed to read public env vars) decides at build time whether the header and footer show "Sign in". Default: off, which matches the marketing copy ("Salon accounts are not open yet"). `/login` keeps working by URL and for the `/dashboard` redirect either way.

Rejected alternatives:

- *Call `/api/v1/me` from the navbar to decide.* Rejected: it adds a request (and, with a cookie, a database read) to every static marketing page view and makes the header flicker; the existing comment records this as deliberate.
- *Derive the flag from `SUPABASE_URL` in a layout.* Rejected: UI code may not import `src/server/**`, the lint allowlist for env reads is "public, non-secret names only", and the browser-test suites reuse one build made without those variables.
- *Hide the footer on the intake with a pathname check inside the shared layout.* Rejected: this is the pattern that failed (L5); a separate layout cannot leak marketing chrome.
- *Tailwind or a component library.* Rejected: a rewrite of every page for no user-visible gain; the problem is missing scales and missing review, not the technology.
- *Loading Noto Serif SC/JP/KR as web fonts for CJK headings.* Rejected for now (large downloads, longer builds); CJK headings use the system sans CJK face at bold weight, which is consistent on every OS. Listed under Open questions.

## Design

### Tokens (added to `:root`; names are final)

Type scale (root 16px). Only these sizes may appear in CSS:

| Token | Size | Use |
| :--- | :--- | :--- |
| `--text-xs` | 0.75rem (12px) | badges only |
| `--text-sm` | 0.8125rem (13px) | meta, captions, help text |
| `--text-ui` | 0.875rem (14px) | buttons, nav, labels, chips, tabs, dense UI text |
| `--text-body` | 1rem (16px) | body text, inputs (never smaller: iOS zoom) |
| `--text-lead` | 1.125rem (18px) | lead paragraph under an h1/h2 |
| `--text-title` | 1.25rem (20px) | h3, card titles, pet names in lists (sans, 600) |
| `--text-page` | clamp(1.625rem, 1.3rem + 1.4vw, 2rem) | h1 of app pages (intake, desk, login, 404) and of template / tool pages |
| `--text-h2` | clamp(1.75rem, 1.3rem + 1.9vw, 2.375rem) | marketing section headings |
| `--text-h1` | clamp(2.25rem, 1.4rem + 3.6vw, 3.75rem) | home hero only |

Line heights: `--leading-tight: 1.1` (h1), `--leading-snug: 1.25` (h2, h3, page titles), `--leading-body: 1.6`, CJK body 1.75 and CJK headings 1.35 (set by `:lang()` rules).

Fonts: `--font-display` (Cormorant, with `font-variant-numeric: lining-nums`) for `h1` and `h2` only; `--font-sans` (Plus Jakarta Sans) for everything else. Figures that are compared use the class `.num` (`font-family: var(--font-sans); font-variant-numeric: tabular-nums lining-nums; white-space: nowrap`).

CJK (`:lang(zh)`, `:lang(ja)`, `:lang(ko)`): `--font-display` and `--font-sans` both become the language's system sans stack, headings at weight 700 with `letter-spacing: 0`:

- zh: `"PingFang SC", "Noto Sans SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif`
- ja: `"Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans JP", "Noto Sans CJK JP", "Yu Gothic", Meiryo, sans-serif`
- ko: `"Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", sans-serif`; plus `word-break: keep-all; overflow-wrap: break-word` on `:lang(ko)`.
- Latin text inside CJK pages still gets Jakarta: put `var(--font-jakarta)` first in each stack.

Spacing scale (4px base): `--space-1: 4px`, `--space-2: 8px`, `--space-3: 12px`, `--space-4: 16px`, `--space-5: 20px`, `--space-6: 24px`, `--space-8: 32px`, `--space-10: 40px`, `--space-12: 48px`, `--space-16: 64px`. Section rhythm: `--section-y: clamp(48px, 7vw, 80px)`. Page gutter: `--gutter: 24px` (16px at ≤640px).

Widths: `--w-page: 1180px` (`.container`), `--w-narrow: 780px` (`.container-narrow`: intake, template page), `--w-auth: 480px` (`.container-auth`), `--measure: 68ch` (`.measure`, max width of running text; 36em for CJK).

Color changes (contrast only, A7): `--ink-muted: #6b665e` (was `#847e74`; about 5.3:1 on canvas, 4.9:1 on `--bg-muted`), `--amber: #8a5712` (was `#9f6718`; about 5.4:1 on `--amber-soft`). Inactive step tabs use `--ink-secondary`. Remove `--shadow-hover`; keep `--shadow-card` for floating elements only (language menu, mobile menu, hero prep card).

Focus: `:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }` on every interactive element; inputs keep their accent border and ring. Motion: no `transition: all`; only `background-color`, `border-color`, `color`, `opacity`, `transform`, `box-shadow`; a `@media (prefers-reduced-motion: reduce)` block sets `transition: none`, `animation: none` and `scroll-behavior: auto`.

### Components (CSS classes; all go into the design-system doc)

| Class | Rule |
| :--- | :--- |
| `.btn` + `.btn-primary` | Ink fill. **The only primary style**, at most one per view. `min-height: 44px`, `--text-ui`, `white-space: nowrap`. |
| `.btn-secondary` | Outline on surface. |
| `.btn-quiet` | Text-only (replaces `.btn-ghost`). |
| `.btn-sm` | 36px high on fine pointers, 44px under `@media (pointer: coarse)`. |
| `.btn-block` | Full width (mobile action rows). |
| `.btn-accent` | **Deleted.** Terracotta is too close to the "high risk" rust to be a button color. Every use becomes primary or secondary as listed per page. Accent stays for links in prose, focus rings, selected borders and step numbers. |
| `.chip` | Filter / suggestion toggle: pill, outline; pressed state = ink border + `--bg-muted`, with `aria-pressed`. |
| `.tabs` / `.tab` | Underline tabs (`role="tablist"`, `role="tab"`, `aria-selected`, arrow-key support not required; each tab is a button). Look different from chips. |
| `.segmented` | Small segmented control for 2–4 short options (card language on the desk, draw/type on the signature). `role="group"` + `aria-pressed`. |
| `.badge` + `-sage/-amber/-rust/-neutral` | Status only. `--text-xs`, `white-space: nowrap`. Max two per card. Sage / amber / rust mean low / moderate / high risk or ok / attention / problem, nothing else. |
| `.panel` | The one card style: surface, hairline border, `--radius-lg`, **no shadow**. Replaces `.surface-card`. |
| `.panel-muted` | Muted background block inside a panel (replaces `.surface-muted`, `.info-block`). |
| `.notice` + `-info/-warn/-error` | Inline messages. `-warn` is the demo banner; `-error` replaces `.inline-alert` and the inline error box. Icon + text, never color alone. |
| `.field`, `.input`, `.select`, `.textarea`, `.check-row` | Form controls at `--text-body`; label above (`--text-ui`, 600); help text `--text-sm`. `.check-row` is a full-row label at least 44px high. |
| `.visually-hidden` | For file inputs and screen-reader text; the control stays focusable. |
| `.link-card` (in `.link-card-grid`) | A whole-card link: title (`--text-title`), one sentence, hairline border, hover = border-strong. Used for template links everywhere. |
| `.faq` / `.faq-item` | `<details>` / `<summary>` list with a chevron that rotates (`transform`); hairline between items. |
| `.steps` | Numbered `<ol>`: number in accent sans figures, title `--text-title`, text. Hairline on top of each step, no card. |
| `.summary-row` | Compact inline figures (`<dl>`): label `--text-sm` muted, value `.num` 600. |
| `.estimate` | Grid of labelled figures (`repeat(auto-fit, minmax(120px, 1fr))`); each value `.num`. |
| `.meta-grid` | `<dl>` of label/value pairs (replaces middle-dot meta strings). |
| `.cta-band` | Muted band with a heading, one sentence and one or two buttons; stacks on mobile with `.btn-block`. |
| `.breadcrumb` | `<ol>` with `/` separators drawn in CSS. |
| `.kicker` | Plain sentence-case line above an h1 (`--text-ui`, `--ink-secondary`). Replaces `.eyebrow`: no capitals, no tracking. Used only where it says who the page is for. |
| `.stack-*`, `.cluster`, `.split` | Layout helpers: vertical stack with a scale gap (`.stack-2/3/4/6`), wrapping row (`.cluster`), space-between row that stacks at ≤640px (`.split`). These replace the inline flex objects. |

Template chrome removed everywhere: tracked all-caps eyebrows and `.info-block h3` capitals, middle-dot meta strings (become `.meta-grid` or separate lines), arrow icons on links and buttons (kept only on the intake's Back / Continue, where they show direction), identical shadowed cards (only `.panel` without shadow; the how-it-works steps and FAQ are not cards).

### Names (one name per destination, all four locales)

| Thing | en | zh | ja | ko | i18n key |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Home | Overview | 产品概览 | 概要 | 소개 | `nav.overview` |
| `/demo` | Groomer desk | 美容师工作台 | トリマーデスク | 미용사 데스크 | `nav.dashboard` |
| `/templates` | Templates | 协议模板 | テンプレート | 양식 모음 | `nav.templates` |
| `/waiver-generator` | Waiver generator | 协议生成器 | 同意書ジェネレーター | 동의서 생성기 | `nav.waiverTool` |
| `/intake/kumo-atelier` | Intake demo | 预检演示 | 事前チェックのデモ | 사전 체크 데모 | `nav.intakeDemo` |
| Header / hero button | Try the intake demo | 体验预检演示 | 事前チェックを試す | 사전 체크 체험하기 | `nav.tryIntake` |
| Desk button | Open the groomer desk | 打开美容师工作台 | トリマーデスクを開く | 미용사 데스크 열기 | `home.ctaSecondary` |
| Sign in | Sign in | 登录 | ログイン | 로그인 | `nav.signIn` |
| Menu button | Menu | 菜单 | メニュー | 메뉴 | `nav.menu` (new) |
| Language menu label | Language | 语言 | 言語 | 언어 | `nav.language` (new) |

Every button, link and nav item that leads to one of these destinations uses exactly this wording (`home.ctaPrimary` = `nav.tryIntake`; `dashboard.title` = `nav.dashboard`; `waiver.upgradeCta`, `templateUi.ctaIntake` and the 404 use the same names). Page `h1`s may be longer (the generator's SEO title stays).

### Shared shell

**Header** (`home-*-01.png`, every `*-desktop-01`, `*-laptop-01`, `*-mobile-01`):

- ≥900px: `[G GroomShield]  Overview · Groomer desk · Templates · Waiver generator` on the left; on the right `[🌐 EN ▾]`, `Sign in` (only if the flag is on, `.btn-quiet`), `[Try the intake demo]` (`.btn-primary.btn-sm`, id `nav-cta-intake`). Height 64px. Nav links are `--text-ui`, `white-space: nowrap`, active link = ink text with a 2px ink underline and `aria-current="page"` (no black pill).
- <900px: `[G GroomShield]` left; `[🌐 EN ▾]` and a 44×44 menu button (`id="nav-menu-btn"`, `aria-expanded`, `aria-controls="mobile-nav"`, label `nav.menu`) right. The header button and nav are not in the row. The menu button opens `#mobile-nav`: a panel under the header, full width, `--shadow-card`, with the four links as 48px rows, Sign in (if on), then the primary button full width. Esc closes it and returns focus to the menu button; it closes on navigation and on a click outside.
- Language menu (`<details class="lang-menu">`, `<summary id="lang-menu-btn">` showing a globe icon, the current `LOCALE_LABELS` value and a chevron; accessible name `nav.language`): a small popover list of the four languages by full name (`LOCALE_FULL_NAMES`), each with id `lang-btn-<code>`; the current one has `aria-current="true"` and a check icon. On marketing pages the items are `<a href hrefLang lang>`; on app pages they are buttons that call `setLocale` and close the menu. Esc and outside click close it.
- Primary action of the header: "Try the intake demo".

**Footer** (last tile of every marketing and desk page):

- Desktop: four columns in `.container`. (1) brand mark, one-sentence tagline, the "used alongside" line; (2) "Product": Overview, Intake demo, Groomer desk, and Sign in if the flag is on; (3) "Free tools": Waiver generator, Templates; (4) "Language": English, 简体中文, 日本語, 한국어 as `<a hrefLang>` to `/`, `/zh`, `/ja`, `/ko`. Below, a hairline and `© 2026 GroomShield`. No `llms.txt` link (the file itself stays).
- 390px: brand block full width, then the three link groups in two columns, then the copyright line. Links are 44px tall on touch.

**Intake shell** (`intake*-*.png`): header with the salon emblem, name and one location line (no middle dot: "Cambie Village, Vancouver") on the left and the language menu on the right; `<main>`; no footer. The demo notice sits at the top of the page content and carries the two demo-tour links.

**404** (`not-found-*.png`): the brand mark linking to `/`, `h1` "Page not found", one sentence, primary "Back to the overview", secondary "Templates", and a line of four language home links. Centered in `.container-auth`, same canvas and fonts as the site.

### Pages

**Home** (`home-*`, `home-zh-*`, `home-ja-*`, `home-ko-*`; desktop five tiles become about four, mobile eight become about six):

1. Hero, two columns at ≥900px (text 7/12, visual 5/12), one column below (text, then visual). Text: `.kicker` (the audience line), `h1`, lead (`.measure`), then **one primary** `Try the intake demo` (id `hero-cta-intake`) and one secondary `Open the groomer desk` (id `hero-cta-dashboard`); the waiver-generator button is removed from the hero. The trust line follows in `--text-sm`. On 390px the two buttons are full width, stacked.
   Visual: the **prep card preview**, the product's own element: a `.panel` with `--shadow-card` containing the existing hero photo (same file, `alt`, `fetchPriority`), then name "Mochi", breed line, one sage badge "Low matting risk", an `.estimate` row (Price `$115–$130 CAD`, Time `110 min`), and a three-line check list (cut style, vaccines, signed waiver) and the salon line. Values match seed card `cs-102`.
2. How it works: `h2`, lead, `.steps` (three columns ≥900px, one column below). No cards.
3. What is GroomShield: two columns at ≥900px (`h2` left 4/12; right 8/12 the two `entityLong` paragraphs, then `h3` "Works alongside your booking software" and its paragraph); one column below. Plain text, no cards. All existing SEO text stays in the HTML.
4. Sample cases: `h2` + lead on the left, `Open the groomer desk` (`.btn-secondary.btn-sm`) on the right (below the lead on mobile). Three `.link-card`s with photo: one risk badge, name (`--text-title`), breed line, three facts as a list. The whole card links to `/demo?selected=<id>`; no "try" button, no language badge.
5. Templates: `h2`, "All templates" text link on the right, `.link-card-grid` of the six templates (three columns ≥900px, two at 640–899px, one below).
6. FAQ: two columns at ≥900px (`h2` left 4/12, `.faq` right 8/12), one column below.
7. Closing `.cta-band`: heading "Try it with a sample dog", sentence "The demo uses made-up data and needs no account.", primary `Try the intake demo`, secondary `Waiver generator`. The `.env.local` panel is deleted.

**Templates index** (`templates-*`): `h1` (`--text-page`), intro (`.measure`), `.link-card-grid` (3 / 2 / 1 columns), `.cta-band` with heading = current `ctaGenerator` sentence and primary `Waiver generator`.

**Template page** (`template-*`): everything in one `.container-narrow` column, so the breadcrumb, title, template, FAQ and callout share a left edge (finding 10). Order: `.breadcrumb`; `h1`; lead; "Last updated" line (`--text-sm`); legal note as `.notice-info`; `.split` with `h2` "The template" and the copy button (`.btn-secondary.btn-sm`, the page's primary task but a quiet control next to the text); `.policy-paper`; `h2` "What to customise" + list; `.faq`; `.cta-band` (heading = `ctaGenerator` sentence; primary `Waiver generator`; secondary `See the signing step`; both `.btn-block` at ≤640px, which fixes A5); `h2` "Related templates" + `.link-card-grid` (two columns, one on mobile) + "All templates" link.

**Waiver generator** (`waiver-generator-*`): `h1` (`--text-page`) and subtitle (`.measure`), no eyebrow. Tool: form `.panel` 380px left and paper right at ≥900px; stacked below (form, then paper). Form actions: primary `Copy policy text` (id `copy-waiver-btn`), secondary `Print / save as PDF` (id `print-waiver-btn`); the "Preview e-sign" link is removed. Under the paper, a `.cta-band` with the upgrade copy and one secondary `Try the intake demo`. Then, sharing the page's left edge: how-to as `.steps` (four, two columns ≥900px), `.faq` (two-column layout as on home), related templates as `.link-card-grid`.

**Intake** (`intake-*`, `intake-step2-*`, `intake-step3-*`, `intake-step4-*`): `.container-narrow`. Demo notice; `h1` (`--text-page`); subtitle; stepper as an `<ol>` of four buttons (four columns ≥640px, 2×2 below; current step `aria-current="step"`, done steps sage with a check icon); one `.panel` with the step. Action row at the bottom of every step: Back (`.btn-secondary`) left, the step's **one primary** right; at ≤640px they stack full width, primary first.

- Step 1: photo dropzone (focusable input, visible focus ring on the dropzone) with the photo thumbnail and one status line; sample pets as `.chip`s with avatars under a "Try a sample pet" label; then the form grid: Pet name, **Breed** (one `select`, id `pet-breed-select`; when the photo check found more than one candidate, a row of `.chip` suggestions labelled "From your photo" sits directly under the select), Weight, Age, Weeks since last groom, Brushing. The estimate appears in a `.panel-muted` with an `.estimate` row. Buttons: secondary `Check coat & estimate` (id `run-coat-analysis-btn`), primary `Continue` (id `step1-continue-btn`). The popular-breed chip row is removed.
- Step 2: preset options (two columns ≥640px), fields with real labels, temperament `.check-row`s. Primary `Continue`.
- Step 3: `Upload vaccine record` is a `.btn-secondary` label around a visually hidden, focusable input; `Use sample record` is `.btn-quiet`. The result shows labelled dates in a `.meta-grid`, with a "Sample" badge and the explanation as text. Primary `Continue` / `Skip for now`.
- Step 4: agreement box (scrollable, "Show full text" toggle as `.btn-quiet`), the clause `.check-row`s **unchecked**, contact fields (`type="tel"` / `type="email"`, `autocomplete`), signature pad, error notice directly above the action row. Primary `Sign & send` (id `submit-intake-btn`).
- Success: check icon, `h1`, sentence, receipt `.panel-muted` (signed-by line, signature image, `View signed agreement` and `Print / save PDF` as secondary / quiet), `Submit another pet` (`.btn-quiet`), and a demo notice holding the one primary `Open this card in the groomer desk` (id `success-view-dashboard`).

**Groomer desk** (`demo-desk-*`): demo notice; `.split` with `h1` "Groomer desk" + salon name line on the left and `.tabs` (`Prep cards (3)`, `Salon link & policies`; ids `dash-tab-queue`, `dash-tab-settings`) on the right (tabs move under the title at ≤640px). The "AI Engine" text and the four stat cards are removed.

- Queue tab: one row with the four filter `.chip`s on the left and the `.summary-row` on the right (`3 cards`, `1 matting alert`, `1 quiet slot`, `2 vaccines verified`; the first value keeps id `dash-stat-total`); the summary wraps under the chips on mobile. Below: `340px | 1fr` at ≥900px (queue left, detail right); one column below (queue, then detail; choosing a card scrolls the detail into view).
- Queue card: thumbnail; line 1 name (`--text-ui`, 600) and the short risk badge ("High"); line 2 breed and weight, one line with ellipsis; line 3 owner name with ellipsis and the short status badge. Two badges, both `nowrap`. Selected card: ink border and `aria-current="true"`.
- Detail panel: photo; two badges (status, risk); pet name (`--text-title`, sans) with the breed on the next line; `.meta-grid` (Weight, Age, Last groom, Owner, Phone, Preferred time, Written in). Then "Show card in" + `.segmented` language control. Then blocks in a two-column grid (one column ≤640px), each a `.panel-muted` with an `h3` in `--text-ui` 600 (no capitals): Coat & estimate (`.estimate`: Price, Time, Dematting; then the summary and a "Next step:" line), Cut & style, Handling (a plain list with a colored dot and text, not badges), Vaccines, Signed waiver (a check list, signature image, `View signed agreement` secondary, `Print` quiet).
- Actions, bottom of the panel: **one primary** `Approve standard slot` (id `action-approve-slot`), secondary `Assign quiet slot` (id `action-quiet-slot`), secondary `Flag for a call` (id `action-call-needed`); stacked full width at ≤640px.
- Empty filter result: a `.panel-muted` saying "No prep cards match this filter." and no detail panel.
- Settings tab: two `.panel`s side by side (stacked on mobile): policies form with labelled fields and primary `Save salon policies`; share link with a read-only field, secondary `Copy intake link` and the QR code.

**Sign-in, confirm and signed-in pages** (`login-*`, `dashboard-*`): one `.panel` in `.container-auth`, `h1` in `--text-page`, one primary button per state. The "accounts are not open" state: title, sentence, primary `Open the groomer desk` (id `login-open-demo`), secondary `Try the intake demo`.

### Copy (final English; zh / ja / ko in the same step that adds the key)

- Names: the table above.
- Home closing band, prep card labels, footer column titles, 404 and the short badge / status / meta labels: listed in the step that introduces them.
- Removed: `home.apiNoteTitle`, `home.apiNoteBody`, `home.ctaWaiver`, `home.tryScenario`, `generatorEyebrow`, `nav` wording variants, the "Powered by" row, "AI Engine: …", `llms.txt` in navigation.
- CJK length check: every nav label is at most 10 full-width characters; every button label at most 12.

## Steps

Run `npm run lint` and `npm run typecheck` after every step. Steps 2–17 each end with the app still building. "Snapshots" means `npm run ui:snapshots -- http://localhost:3000 .reviews/ui-snapshots/after` against `npm run dev`.

1. **Write the design system document**
   - Files: `docs/design/design-system.md` (new).
   - Change: sections in this order: Principles (five lines: one primary action per view; serif for h1/h2 only; decoration must carry information; the intake is the salon's page; test zh/ja/ko and 390px first); Tokens (the color list from `globals.css` with the two changed values, type scale, line heights, fonts, CJK stacks, spacing, widths, radius, shadow, focus, motion: copy the tables from this plan's Design section); Components (the class table above, each with its states: default, hover, focus-visible, pressed/selected, disabled, and a short HTML example); Page patterns (marketing page, tool page, template page, intake step, desk, auth card, 404: outer container, section rhythm, where the primary action sits, the 390px behaviour); Names (the table above); CJK rules; Do / don't (from checklist rules 9–17 and lessons L2–L7, including "no static inline styles", "no new font size", "no `.btn-primary` twice in a view", "consent boxes start unchecked"); How to add a token or component (edit this file in the same change).
   - Done when: the file exists and every token and class named in this plan appears in it.

2. **Tokens and base styles**
   - Files: `src/app/globals.css`; new `src/app/styles/tokens.css`, `base.css`, `components.css`, `layout.css`, `marketing.css`, `intake.css`, `desk.css`; `src/lib/fonts.ts`.
   - Change: `globals.css` becomes only `@import` lines for the seven files in that order. Move the existing rules into the matching file unchanged first, then: add the tokens from Design to `tokens.css` (including `--font-display`; keep `--font-serif` as an alias until step 17); change `--ink-muted` and `--amber`; in `base.css` set `body` to `--text-body` / `--leading-body`, `h1, h2 { font-family: var(--font-display); font-variant-numeric: lining-nums; }`, `h3, h4 { font-family: var(--font-sans); }`, add the `:lang(zh|ja|ko)` rules, `:focus-visible`, the reduced-motion block, `.visually-hidden`, `.num`, `.measure`; add `.container-auth`; `.container` and `.container-narrow` use `--w-page` / `--w-narrow` and `padding-inline: var(--gutter)`. Replace every `transition: all` with the listed properties. Set `.input, .select, .textarea { font-size: var(--text-body); min-height: 44px; }`. Replace every `font-size` value in the CSS with a `--text-*` token (nearest size; nothing below 12px). `.display-title` → `--text-h1`, `.section-title` → `--text-h2`, add `.page-title` (`--text-page`, display font), `.card-title` → sans `--text-title` 600. `.stat-value` → `.num`. `fonts.ts` is not changed in this step (unused weights are removed in step 17).
   - Done when: `npm run build` passes; `grep -n "transition: all" src/app -r` finds nothing; `grep -nE "font-size:\s*[0-9.]" src/app/styles -r` finds only lines inside `tokens.css`; opening `/` and `/zh` in the dev server shows lining figures in headings ("60-second", not "6o-second") and CJK headings in a sans face.

3. **Component classes**
   - Files: `src/app/styles/components.css`, `layout.css`.
   - Change: add the classes from the component table (`.btn-quiet`, `.btn-block`, `.chip`, `.tabs`/`.tab`, `.segmented`, `.panel`, `.panel-muted`, `.notice*`, `.link-card*`, `.faq*`, `.steps`, `.summary-row`, `.estimate`, `.meta-grid`, `.cta-band`, `.breadcrumb`, `.kicker`, `.stack-*`, `.cluster`, `.split`, `.check-list`, `.flag-list`). `.btn` gets `min-height: 44px`; `.btn-sm` 36px with the `pointer: coarse` override; `.badge` gets `white-space: nowrap` and `--text-xs`. Keep the old classes (`.surface-card`, `.surface-muted`, `.btn-accent`, `.btn-ghost`, `.eyebrow`, `.info-block`, `.inline-alert`, `.locale-switcher`) for now; step 17 deletes them.
   - Done when: build passes; each new class is documented in `design-system.md`.

4. **Names and the string helper**
   - Files: `src/lib/i18n.ts`.
   - Change: add `export function fmt(template: string, vars: Record<string, string | number>): string` replacing `{name}` placeholders. Apply the Names table in all four locales (`nav.*`, `home.ctaPrimary`, `home.ctaSecondary`, `dashboard.title`, `waiver.upgradeCta`); add `nav.menu`, `nav.language`, `nav.closeMenu` ("Close menu"). (`home.ctaWaiver`, `home.tryScenario`, `home.apiNoteTitle` and `home.apiNoteBody` are deleted in step 9, together with their last uses.)
   - Done when: typecheck passes; `tests/unit` pass; a new `tests/unit/i18n-names.test.ts` asserts, for each locale, `home.ctaPrimary === nav.tryIntake` and `dashboard.title === nav.dashboard`, and that all four locales have the same key set (deep).

5. **Header: nav, language menu, mobile menu, sign-in flag**
   - Files: `src/components/Navbar.tsx`; new `src/components/LanguageMenu.tsx`, `src/components/MobileNav.tsx`; `src/components/LocaleProvider.tsx`; `src/lib/seo/site.ts`; `eslint.config.mjs` (`PUBLIC_SEO_ENV`); `.env.example`; `src/app/styles/layout.css`.
   - Change:
     - `site.ts`: `export const SIGN_IN_LINK_ENABLED = process.env.NEXT_PUBLIC_SIGN_IN_ENABLED === "1";` with a comment (build-time; set it in Vercel together with the Supabase variables; the navbar still never calls `/api/v1/me`). Add the name to `PUBLIC_SEO_ENV` and document it in `.env.example` under "Accounts".
     - `LanguageMenu.tsx` (client): props `mode: "links" | "buttons"` and `unprefixed: string`. Renders the `<details>` described in Design. In `links` mode each item is `<Link href={localizedPath(code, unprefixed)} hrefLang={HREFLANG[code]} lang={HTML_LANG[code]} id={"lang-btn-" + code} onClick={() => setLocale(code)}>`; in `buttons` mode a `<button type="button" id=...>` that calls `setLocale(code)` and sets `details.open = false`. A `useEffect` closes it on Esc (focus back to the summary) and on pointer-down outside.
     - `MobileNav.tsx` (client): the menu button and the `#mobile-nav` panel described in Design; state in the component; closes on `usePathname()` change, Esc (focus returns to the button) and outside click.
     - `Navbar.tsx`: remove the intake branch (step 7 replaces it). Links: Overview, Groomer desk, Templates, Waiver generator, with `aria-current="page"` on the active one. Right side: `<LanguageMenu mode={onMarketing ? "links" : "buttons"} />`, the Sign in link (id `nav-sign-in`, only when `SIGN_IN_LINK_ENABLED`), the primary button (id `nav-cta-intake`). Below 900px the nav, Sign in and the button are hidden by CSS and `<MobileNav>` shows. No inline styles.
     - `LocaleProvider.tsx`: add an effect `document.documentElement.lang = HTML_LANG[locale]` (A13), so `:lang()` rules and screen readers follow an in-place switch.
     - CSS: `.site-header` 64px; `.nav-link` underline active state; `.lang-menu` popover; `.mobile-nav`; breakpoint `@media (max-width: 899px)`. Remove the `.nav-links { display: none }` rule at 960px.
   - Done when: at 1440, 1024 and 390px in en, zh, ja and ko no header label wraps and the page does not scroll sideways; at 390px the menu opens, lists four links and the button, Esc closes it and focus is on the menu button; on `/` the page source contains `<a ... hreflang="zh-Hans" ... id="lang-btn-zh"`; after choosing 日本語 on `/demo`, `document.documentElement.lang === "ja"`. Screenshots that change: every `*-01.png`.

6. **Footer**
   - Files: `src/components/SiteFooter.tsx`; `src/content/marketing/types.ts`, `en.ts`, `zh.ts`, `ja.ts`, `ko.ts`; `src/app/styles/layout.css`.
   - Change: the layout from Design. `footer` content type becomes `{ tagline; worksWith; productTitle; toolsTitle; languageTitle; copyright }` (remove `linksTitle`); en: tagline "Pre-groom intake and signed matting waivers for pet grooming salons, in four languages.", `productTitle` "Product", `toolsTitle` "Free tools", `languageTitle` "Language", `copyright` "© 2026 GroomShield". Link labels come from `UI[locale].nav`. Sign in link only when `SIGN_IN_LINK_ENABLED`. Remove the `llms.txt` link. No inline styles.
   - Done when: the last tile of `home-desktop`, `home-mobile`, `home-zh-mobile`, `demo-desk-mobile` shows the new footer with no wrapped link; `tests/unit/seo/*` pass.

7. **Salon-branded intake shell**
   - Files: move `src/app/(default)/intake/layout.tsx` and `src/app/(default)/intake/[slug]/page.tsx` to `src/app/(salon)/intake/…` (use `git mv`); new `src/app/(salon)/layout.tsx`; new `src/components/SalonHeader.tsx`; `src/components/DemoBanner.tsx`; `src/app/(default)/layout.tsx` comment; `src/lib/i18n.ts` (`demo.tourDesk` = `nav.dashboard` wording "Open the groomer desk", `demo.tourSite` "About GroomShield", four locales).
   - Change: `(salon)/layout.tsx` is a root layout: `<html lang="en" className={fontClassName}>`, `globals.css`, `LocaleProvider`, `<SalonHeader />`, `<main>`, the same `VercelInsights` line as the default layout, `metadata` from the intake layout (keep `NOINDEX`). No `Navbar`, no `SiteFooter`. `SalonHeader` (client): emblem "K", "Kumo Pet Atelier", "Cambie Village, Vancouver" (still hardcoded: single demo salon until tenancy), and `<LanguageMenu mode="buttons" />`. `DemoBanner` gets an optional prop `tour?: boolean`; when true it appends two links inside the notice: `/demo` (`demo.tourDesk`) and `/` (`demo.tourSite`). In the intake page pass `tour` and delete the "Powered by" row and its links (`:1717-1737`) and the `SITE_NAME` import.
   - Done when: `/intake/kumo-atelier` shows no GroomShield header nav, no footer, no "Powered by"; the only links off the page are the two inside the demo notice (and `success-view-dashboard` after submitting); `curl -I /intake/kumo-atelier` still has `X-Robots-Tag: noindex, nofollow`. Screenshots: all `intake*-*.png`.

8. **One branded 404**
   - Files: `next.config.ts`; new `src/app/global-not-found.tsx`; new `src/components/NotFoundBody.tsx` (server, no hooks); `src/app/(default)/not-found.tsx`.
   - Change: `experimental: { globalNotFound: true }`. `NotFoundBody` renders the Design above with classes only; English text ("Page not found", "The page you are looking for does not exist or has moved.", "Back to the overview", "Templates") plus the four language home links labelled with `LOCALE_FULL_NAMES`. `global-not-found.tsx` imports `./globals.css` and `fontClassName`, exports `metadata = { title: "Page not found" }`, and returns `<html lang="en" className={fontClassName}><body><main><NotFoundBody /></main></body></html>`. `(default)/not-found.tsx` (used by `notFound()` inside the default layout) renders `<NotFoundBody />`.
   - Done when: with `npm run build && npm start`, each of `/this-page-does-not-exist`, `/xx`, `/zh/nope`, `/templates/nope` and `/ja/templates/nope` answers 404 with the branded page (`curl -s -o /dev/null -w "%{http_code}"` and the HTML contains "Page not found" and `href="/zh"`). If one of them still shows Next's default page, add `src/app/[lang]/not-found.tsx` rendering `<NotFoundBody />` and record which URL needed it. Screenshots: `not-found-*.png`.

9. **Home**
   - Files: `src/components/marketing/HomeView.tsx`; new `src/components/marketing/PrepCardPreview.tsx`, `src/components/marketing/TemplateLinkCards.tsx`; `src/components/marketing/Faq.tsx`; `src/lib/i18n.ts`; `src/app/styles/marketing.css`.
   - Change: the seven sections from Design, classes only.
     - `i18n.ts` `home`: add `prepCard: { name; breed; price; time; priceLabel; timeLabel; facts: [string, string, string]; salon }` (en: "Mochi", "Toy Poodle, 8 lbs", "$115–$130 CAD", "110 min", "Price", "Time", ["Japanese round trim", "Vaccines verified", "Waiver signed"], "Kumo Pet Atelier, Vancouver"); `scenarios: { name; breed; badge; facts: [string, string, string] }[]` with the three cases (move the text out of `HERO_CAPTION`, `SCENARIO_BREEDS` and the `locale === …` ternaries; split each middle-dot string into three facts); `closingTitle`, `closingBody` (Design copy); `allTemplates` stays in `templateUi`. Step numbers in `home.steps` become "1", "2", "3".
     - `PrepCardPreview` (server): the hero visual; takes `locale`; uses the existing `<img>` attributes from `HomeView.tsx:122-131`.
     - `TemplateLinkCards` (server): props `locale`, `slugs`, `columns: 2 | 3`; renders `<ul class="link-card-grid">` with one `<a class="link-card">` per slug (title + first sentence of `copy.answer`; move `firstSentence` here from `TemplatesIndexView.tsx`).
     - `Faq`: props `heading`, `items`, `layout: "split" | "stack"`; renders `<details class="faq-item">` per item with `<summary>` = question and the answer in a `<p>`; no own container (the caller provides the section and container). All closed by default.
     - Scenario cards: `<a class="link-card">` with `<img>`; ids for the risk colors come from the `badge-*` classes as today.
     - Delete the two repeat cards, the bare `<ul>`, the API note section and the unused imports; delete `home.ctaWaiver`, `home.tryScenario`, `home.apiNoteTitle` and `home.apiNoteBody` from the `UIStrings` type and all four locales. Keep the four `<JsonLd>` lines unchanged.
   - Done when: `/`, `/zh`, `/ja`, `/ko` render with one `.btn-primary` in the hero and one in the closing band (plus the header's); the HTML still contains all six `/templates/<slug>` links, both `entityLong` paragraphs and every FAQ answer (`curl -s / | grep -c "<details"` = 6); `grep -c "style={{" src/components/marketing/HomeView.tsx` = 0; no `.env` text. Screenshots: all `home-*`, `home-zh-*`, `home-ja-*`, `home-ko-*`.

10. **Templates index and template page**
    - Files: `src/components/marketing/TemplatesIndexView.tsx`, `TemplateView.tsx`, `CopyButton.tsx`; `src/content/marketing/types.ts` and the four locale files; `src/app/styles/marketing.css`.
    - Change: the layouts from Design. `templateUi` gets `signingStep` (en "See the signing step") replacing `ctaIntake`; `ctaGenerator` stays and becomes the `.cta-band` heading; buttons use `UI[locale].nav.waiverTool` and `templateUi.signingStep`. Breadcrumb as `<nav aria-label><ol class="breadcrumb">`. The "updated" line and the legal note become two elements (`<p class="text-sm">` and `.notice-info`). The bilingual block heading uses `fmt`-style composition without a middle dot ("English version"). `.policy-paper` block headings are `h3` in sans. Related templates via `TemplateLinkCards` (`columns={2}`). `Faq` with `layout="stack"`. `CopyButton`: classes only.
    - Done when: on `/templates/dog-grooming-matting-waiver` at 390px nothing overflows (A5) and the left edges of breadcrumb, title, template, FAQ and callout are equal (measure in dev tools: same `getBoundingClientRect().left`); `grep -c "style={{"` = 0 in the three files; JSON-LD output unchanged (`tests/unit/seo` pass). Screenshots: `templates-*`, `template-*`.

11. **Waiver generator**
    - Files: `src/components/marketing/WaiverGeneratorView.tsx`, `src/components/WaiverGenerator.tsx`; `src/lib/i18n.ts`; `src/content/marketing/*` (remove `generatorEyebrow`); `src/app/styles/marketing.css`.
    - Change: the layout from Design. Every form control gets an `id` and its label `htmlFor` (`wg-salon-name`, `wg-city`, `wg-cancel-window`, `wg-demat-fee`, `wg-no-show-fee`); number inputs get `inputMode="decimal"`. Remove the "Preview e-sign" link (`:378-391`) and its locale ternary. `waiver.upgradeBannerBody` (A10), en: "GroomShield puts a policy like this into a 60-second mobile link with a coat photo check and e-signature. The demo shows a sample salon's policy." (four locales; no "this exact policy"). The banner's button is `.btn-secondary` with `nav.tryIntake`. How-to as `<ol class="steps">` (keep `howToLd` unchanged), FAQ `layout="split"`, related templates via `TemplateLinkCards` (`columns={3}`). The policy text builder functions inside `WaiverGenerator.tsx` are not touched.
    - Done when: clicking each label focuses its control; one `.btn-primary` in the tool; `grep -c "style={{"` = 0 in both files; print preview still shows only the paper. Screenshots: `waiver-generator-*`.

12. **Intake: structure, styles and strings**
    - Files: `src/app/(salon)/intake/[slug]/page.tsx`; `src/components/SignaturePad.tsx`; `src/lib/i18n.ts`; `src/app/styles/intake.css`.
    - Change: the step layouts from Design, classes only (the only inline style allowed is none; `maxHeight` of the agreement box becomes a class toggled by `waiverExpanded`).
      - Stepper: `<ol class="stepper">` of buttons, ids kept, text unchanged (`t.intake.stepN`), `aria-current="step"` on the current one; remove `role="tablist"` (A12).
      - File inputs: class `visually-hidden` instead of `display: none`; the dropzone and the upload button show the focus ring with `:focus-within`; keep `disabled` handling and ids (A3).
      - Breed: delete the popular-breed chip row (`:1005-1031`); the AI candidate row becomes `.chip` buttons with `aria-pressed` under the select, labelled `intake.breedFromPhoto` ("From your photo"); `--surface-muted` disappears (A14). Add `<label htmlFor="pet-breed-select">`.
      - Buttons: `run-coat-analysis-btn` → `.btn-secondary`; uploads as in Design; every `.btn-accent` → per Design; `submit-intake-btn` → `.btn-primary`.
      - Fields: step 2 labels get `htmlFor` + ids; `owner-phone` gets `type="tel" inputMode="tel" autoComplete="tel"`; `owner-email` `type="email" inputMode="email" autoComplete="email"`; `owner-name` `autoComplete="name"`; number fields `inputMode="numeric"` (A8).
      - Strings (A13): move every `locale === …` ternary and hardcoded English in this file and in `SignaturePad.tsx` into `UIStrings.intake` with all four locales: the owner-friendly coat messages (already written in four languages; use `fmt` for `{minutes}`), scan status lines, agreement box title (`fmt` with `{salon}`), expand / collapse, receipt labels, vaccine field labels ("Rabies expiry", "DHPP / core expiry", "Bordetella expiry"), "OCR verified ({percent}%)", image alts, validation messages (`errContact`, `errClauses`, `errSignature`), `SignaturePad` labels (draw, type, signed, placeholder, hint). `SignaturePad` takes its strings from `useLocale()` and drops the `locale` prop; its mode switch becomes a `.segmented` with `aria-pressed`; the tool row wraps (fixes the 6px overflow, finding 8b). `demo.sampleBadge` is split: `demo.sampleBadgeShort` ("Sample") for the badge, the existing sentence as text next to it.
      - Success screen as in Design.
    - Done when: `grep -c "style={{"` = 0 and `grep -c 'locale ===' ` = 0 in the page and in `SignaturePad.tsx`; Tab reaches both file inputs and shows a focus ring; at 390px none of the four steps scrolls sideways; in ja and ko every visible string on the four steps and the success screen is translated. Screenshots: all `intake*-*.png`.

13. **Intake: consent and state correctness**
    - Files: `src/app/(salon)/intake/[slug]/page.tsx`; `src/lib/i18n.ts`.
    - Change:
      - 8a: `acceptedMatting`, `acceptedSenior`, `acceptedCancel` start `false`.
      - A4: `const seniorApplies = isSenior || ageYears >= 9;` used for the `seniorClause` argument, for showing the senior checkbox (new id `clause-senior-checkbox`), for validation (when `seniorApplies`, `acceptedSenior` must be true; message `errClauses`) and for the payload (`acceptedSeniorClause: seniorApplies ? acceptedSenior : false`).
      - When the agreement text changes after a box was ticked (the existing terms-reload effect), the boxes are cleared as today; additionally clear `acceptedSenior` when `seniorApplies` turns from false to true.
      - Cancellation wording: `intake.clauseCancel` uses `{hours}` in all four locales and is rendered with `fmt(..., { hours: salon.cancellationHours })`, so the box cannot say 48 hours next to an agreement that says 24.
      - A9: keep `aiPrimaryBreedId` (set from a detection result; `null` initially and for sample pets). Initial `breedConfidence` and the sample pets' confidence are `null` (no invented percentages). The status line shows `intake.photoMatch` ("Photo match: {breed} ({percent}%)") only when `breedId === aiPrimaryBreedId` and a confidence exists; otherwise `intake.breedSelected` ("Breed: {breed}"). Choosing a breed in the select or a suggestion chip never shows a percentage for a breed the model did not rank first.
    - Done when: a fresh step 4 shows unticked boxes; pressing `Sign & send` with a name, phone and signature but unticked boxes shows `errClauses` and sends no `POST /api/v1/intakes`; with age 10 and "senior" unticked on step 2 the senior box is shown, required, and the saved card has `acceptedSeniorClause: true`; after an upload that detects breed X at 94%, picking breed Y shows "Breed: Y" with no percentage.

14. **Groomer desk**
    - Files: `src/app/(default)/demo/page.tsx`; `src/lib/i18n.ts`; `src/app/styles/desk.css`.
    - Change: the layout from Design, classes only.
      - A1: `const selectedCard = filteredIntakes.find((i) => i.id === selectedId) ?? filteredIntakes[0] ?? null;` and the empty state (`dashboard.emptyFilter`).
      - Tabs: `.tabs` with `role="tablist"`, each button `role="tab"`, `aria-selected`, `aria-controls`; panels `role="tabpanel"` with ids `dash-tabpanel-queue` and `dash-tabpanel-settings`. Filters: `.chip` with `aria-pressed` (A12). Card language: `.segmented` with `aria-pressed`, ids `card-translate-<code>` kept.
      - Summary row replaces the stat strip; keep `id="dash-stat-total"` and the `shown()` dash while loading.
      - Queue card and detail panel as in Design. Risk badge text from new `risk.short` (`{ low: "Low", moderate: "Moderate", high: "High" }`, four locales) instead of `.toUpperCase()`. Short statuses, en: `statusPending` "Needs review", `statusApproved` "Approved", `statusQuiet` "Quiet slot", `statusCall` "Call first"; buttons: `approveBtn` "Approve standard slot", `quietSlotBtn` "Assign quiet slot", `callNeededBtn` "Flag for a call"; tabs: `tabQueue` "Prep cards", `tabSettings` "Salon link & policies"; block titles: `coatReport` "Coat & estimate", `styleCard` "Cut & style", `temperamentFlags` "Handling", `vaccineStatus` "Vaccines", `signedWaiverProof` "Signed waiver"; `groomerLangLabel` "Show card in". All four locales.
      - New strings, four locales (A13): meta labels (`metaWeight` "Weight", `metaAge` "Age", `metaLastGroom` "Last groom", `metaOwner` "Owner", `metaPhone` "Phone", `metaPreferred` "Preferred time", `metaWrittenIn` "Written in") and value formats with `fmt` (`valueLbs` "{n} lbs", `valueYears` "{n} yrs", `valueWeeksAgo` "{n} wks ago", `valueMinutes` "{n} min", `valueExtraMinutes` "+{n} min"); estimate labels (`estPrice`, `estTime`, `estDemat` "Dematting"); `nextStep` "Next step:"; handling flags (`flagSenior` "Senior comfort", `flagAnxious` "Anxious, 1-on-1", `flagDryer` "Dryer sensitive", `flagPaws` "Paw sensitive", `flagReactive` "Dog reactive", `flagCalm` "Calm, standard handling", `noMedical` "No medical issues reported."); whisker lines; vaccine states ("Verified", "Expiring soon", "Expired", "Missing") and labels; waiver list (`waiverMatting` "Matting / shave-down policy", `waiverSenior` "Senior comfort clause", `waiverCancel` "Cancellation policy": no "48h"); `viewSigned`, `hideSigned`, `printSigned`; settings field labels; image alts; `summaryCards` "{n} cards" etc.
      - Remove "AI Engine: …" and the eyebrow; the salon name is a plain `--text-sm` line.
      - Settings fields get `id` + `htmlFor`; `Copy intake link` is `.btn-secondary`; catch a failed clipboard write (show `waiver.copyFailed`).
      - Mobile: after `setSelectedId` from a queue click, if `window.matchMedia("(max-width: 899px)").matches`, call `document.getElementById("prep-card-detail")?.scrollIntoView({ block: "start" })` (smooth only when reduced motion is not requested).
      - Suspense fallback: `<div className="page-loading" aria-busy="true" />` (no hardcoded English).
    - Done when: with the "Needs review" filter on, the detail panel never shows a card that is not in the list, and with a filter that matches nothing there is no approve button on the page; the price row reads on one line per figure at 1440, 1024 and 390px; no badge wraps; `grep -c "style={{"` = 0 and `grep -c 'locale ==='` = 0 in the file; ja/ko show no English labels in the detail panel (pet data excepted). Screenshots: `demo-desk-*`.

15. **Sign-in, confirm and signed-in pages**
    - Files: `src/app/(default)/login/page.tsx`, `src/app/(default)/auth/confirm/page.tsx`, `src/app/(default)/dashboard/page.tsx`, `src/components/auth/SignedInPanel.tsx`; `src/lib/i18n.ts` (`auth.tryDemo` = "Open the groomer desk" wording; new `auth.tryIntake` = `nav.tryIntake` wording).
    - Change: `.container-auth` + `.panel`, `h1.page-title`, `.notice-error` for errors, `.stack-*` spacing; one `.btn-primary` per state; the unavailable state gets the secondary intake link. All ids kept. No inline styles.
    - Done when: `grep -c "style={{"` = 0 in the four files; `npm run test:e2e` auth-off tests for `/login` pass; `login-*.png` and `dashboard-*.png` show the card centered with one primary button.

16. **Snapshot script covers the new states**
    - Files: `scripts/ui/snapshots.mjs`.
    - Change: add an optional fourth tuple element `only` (list of viewport names). New entries: `["home-menu", "/", ["#nav-menu-btn", "#mobile-nav"], ["mobile"]]`, `["template-ko", "/ko/templates/dog-grooming-matting-waiver"]`, `["demo-desk-settings", "/demo", ["#dash-tab-settings", "#dash-tabpanel-settings"]]`. Update the single-line selector to `nav a, header a, header button, header summary, .btn, .badge, .chip, .tab, .segmented button, .step-tab, .nav-link, [role=tab]`. Add one check: any visible `input, select, textarea` with computed `font-size` below 16px at the mobile viewport is a problem.
    - Done when: the script runs to the end against the dev server and writes tiles for the three new names.

17. **Lint guard, token tests, dead CSS**
    - Files: `eslint.config.mjs`; `tests/unit/lint-boundaries.test.ts`; new `tests/unit/design-tokens.test.ts`; `src/app/styles/*.css`; `src/lib/fonts.ts`.
    - Change:
      - ESLint: add `NO_STATIC_STYLE`, two `no-restricted-syntax` entries, to the `syntax` list of **every** `boundary()` block whose files include UI code (blocks 0, 1 and 3; a later matching block replaces the whole option list, so it must be in each): selector `JSXAttribute[name.name='style'] ObjectExpression > Property[value.type='Literal']` and `JSXAttribute[name.name='style'] ObjectExpression > Property[value.type='TemplateLiteral'][value.expressions.length=0]`, message "Static styles belong in a class (docs/design/design-system.md). Inline style is only for values computed at run time." Exempt `src/app/opengraph-image.tsx` (ImageResponse needs inline styles) with an `ignores` entry or a dedicated block that restores the other rules.
      - `lint-boundaries.test.ts`: two probes: `<div style={{ fontSize: "0.8rem" }} />` in `src/components/zz-probe.tsx` fails; `<div style={{ width: w }} />` passes.
      - `design-tokens.test.ts` (reads the CSS files as text; tests may use `fs`): (a) contrast ≥ 4.5:1 for `--ink-primary`, `--ink-secondary`, `--ink-muted` on `--bg-canvas`, `--bg-surface`, `--bg-muted`; `--sage` / `--amber` / `--rust` on their `-soft` pair; `--accent` on `--bg-canvas`; white on `--accent`; `--bg-canvas` on `--ink-primary`; (b) no `transition: all` in any file under `src/app/styles`; (c) every `font-size` declaration outside `tokens.css` uses `var(--text-…)`, `inherit` or `1em`; (d) no `var(--name)` is used that `tokens.css` does not define (catches A14-type typos).
      - Delete now-unused classes (`.surface-card`, `.surface-muted`, `.btn-accent`, `.btn-ghost`, `.eyebrow`, `.info-block`, `.inline-alert`, `.locale-switcher`, `.locale-btn`, `.stats-strip`, `.stat-tile`, `.stat-value`, `.step-card`, `.step-num`, `.scenario-*`, `.hero-caption-strip`, `--font-serif`, `--shadow-hover`) after `grep` shows no use in `src`. Remove unused font weights in `fonts.ts`.
    - Done when: `npm run lint` passes with the rule on; `grep -rn "style={{" src --include=*.tsx` lists only `src/app/opengraph-image.tsx` and lines whose values are run-time expressions (list each remaining line in the Review log); `npm run test` passes including the two new files.

18. **Browser tests and final verification**
    - Files: `tests/e2e/intake.spec.ts`, `tests/e2e/marketing-locale.spec.ts`, `tests/e2e/auth-off.spec.ts`, `tests/e2e/load-errors.spec.ts` (only if a selector moved); new `tests/e2e/shell.spec.ts`; `docs/design/lessons.md` (add an entry only if implementation or review found a new kind of problem).
    - Change:
      - `intake.spec.ts`: open the language menu before choosing zh (`#lang-menu-btn`, then `#lang-btn-zh`); on step 4 first assert both clause boxes are **not** checked, click `#submit-intake-btn` once with name, phone and signature filled and assert no intake was created and a `role="alert"` is visible, then `check()` `#clause-matting-checkbox` and `#clause-cancel-checkbox` and submit. Add a test: on the desk, filter "Needs review", then assert `#prep-card-detail` shows a card that is in the filtered list (A1).
      - `marketing-locale.spec.ts`: click `#lang-menu-btn` before each `#lang-btn-*`; add an assertion that `#lang-btn-zh` has `hreflang="zh-Hans"` and `href="/zh"` in the served HTML of `/` (use `request.get`).
      - `auth-off.spec.ts`: replace "the navbar's sign-in link opens /login" with "the header shows no sign-in link when accounts are off" (`#nav-sign-in` has count 0) and keep a direct `/login` check.
      - `shell.spec.ts`: (1) at a 390×844 viewport on `/`, `document.documentElement.scrollWidth <= 390`, `#nav-menu-btn` opens `#mobile-nav` with four links, Esc closes it and focus is on the button; (2) `/intake/kumo-atelier` has no `footer` element and no link to `/templates`; (3) `/this-page-does-not-exist` returns 404 and contains "Page not found"; (4) on `/`, the first Tab stop has a visible outline (`getComputedStyle(...).outlineStyle !== "none"`).
      - Run the full verification below.
    - Done when: everything under Verification is true.

## Data, API & i18n changes

- No API, schema, storage or migration change. The intake payload shape is unchanged; only the client's defaults and the `acceptedSeniorClause` condition change (the server already requires `acceptedMattingClause` and `acceptedCancellationClause` to be `true`, `src/shared/schemas/intake.ts:59-60`).
- New env var: `NEXT_PUBLIC_SIGN_IN_ENABLED` (`"1"` shows the Sign in links; build-time; default off). Added to `.env.example` and to the lint allowlist `PUBLIC_SEO_ENV`.
- `next.config.ts`: `experimental.globalNotFound: true`.
- Routes: `/intake/[slug]` moves to the `(salon)` route group (same URL). New file convention `src/app/global-not-found.tsx`.
- `src/lib/i18n.ts`: `fmt()` helper; renamed wording per the Names table; new keys in `nav`, `home` (`prepCard`, `scenarios`, `closingTitle`, `closingBody`), `intake` (status lines, errors, receipt, signature, vaccine labels, `breedFromPhoto`, `photoMatch`, `breedSelected`; `clauseCancel` gains `{hours}`), `dashboard` (meta, estimate, flags, vaccine, waiver, summary, empty state, short statuses), `risk.short`, `demo` (`sampleBadgeShort`, `tourDesk`, `tourSite`), `auth.tryIntake`; removed `home.ctaWaiver`, `home.tryScenario`, `home.apiNoteTitle`, `home.apiNoteBody`.
- `src/content/marketing/*`: `footer` reshaped; `templateUi.signingStep` replaces `ctaIntake`; `generatorEyebrow` removed.
- Every new or changed string is written in en, zh, ja and ko in the step that adds it; `tests/unit/i18n-names.test.ts` checks that the four locales have identical key sets. Bump `CONTENT_UPDATED` in `src/lib/seo/site.ts` to `2026-12-02` (marketing copy changed).

## Security & privacy

- No new data is collected, stored or sent. No auth or tenant logic changes; `/dashboard` protection (`src/proxy.ts`) and `/api/v1/me` are untouched.
- Consent: the waiver boxes start unchecked and the senior clause is saved whenever it was shown. This makes the stored acceptance flags truthful; the stored waiver text itself is still regenerated (A2, out of scope).
- The new public env var holds no secret; it only shows or hides a link. `/login` behaves exactly as before when reached directly.
- The intake keeps `noindex` (metadata in the moved layout and the header in `next.config.ts`, whose `source` paths are unchanged). The intake page no longer links to the marketing site except inside the demo notice.
- `global-not-found` renders static content only; it reflects nothing from the URL.
- The navbar still makes no API call; the language menu and mobile menu are client-only UI state.
- Referrer policy, analytics gating (`ANALYTICS_ENABLED`) and the external-request block in the browser tests are unchanged; the new `(salon)` layout repeats the same analytics line as the default layout so behaviour does not change.

## Verification

- `npm run check` passes (lint with the new inline-style rule, typecheck, Vitest including `design-tokens.test.ts`, `i18n-names.test.ts` and the lint probes, build, bundle check).
- `npm run build` then `npm run test:e2e` passes (updated intake, locale and auth-off specs, new `shell.spec.ts`). `npm run test:e2e:auth` passes if the local test database is available; otherwise record that it was not run.
- `npm run dev`, then `npm run ui:snapshots -- http://localhost:3000 .reviews/ui-snapshots/after`: `checks.md` reports **0 problems**. Any remaining line must be justified one by one in the Review log (expected: none).
- Open and compare with `.reviews/ui-snapshots/before/`: `home-desktop-01`, `home-mobile-01`, `home-menu-mobile-01`, `home-zh-desktop-01`, `home-ja-mobile-01`, `home-ko-mobile-02`, `templates-mobile-01`, `template-mobile-01` … `-04`, `template-ko-mobile-01`, `waiver-generator-desktop-01`, `waiver-generator-mobile-02`, `intake-mobile-01`, `intake-step2-mobile-01`, `intake-step3-mobile-01`, `intake-step4-mobile-02`, `demo-desk-desktop-01`, `demo-desk-laptop-01`, `demo-desk-mobile-01` … `-03`, `demo-desk-settings-desktop-01`, `login-mobile-01`, `not-found-desktop-01`.
- Walk `scripts/review/ui-checklist.md` rules 1–22 against those screenshots and note the result per rule in the Review log; then `scripts/review.ps1` so Codex and Antigravity review the screenshots with the same checklist.
- Manual checks:
  - `/` at 390px: no sideways scroll; menu opens, Esc closes, focus returns.
  - `/ja`: header on one line at 1024px; headings in a sans CJK face; view source has four `hreflang` language anchors.
  - Keyboard only, `/intake/kumo-atelier`: Tab reaches the photo upload, the vaccine upload and every button with a visible focus ring; the form can be completed and sent.
  - Intake step 4: boxes unticked; sending without ticking shows the message; with age 10 the senior box is required.
  - `/demo`: filter "Needs review" → the detail panel shows a listed card; a filter with no match → empty state, no actions.
  - `/waiver-generator`: Print shows only the agreement.
  - `/login` with accounts off: explanation with two ways forward; the header has no Sign in link. With `NEXT_PUBLIC_SIGN_IN_ENABLED=1 npm run dev`: the link appears in the header, the mobile menu and the footer.
  - `/nope`, `/zh/nope`, `/templates/nope`: branded 404, status 404.
  - OS "reduce motion" on: no hover movement, no smooth scroll.

## Out of scope

- A2: storing the exact waiver text and version the owner accepted and showing that in "View signed agreement" (data-model change; needs its own plan). Until then the desk label no longer claims "48h" and the intake box states the salon's current notice period.
- Changing brand colors, logo or the display typeface; dark mode.
- Real salon data in the intake header (name and location stay hardcoded for the single demo salon until tenancy, Phase 4a-2).
- Moving the policy text builder out of `WaiverGenerator.tsx`; redesigning the desk's features (sorting, search, bulk actions); new marketing sections or copy beyond the strings listed.
- CJK web fonts.
- Deriving the Sign in link from the server's real auth state at run time.
- P3 polish beyond A14 (which the token test covers).

## Open questions

1. **Brand accent refresh?** Terracotta `--accent` sits close to the "high risk" rust. Default: **keep** the palette; accent is no longer used as a button fill, which removes the clash in practice.
2. **Sign in visibility.** Default: hidden unless `NEXT_PUBLIC_SIGN_IN_ENABLED=1` is set at build time; the owner sets it in Vercel when accounts open. Alternative if the owner prefers no new variable: always show the link in the footer only.
3. **CJK heading face.** Default: system sans CJK at bold weight (no download). Alternative: load Noto Serif SC / JP / KR to match the Latin serif, at the cost of larger pages.
4. **"Overview" in the nav.** Default: keep it as the first of four links (the logo also links home). Alternative: drop it and show three links.
5. **`experimental.globalNotFound`.** It is marked experimental in Next 16.4.6. Default: use it, since the Next docs name it as the answer for multiple root layouts; step 8 verifies five URLs and has a fallback.
6. **Hero visual.** Default: the prep card preview with the existing Mochi photo and values from seed card `cs-102` (low risk). Alternative: show the high-risk Boba card, which tells the matting story more directly but needs a new alt text.
7. **Demo link on the intake success screen.** Default: keep `Open this card in the groomer desk` as the primary action inside a demo notice (it is the demo's hand-over and the browser tests use it); it disappears when real salon accounts replace the demo.

## Review log

### Round 1 (2026-12-02): Codex REQUEST_CHANGES, Antigravity REQUEST_CHANGES

Reports: `.reviews/claude-ui-design-review-010bf3/round-1/{codex,agy}.md`. Both reviewers opened the 191 screenshot tiles; the automatic checks reported 0 problems. Every finding was checked in the code before acting.

| # | Finding (who) | Verified | Decision |
| :-- | :-- | :-- | :-- |
| R1 | "Submit another pet" keeps consent ticks, signature, vaccine and owner details (Codex P1, Antigravity P1) | Yes: the handler only cleared the id and the step | **Fix.** The page remounts `IntakeContent` with a new key (`fresh` ignores `?step=`). e2e: second pet has no ticks, no signature, empty owner name, and cannot be sent without signing. |
| R2 | Leaving step 4 keeps a hidden signature while the remounted pad looks empty (Antigravity P1) | Yes | **Fix.** `goToStep` clears the signature and timestamp when leaving step 4. |
| R3 | A tap on the empty pad counts as a signature (Codex P1) | Yes: pointer-up always serialised the canvas | **Fix.** `SignaturePad` emits only after a real stroke (`stroked` ref; reset on clear and mode switch). e2e: tap, no badge, `errSignature`, no POST. |
| R4 | Printing one agreement prints the whole desk, including other owners' names (Codex P1) | Yes | **Fix.** "Print" sets `html.print-isolate` until `afterprint`; print CSS shows only `.print-region` (the signed-waiver section). Checked under print media: queue and header hidden, section visible. |
| R5 | Intake shows "Verified" for a live record that runs out soon; past dates map to `expiring_soon` (Codex P1) | Partly: the badge ignored `status` (new in this branch); the date mapping is older | **Fix** the badge (amber "Expiring soon" unless `status` is `verified`). **Defer** an `expired` status: it changes `VaccineRecord`, the schema, storage and the desk. Follow-up F1. |
| R6 | Stored vaccine record is not bound to a server verification (Codex P1) | Yes, pre-existing server design, not touched by this branch | **Defer** to F1 (server-issued verification id referenced at submission). |
| R7 | Desk's signed copy can omit the double-coat clause the owner saw (Codex P1) | Yes: intake used the breed catalog, desk the coat assessment | **Fix.** The desk looks up the catalog entry by `petBreed` (its English label), as the intake does. Storing the exact accepted text stays A2 (deferred). |
| R8 | Settings tell salons to publish a link that only works in this browser's demo (Codex P1) | Yes | **Fix.** `dashboard.shareLinkBody` in four languages says it is a demo preview kept in this browser, and where the link goes once salon accounts open. |
| R9 | API accepts a senior / 9+ pet without senior consent (Codex P2) | Yes | **Fix.** One rule, `seniorClauseApplies` in `src/shared/intake-rules.ts` (no zod, so the intake does not ship the validator), used by the schema (`superRefine`), the intake and the desk. Unit tests: 9-year-old and young-but-senior rejected without it; 10-year-old with it and 8-year-old without it accepted. |
| R10 | An invented 92% photo confidence (Codex P2) | Yes, client `\|\| 0.92` and server `?? 0.92` | **Fix.** Confidence is passed on only when it is a number in 0..1 (a valid 0 is kept); otherwise null/undefined and no percentage is shown. |
| R11 | A late photo result overwrites a breed or weight the owner entered (Codex P2) | Yes | **Fix.** `editedDuringCheck` ref: the result sets breed/weight only if the owner did not change them while it ran; it stays a suggestion. |
| R12 | "Quiet / senior" filter drops cards given a quiet slot (Codex P2) | Yes | **Fix.** The filter includes `status === "quiet_slot"`. The summary keeps counting pets that *need* one (its label says so). |
| R13 | Mobile `column-reverse` makes focus order differ from visual order (Codex P2) | Yes | **Fix.** Action rows stack in DOM order (`column`); design-system page pattern updated. |
| R14 | Demo-tour links on the intake break rule 16 (Codex P2) | Yes, but the plan made this exception deliberately (A3): in the demo the intake is only reached from GroomShield and the links leave with the demo | **Reject** removal. **Fix** the related Antigravity P2: "About GroomShield" now follows the page language (`localizedPath`). |
| R15 | The screenshot tool stops at 8 tiles and misses the page bottom (Codex P2) | Yes | **Fix.** Up to 12 tiles; past that the last tile is always the page bottom and `checks.md` names the skipped stretch. |
| R16 | Touch targets under 44px: segmented control, 404 language links, notice links, breadcrumb (Codex P3, Antigravity P2) | Yes | **Fix.** `min-height: var(--tap)` under `(pointer: coarse)`. |
| R17 | Two `.signature-img` rules combine into a squashed signature (Antigravity P2) | Yes | **Fix.** One rule in `components.css` with `max-width`/`max-height` and `object-fit: contain`. |
| R18 | Translated desk blocks lack `lang` (Antigravity P3) | Yes | **Fix.** `lang={HTML_LANG[cardLang]}` on the summary, next step, preset title, owner notes and signed agreement. |
| R19 | `notFound()` inside the default layout shows a second brand mark and language bar (Antigravity P3) | Yes | **Fix.** `NotFoundBody standalone={false}` there; the standalone version keeps both. |
| R20 | Dead `.sample-strip` / `.sample-chip` CSS and two stale comments (Antigravity P3) | Yes | **Fix.** Deleted / corrected. |

### Round 2 (2026-12-02): Codex REQUEST_CHANGES, Antigravity REQUEST_CHANGES

Reports: `.reviews/claude-ui-design-review-010bf3/round-2/{codex,agy}.md` (196 tiles, 0 automatic problems). Round 1's fixes were not reopened; the new findings are mostly older intake logic the round-1 changes made visible. This was the one re-review the loop allows: everything below was verified and fixed or deferred without a third round, and checked with lint, typecheck, 597 unit tests, 45 browser tests, the bundle check and a fresh screenshot run (0 problems, now with touch emulation and a 44px check).

| # | Finding (who) | Verified | Decision |
| :-- | :-- | :-- | :-- |
| S1 | Translated owner notes show `.env.local` / API-key setup text on the desk (Codex P1, Antigravity P1) | Yes: `translateCustomNotes` fallback | **Fix.** The fallback returns the owner's words in every language; the desk adds "As written: no translation in the demo" (four languages) and marks the quote with the original language. |
| S2 | Switching sample pet keeps the previous pet's vaccine record; a pending verification can fill the new pet's form (Codex P1) | Yes | **Fix.** `clearPetRecords` on a sample switch or a new photo: cancels the pending verification and clears the record. e2e added. |
| S3 | Receipt can differ from what was sent; Back during the POST drops the signature (Codex P1) | Yes | **Fix.** `goToStep` is a no-op while sending; stepper and Back are disabled; the receipt shows the name and signature captured at the click and the server's `createdAt`. |
| S4 | Typed signature can show a different name from `signedByName` (Codex P1) | Yes, pre-existing (typed mode is on `main`) | **Defer** to A2 (waiver integrity): one authoritative signer name and the stored signed text belong together. |
| S5 | Print isolation keeps hidden height, uses `position: absolute`, and the class can outlive the page (Antigravity P2) | Yes | **Fix.** `display: none` on everything that is not, and does not contain, `.print-region` (`:has()`); the region stays in flow. The class and the print timer are cleared on unmount. Print media check: only the waiver section, page height = content. |
| S6 | A late photo result can leave an estimate for the previous breed (Codex P2, Antigravity P3) | Yes | **Fix.** When the result sets breed or weight, the estimate (and any running coat check) is invalidated. |
| S7 | The local detector shows a dog-presence score as a breed match (Codex P2) | Yes, pre-existing heuristic, displayed by this branch | **Fix.** The local path drops the species-score blend and returns no percentage for the mixed-breed fallback. |
| S8 | An empty pet name fails only after signing, with a generic error (Codex P2) | Yes | **Fix.** Step 1 Continue checks it (focus + `errPetName` in four languages); submission sends the owner back to step 1 if the stepper skipped it. e2e added. |
| S9 | The generator can copy or print a negative fee (Codex P2) | Yes | **Fix.** The fee is clamped to a finite value of at least 0. |
| S10 | Saving salon policies overwrites edits made during the save (Codex P2) | Yes | **Fix.** The fields sit in a `<fieldset disabled>` while saving (fieldset reset added to `base.css`). |
| S11 | Mobile agreement and policy text is 14px (Codex P2) | Yes | **Fix.** The agreement box, the consent clauses and the policy paper use `--text-body` at ≤640px; the desk's signed copy uses `--text-ui`. |
| S12 | Mobile screenshots run without touch, so `(pointer: coarse)` styles never show and targets are not measured (Codex P2) | Yes | **Fix.** The phone run uses `hasTouch` + `isMobile`, reports if `(pointer: coarse)` does not match, and flags controls under 44 × 44px. It found one (the desk's 43px "EN"): fixed with `min-width: var(--tap)`. |
| S13 | `review.ps1` can screenshot another worktree's server on the same port (Codex P2) | Yes | **Fix.** A busy `-UiPort` is refused before launch, and a launched server that exited fails the run. |
| S14 | Footer language links do not remember the choice like the header menu (Antigravity P3) | Yes | **Fix.** They call `setLocale` on click. |

Follow-ups (not this branch): **A2** waiver integrity: store the accepted agreement text and version with the intake, with one authoritative signer name for typed signatures (S4); **F1** vaccine integrity: an `expired` status, and a server-issued verification result referenced at submission (R5, R6).

## Deviations

- Step 6 (footer): the footer strings live in `UIStrings.footer` (`src/lib/i18n.ts`) instead of `src/content/marketing/*`, and `SiteFooter` is a client component without a `locale` prop. Reason: on app pages (`/demo`, `/login`) the footer must follow an in-place language switch (finding A13); a client component still server-renders the route's language on marketing URLs because `LocaleProvider` reads the locale from the path. `footer` was removed from the marketing content type.
- Steps 9–15 were implemented by three parallel implementer agents (marketing pages; intake; desk + auth) on top of steps 1–8, each limited to its own files and its own sub-objects of `src/lib/i18n.ts`.
- Step 9: Yuzu's sample badge is "Moderate matting risk" (matches seed card cs-103) instead of a sentence-like "Senior · Quiet 1-on-1 Slot"; the senior and quiet-slot facts moved into the card's fact list. The home page has 7 `<details>` (the header's language menu is one); `main` has exactly 6.
- Step 10: template-page section headings use `.card-title` and generator section headings use `.page-title`, because `.section-title` would be larger than the `--text-page` h1 on those pages. `.breadcrumb` sits on the `<nav>` (the CSS targets `.breadcrumb ol`).
- Step 11: the generator's "Try the intake demo" links to `/intake/kumo-atelier`, not `?step=4`, so one name keeps one destination. Added `@media print { .waiver-grid { display: block } }` so the printed paper is not squeezed into the 380px column.
- Step 12: the vaccine badge says "Verified (n%)" rather than "OCR verified" (no jargon for pet owners). Step 2's prefilled answers and preferred date are translated defaults that follow the page language until edited (they were English in every language). The no-show fee text in the agreement is localised through `intake.noShowFeeValue`; the desk renders the signed agreement with the same string and the same senior rule (A4: senior flag or 9+), so both show the text the owner saw.
- Step 14: the summary row reads label then value ("Total 3"), not "3 cards": `#dash-stat-total` must hold only the figure for `load-errors.spec`, and a label/value `<dl>` avoids plural forms in four languages. There is no "Expired" vaccine string because `VaccineRecord.status` has no such value; the vaccine status is a flag line, keeping two badges per card.
- Step 17: the static-style ban lives in `boundary()` (every block, `style: "allow"` opts out) and `src/app/opengraph-image.tsx` has its own block 1b, because next/og renders from inline styles only. The display face now loads weight 600 only; it is used for h1/h2 and the brand at 600 and nowhere else.
- Tooling: the snapshot wrap check now counts the text's line boxes (it took a 44px `min-height` for a second line, and screen-reader-only text for a wrap); `.notice a` became `.notice a:not(.btn)` so a button inside a notice keeps its own colours; the never-applied `.section-head.split` rule was removed.
