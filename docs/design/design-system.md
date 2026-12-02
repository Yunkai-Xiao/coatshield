# GroomShield design system

The rules every page is built and reviewed against. Tokens live in `src/app/styles/tokens.css`, components in `src/app/styles/components.css` and `layout.css`. Reviewers check UI changes against this file and `scripts/review/ui-checklist.md`; `docs/design/lessons.md` explains why each rule exists.

**Changing it:** a new token, size or component is added here in the same change that first uses it. If a design need is not covered, extend the system; do not reach for an inline style.

## Principles

1. **One primary action per view.** `.btn-primary` appears once per screen region a person acts in (header, hero, form, card). Everything else is secondary or quiet.
2. **Serif for `h1` and `h2` only.** Cormorant is the display face; card titles, labels, numbers and UI text are Plus Jakarta Sans.
3. **Decoration must carry information.** No tracked all-caps eyebrows, middle-dot meta strings, arrows on every link or identical shadowed cards. If an element doesn't tell the reader something, remove it.
4. **The intake is the salon's page.** Pet owners see the salon, never GroomShield's sales navigation.
5. **Design for 390px and for zh / ja / ko first.** English at 1440px is the easy case.

## Tokens

### Color

| Token | Value | Use |
| :--- | :--- | :--- |
| `--bg-canvas` | `#faf8f4` | page background |
| `--bg-surface` | `#ffffff` | panels, inputs |
| `--bg-muted` | `#f2ede4` | muted blocks, selected chips |
| `--bg-subtle` | `#ebe4d8` | hover on muted |
| `--ink-primary` | `#1c1b19` | text, primary buttons |
| `--ink-secondary` | `#59554e` | secondary text |
| `--ink-muted` | `#6b665e` | meta text (4.5:1+ on canvas, surface and muted) |
| `--accent` / `--accent-hover` / `--accent-soft` | `#a65836` / `#8d4628` / `#f6ebe5` | links in prose, focus ring, step numbers, selected borders. **Never a button fill.** |
| `--sage` / `--sage-soft` | `#3b614b` / `#eaf2ed` | low risk, OK, done |
| `--amber` / `--amber-soft` | `#8a5712` / `#faf2e2` | moderate risk, attention, demo notice |
| `--rust` / `--rust-soft` | `#b0382c` / `#fcece9` | high risk, problem, error |
| `--border-hairline` / `--border-strong` | 9% / 18% ink | dividers / control borders |

Sage, amber and rust mean low / moderate / high (or ok / attention / problem) everywhere and nothing else. Status is never shown by color alone: badges have text, notices have an icon.

### Type scale

Only these sizes may appear in CSS (`tests/unit/design-tokens.test.ts` enforces it).

| Token | Size | Use |
| :--- | :--- | :--- |
| `--text-xs` | 0.75rem (12px) | badges only |
| `--text-sm` | 0.8125rem (13px) | meta, captions, help text |
| `--text-ui` | 0.875rem (14px) | buttons, nav, labels, chips, tabs, dense UI text |
| `--text-body` | 1rem (16px) | body text, inputs (never smaller: iOS zooms below 16px) |
| `--text-lead` | 1.125rem (18px) | lead paragraph under an h1/h2 |
| `--text-title` | 1.25rem (20px) | h3, card titles, pet names (sans, 600) |
| `--text-page` | clamp(1.625rem → 2rem) | h1 of app, tool and template pages (`.page-title`) |
| `--text-h2` | clamp(1.75rem → 2.375rem) | marketing section headings (`.section-title`) |
| `--text-h1` | clamp(2.25rem → 3.75rem) | home hero only (`.display-title`) |

Line heights: `--leading-tight` 1.1 (h1), `--leading-snug` 1.25 (h2, h3, page titles), `--leading-body` 1.6. CJK: body 1.75, headings 1.35.

Fonts: `--font-display` (Cormorant, lining figures) for `h1`/`h2`; `--font-sans` (Plus Jakarta Sans) for everything else. Compared figures (prices, durations, counts) use `.num`: sans, `tabular-nums lining-nums`, `nowrap`.

### Spacing, widths, radius, shadow

- Spacing (4px base): `--space-1` 4 · `--space-2` 8 · `--space-3` 12 · `--space-4` 16 · `--space-5` 20 · `--space-6` 24 · `--space-8` 32 · `--space-10` 40 · `--space-12` 48 · `--space-16` 64.
- Section rhythm `--section-y` = clamp(48px, 7vw, 80px). Page gutter `--gutter` 24px (16px ≤640px).
- Widths: `--w-page` 1180px (`.container`), `--w-narrow` 780px (`.container-narrow`: intake, template page), `--w-auth` 480px (`.container-auth`), `--measure` 68ch for running text (`.measure`; 36em in CJK).
- Radius: `--radius-sm` 8px (inputs, chips' inner), `--radius-md` 14px (muted blocks), `--radius-lg` 20px (panels). Nested radii shrink by the padding.
- Shadow: `--shadow-card` only for things that float (language menu, mobile menu, hero prep card). Panels have no shadow.

### Focus and motion

- `:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px }` on every interactive element. Inputs keep their accent border and ring.
- Transitions name their properties (`background-color`, `border-color`, `color`, `opacity`, `transform`, `box-shadow`); never `transition: all`.
- `prefers-reduced-motion: reduce` turns off transitions, animations and smooth scrolling.

### CJK

- `:lang(zh)`, `:lang(ja)`, `:lang(ko)` switch both `--font-display` and `--font-sans` to the language's system sans stack (Jakarta first for Latin text inside), headings weight 700, `letter-spacing: 0`.
  - zh: PingFang SC, Noto Sans SC, Noto Sans CJK SC, Microsoft YaHei
  - ja: Hiragino Sans, Hiragino Kaku Gothic ProN, Noto Sans JP, Noto Sans CJK JP, Yu Gothic, Meiryo
  - ko: Apple SD Gothic Neo, Noto Sans KR, Noto Sans CJK KR, Malgun Gothic
- Korean: `word-break: keep-all; overflow-wrap: break-word`.
- Short labels (nav, buttons, badges, tabs, chips) are `white-space: nowrap` in a layout with room for the longest locale. Nav labels at most 10 full-width characters, button labels at most 12.
- `<html lang>` follows the current locale, including in-place switches on app pages.

## Components

All classes are plain CSS. States: default · hover · `:focus-visible` (outline) · pressed/selected · disabled (55% opacity, `not-allowed`).

| Class | Rule and states | Example |
| :--- | :--- | :--- |
| `.btn` | Pill, `--text-ui` 600, `min-height: 44px`, `nowrap`, icon gap 8px. | — |
| `.btn-primary` | Ink fill, canvas text; hover lifts 1px. **One per view.** | `<a class="btn btn-primary">Try the intake demo</a>` |
| `.btn-secondary` | Surface fill, strong border; hover muted. | `<button class="btn btn-secondary">Print</button>` |
| `.btn-quiet` | Text only, secondary ink; hover muted fill. | `<button class="btn btn-quiet">Show full text</button>` |
| `.btn-sm` | 36px high (44px on coarse pointers). | — |
| `.btn-block` | Full width (mobile action rows). | — |
| `.chip` | Outline pill toggle for filters and suggestions; pressed = ink border + muted fill; must carry `aria-pressed`. | `<button class="chip" aria-pressed="true">Matting risk</button>` |
| `.tabs` / `.tab` | Underline tabs; selected = ink text + 2px ink underline; `role="tablist"` / `role="tab"` + `aria-selected`. Look different from chips. | `<div class="tabs" role="tablist"><button class="tab" role="tab" aria-selected="true">Prep cards</button></div>` |
| `.segmented` | 2–4 short options in one muted track; selected = surface + shadow; buttons carry `aria-pressed`. | card language, draw/type signature |
| `.badge` + `.badge-sage/-amber/-rust/-neutral` | Status only. `--text-xs` 600, `nowrap`, max two per card, one or two words. | `<span class="badge badge-rust">High</span>` |
| `.panel` | The one card: surface, hairline border, `--radius-lg`, no shadow, padding `--space-6` (`--space-5` ≤640px). | — |
| `.panel-muted` | Muted block inside a panel, `--radius-md`, padding `--space-5`. | — |
| `.notice` + `.notice-info/-warn/-error` | Inline message with icon. `-warn` = demo notice, `-error` = request/validation errors (`role="alert"`). | — |
| `.field`, `.input`, `.select`, `.textarea` | Label above (`--text-ui` 600, `for=`), control `--text-body`, `min-height: 44px`, help `--text-sm`. | `<div class="field"><label for="x">Pet name</label><input id="x" class="input"></div>` |
| `.check-row` | Full-row label with a checkbox, min 44px. Consent boxes start unchecked. | — |
| `.visually-hidden` | Hidden but focusable / readable (file inputs, screen-reader text). | — |
| `.link-card` in `.link-card-grid` | Whole-card link: title `--text-title`, one sentence; hover = strong border. Grids: `.cols-2`, `.cols-3`. | template links, sample cases |
| `.faq` / `.faq-item` | `<details>`/`<summary>` list, chevron rotates, hairline between items, all closed by default (answers stay in the HTML). | — |
| `.steps` | Numbered `<ol>`; number in accent sans figures, title `--text-title`, text; hairline above each step, no card. | how it works |
| `.summary-row` | Inline `<dl>` of figures: label `--text-sm` muted, value `.num` 600. | desk summary |
| `.estimate` | Grid of labelled figures (`auto-fit, minmax(120px, 1fr)`), values `.num`. | price / time / dematting |
| `.meta-grid` | `<dl>` of label/value pairs; replaces middle-dot meta strings. `dd.is-expired` = a date that has passed (rust text, and the words "(expired)" in the value). | pet details, vaccine dates |
| `.sig-typed` (+ `.is-empty`) | A typed signature: the stored signer name in a script face, dashed box. `is-empty` = muted prompt before a name exists. In `components.css` (intake pad, receipt, desk). | typed signature |
| `.check-list` / `.flag-list` | List with a check icon / a colored dot + text (handling flags are not badges). | signed clauses, handling |
| `.cta-band` | Muted band: heading, one sentence, one primary and at most one secondary button; stacks with `.btn-block` ≤640px. | closing section |
| `.breadcrumb` | `<nav aria-label><ol>` with CSS `/` separators. | template page |
| `.kicker` | Sentence-case line above an h1 saying who the page is for (`--text-ui`, secondary ink). Replaces `.eyebrow`. | hero |
| `.divider` | `<hr>` hairline with `--space-6` above and below, between two parts of one panel. | the two sign-in methods |
| `.stack-2/3/4/6` | Vertical stack with that spacing step. | — |
| `.cluster` | Wrapping row, gap `--space-3`. | button rows |
| `.split` | Space-between row that stacks at ≤640px. | section header + action |
| `.lang-menu` | `<details>` language menu: summary = globe + current label + chevron; popover of full names, current marked `aria-current` + check. Links (`hreflang`) on marketing pages, buttons on app pages. | header |
| `.mobile-nav` | Panel under the header below 900px: four 48px rows, Sign in (if enabled), full-width primary. Esc / outside click / navigation close it; focus returns to `#nav-menu-btn`. | header |

## Names

One name per destination, everywhere (nav, buttons, footer, 404). Page `h1`s may be longer.

| Thing | en | zh | ja | ko |
| :--- | :--- | :--- | :--- | :--- |
| Home | Overview | 产品概览 | 概要 | 소개 |
| `/demo` | Groomer desk | 美容师工作台 | トリマーデスク | 미용사 데스크 |
| `/templates` | Templates | 协议模板 | テンプレート | 양식 모음 |
| `/waiver-generator` | Waiver generator | 协议生成器 | 同意書ジェネレーター | 동의서 생성기 |
| `/intake/kumo-atelier` | Intake demo | 预检演示 | 事前チェックのデモ | 사전 체크 데모 |
| Main CTA | Try the intake demo | 体验预检演示 | 事前チェックを試す | 사전 체크 체험하기 |
| Desk CTA | Open the groomer desk | 打开美容师工作台 | トリマーデスクを開く | 미용사 데스크 열기 |
| Sign in | Sign in | 登录 | ログイン | 로그인 |

## Page patterns

| Pattern | Container | Rhythm | Primary action | 390px |
| :--- | :--- | :--- | :--- | :--- |
| Marketing page (home) | `.container`; sections separated by `--section-y` and a hairline | h2 + lead, then content | hero: "Try the intake demo"; closing `.cta-band` repeats it | one column; hero buttons full width, stacked |
| Tool page (waiver generator) | `.container`; tool = 380px form panel + paper | h1 `.page-title`, subtitle `.measure` | Copy policy text | form, then paper |
| Template page | `.container-narrow`, every block shares one left edge | breadcrumb, h1, lead, template, FAQ, `.cta-band`, related | Copy template (quiet control), generator in the band | band buttons `.btn-block` |
| Intake step | `.container-narrow`, salon shell, no footer | demo notice, h1, stepper, one `.panel` | the step's Continue / Sign & send, bottom right | action row stacks in DOM order (Back, then the primary at the bottom); never `column-reverse`, which splits visual and focus order |
| Groomer desk | `.container`; queue 340px + detail | title + tabs, chips + summary row | Approve standard slot | queue, then detail; selecting scrolls to it |
| Auth card | `.container-auth`, one `.panel` | h1 `.page-title`, sentence, form | one per state | same |
| 404 | `.container-auth`, centered | brand, h1, sentence, buttons, language links | Back to the overview | same |

Header: logo, four links (`aria-current="page"` on the active one, underline, no pill), language menu, optional Sign in, one primary button; below 900px logo + language menu + menu button. Footer: brand + tagline, Product, Free tools, Language columns; no `llms.txt`.

## Do / don't

- **Don't** write static inline styles. `style={{…}}` is only for values computed at run time (lint rule `NO_STATIC_STYLE`).
- **Don't** add a font size, color or spacing value outside the tokens. Add a token here first.
- **Don't** put two `.btn-primary` in one view, or use the accent as a button fill.
- **Don't** put sentences in badges, more than two badges on a card, or use risk colors for anything but risk/status.
- **Don't** add arrows, eyebrows, middle dots or cards for decoration.
- **Don't** render SEO content as a bare `<ul>` or a wall of headings: use `.link-card-grid`, `.faq`, `.steps`.
- **Don't** show developer text (API keys, `.env`, engine names, `llms.txt`) on customer pages.
- **Don't** add GroomShield navigation, footer or product links to the intake.
- **Do** start consent and legal checkboxes unchecked.
- **Do** give every control a visible label (`for`/`id`), the right `type`, `inputmode` and `autocomplete`.
- **Do** check every UI change with `npm run ui:snapshots` at 1440 / 1024 / 390px and in zh / ja / ko; `checks.md` must be empty.
- **Don't** use `column-reverse` / `row-reverse` to reorder actions: visual order and focus order must agree. Put elements in the DOM in the order they are seen.
- **Do** make every control at least 44 × 44px on touch screens (`var(--tap)` under `(pointer: coarse)`), including segmented buttons and inline link lists. The phone screenshot run is a touch device and flags anything smaller.
- **Do** set text a person signs or agrees to (agreements, consent clauses, policy previews) at `--text-body` on phones, never the 14px UI size.
- **Do** mark text shown in a language other than the page's with `lang` (translated cards, bilingual templates), so CJK line breaking, fonts and screen readers follow it.
- **Do** print one part of a page through `.print-region` + `html.print-isolate` (removed on `afterprint` and on unmount), never by printing the whole screen: a desk page holds other customers' names.
- **Do** freeze a form while it is being sent (`<fieldset disabled>`, no step changes) and show the receipt from what was sent, not from the live form.
- **Do** derive anything that two screens must agree on (which clauses apply, the fee text) from one shared function, not from two similar rules.
- **Do** show a signed agreement from the stored text, and render a typed signature from the stored signer name: never rebuild what was signed from today's settings (a rebuild for an old record is labelled as one).
