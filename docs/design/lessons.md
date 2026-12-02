# Design lessons

What went wrong with GroomShield's UI, why, and the rule that now prevents it. Read this before planning or building anything a user sees; add an entry whenever a review finds a new kind of UI problem. Newest first.

Each entry: **what happened → why → the rule now (and where it is enforced)**.

---

## 2026-12-02 (integrity): what the waiver and vaccine review rounds taught

Context: `docs/plans/2026-12-02-waiver-vaccine-integrity.md` (A2 + F1), two review rounds by Codex and Antigravity.

### L14. A request that can set the session cookie is a write, and writes must not race
- **What happened:** the vaccine check became a first write (it creates the visitor's demo sandbox). Two checks, or a check and the intake POST, sent before any cookie existed each created a sandbox; whichever `Set-Cookie` arrived last won, so the id shown or the card just saved belonged to a session the page no longer had. The first fix (a request queue) then took its cancellation number only when the queued request started, so a check queued for one pet could fill in the next pet's record.
- **Why:** the page treated the check as a read ("show the result, ignore stale ones"), and ignoring a stale response does not undo its cookie. The cancel token was tied to when work ran, not to when the owner chose.
- **Rule now:** on a page that may not have a session yet, cookie-setting requests run one at a time and the submit waits for any still in flight (`vaccineRequest` in the intake); a cancellation number is taken at the moment of the owner's choice, before any waiting. A plan's state table lists which requests can create the session.

### L15. A stored record can be damaged; the screen must say so, not crash or guess
- **What happened:** a sealed waiver with a missing text or a non-string hash either threw while hashing (taking the whole queue down) or was shown as a "legacy" card with today's rebuilt text under the owner's signature.
- **Why:** the code had two cases in mind (old card, intact card) and treated everything else as one of them.
- **Rule now:** integrity checks return a third answer for damaged data (`mismatch`), never throw, and the screen shows a rebuild only for genuinely old records (`not_stored`); stored fields are type-checked before use (`typeof ... === "string"`).

## 2026-12-02 (later): what the repair and its two review rounds taught

Context: the plan `docs/plans/2026-12-02-ui-design-system.md` was implemented (steps 9–15 by three parallel agents) and reviewed twice by Codex and Antigravity with screenshots. Round 1 returned 20 findings, round 2 another 14; all are logged with a decision in the plan's Review log. The before/after audit numbers: 176 automatic layout problems → 0; ~270 inline `style` objects → 0 (now a lint error).

### L8. Screenshots in the brief changed what reviewers find
- **What happened:** before this change, no review in the repo's history mentioned layout. With 191 PNG tiles and the UI checklist in the brief, both reviewers opened every tile and reported touch targets, squashed images, duplicated 404 chrome and text sizes, alongside the usual code findings.
- **Why:** reviewers review what they are given. A diff cannot show a 6px sideways scroll; a picture can.
- **Rule now:** keep the screenshots and checklist in every UI review (`scripts/review.ps1`, automatic when the diff touches UI files). This is the single most valuable part of the process change.

### L9. An automatic check is only as good as its calibration
- **What happened:** the first wrap check flagged every 44px-tall button as "wrapping" and every screen-reader-only "(done)" as a second line; the phone run used a mouse pointer, so the `(pointer: coarse)` touch styles never applied; an 8-tile cap silently cut off the bottom of long phone pages. The report said "0 problems" while the footer had never been photographed.
- **Why:** each check was written from a mental model of the page and never tested against one where the answer was known. A check that cries wolf gets ignored; a check that is silently blind gives false confidence, which is worse.
- **Rule now:** a new check is proved on one known-bad and one known-good case before it is trusted; the phone run emulates a real touch device and says so if `(pointer: coarse)` does not match; nothing is truncated silently (the last tile is always the page bottom and the skipped stretch is reported). Touch targets are measured, not eyeballed.

### L10. Two screens that show the same legal text must share one rule
- **What happened:** the intake and the desk rebuilt the signed agreement independently. They disagreed on the no-show fee language (always English on the desk), the senior clause (flag vs flag-or-9+), and the double-coat clause (breed catalog vs coat assessment). The API accepted a senior pet with no senior consent.
- **Why:** each screen had a "similar" rule written in place. Similar is not the same, and nobody compares two screens side by side.
- **Rule now:** a rule both sides need lives in one shared function (`src/shared/intake-rules.ts`, without zod so the browser bundle stays small) and the API schema enforces it. Storing the exact accepted text (follow-up A2) removes the rebuild entirely. Checklist rule 24.

### L11. State transitions are design, and screenshots cannot see them
- **What happened:** "Submit another pet" kept the last pet's consent ticks and signature; a tap on an empty pad counted as a signature; leaving step 4 kept a signature the remounted pad no longer showed; switching sample pet kept the old vaccine record; a late photo result overwrote the owner's breed; Back during sending changed the receipt; printing one waiver printed every owner on the desk.
- **Why:** the plan's Design section described layouts (what each state looks like) but not transitions (what happens between states). Reviewers looking at pictures only found these by reading handlers.
- **Rule now:** the plan's Design section lists, for every form, what restart / Back / switching the item / a pending request clear, keep or freeze (`.claude/agents/planner.md`); reviewers walk the same list (checklist rule 23). Receipts and printouts come from what was sent, and a print shows one customer.

### L12. Parallel implementers need one owner per shared component
- **What happened:** three agents built pages at the same time. Where a shared rule got in their way they worked around it locally: `.notice a` overridden inside `intake.css`, a page-local `.section-head-row` because `.section-head.split` never applied, `.signature-img` defined in both `intake.css` and `desk.css` (which squashed signatures on both pages).
- **Why:** each agent was told to stay inside its files, which is right for avoiding conflicts, but there was no channel for "the shared component is wrong".
- **Rule now:** a shared class has one home (`components.css` / `layout.css`); an implementer reports a needed change to it instead of overriding it, and the lead fixes it once. A unit test fails if a class has a top-level rule in two stylesheets (`tests/unit/design-tokens.test.ts`).

### L13. Write the rule as a test whenever it can be one
- **What happened:** minutes after writing "no middle dots" into the design system, the implementer (Claude) added a `·` separator to a caption; it was caught only on re-reading. Rules that are tests (no static inline styles, type-scale sizes only, contrast, defined custom properties, one name per destination, single CSS home) never regressed during the work.
- **Why:** a rule you remember is a rule you sometimes forget, even right after writing it.
- **Rule now:** when a lesson or review finding can be expressed as lint, a unit test or a snapshot check, add it in the same change; prose rules are for what cannot be automated.

### Still open
- The Japanese hero heading on a 390px phone breaks inside a word (仕上/がり). `word-break: auto-phrase` made it worse in Chromium; the fix is likely a shorter heading or explicit `<wbr>` points in the ja copy. P3.

## 2026-12-02: the UI drifted until it looked unprofessional

Context: after the SEO, analytics, auth and rename releases the owner said the product "looks messy and not professional". An audit (`docs/design/ui-audit-2026-12-02.md`) found 176 automated layout problems and ~50 design findings; all three auditors (Claude, Codex, Antigravity) agreed on the big ones.

### L1. Nobody reviewed what the user sees
- **What happened:** every release passed `npm run check` and two independent code reviews, yet the mobile site scrolled sideways on every page, the header wrapped, and a developer note about `.env.local` sat on the home page.
- **Why:** the review brief asked for correctness, security, plan conformance and i18n. Reviewers read diffs; nobody opened a rendered page. Lint, typecheck, unit tests and build cannot see layout.
- **Rule now:** UI diffs are reviewed on screenshots. `scripts/review.ps1` captures every page at 1440 / 1024 / 390px with automatic layout checks and adds `scripts/review/ui-checklist.md` to both reviewers' brief. The implementer runs `npm run ui:snapshots` before and after and looks at the images. (AGENTS.md "UI changes", dev-loop Phase 2 step 3a.)

### L2. Tokens without a scale invite one-off values
- **What happened:** `globals.css` had good color tokens but no type or spacing scale, so each feature picked its own: 94 inline font sizes in 23 different values, ~270 inline `style` objects.
- **Why:** when the right value isn't named, the nearest guess goes inline, and each guess is reasonable on its own.
- **Rule now:** `docs/design/design-system.md` defines the type and spacing scales as tokens; static inline styles are banned by lint (only runtime values may be inline).

### L3. Content plans need a design step
- **What happened:** the SEO plan required FAQs, a "What is GroomShield" block and template links. They were added as plain lists and text walls, repeating the hero; the auth plan added "Sign in" to an already full header.
- **Why:** the plans specified *what* content to add, never *where it sits and how it looks*; the implementer filled the gap with the default markup.
- **Rule now:** a plan that changes anything visible has a **Design** section (placement at desktop and mobile, components used, the one primary action). The planner reads the design system and this file first. (`.claude/agents/planner.md`)

### L4. Test the long languages and the small screen first
- **What happened:** English looked roughly fine at 1440px; Chinese and Japanese nav labels wrapped, and language names broke one character per line (中/文, 日本/語).
- **Why:** the layout was built at one width in one language. CJK words have no spaces, so a squeezed flex item breaks between any two characters.
- **Rule now:** screenshots include zh / ja / ko and a 390px phone; short labels (nav, buttons, badges, tabs) are `nowrap` in a layout with room, Korean uses `word-break: keep-all`, and CJK gets its own `:lang()` font stacks and line-height.

### L5. Audience separation has to hold in the layout, not only in one component
- **What happened:** the navbar correctly showed pet owners a salon-branded header on the intake, but the shared root layout still added GroomShield's marketing footer and product links underneath.
- **Why:** the rule lived in `Navbar.tsx`; the layout around it didn't know about it.
- **Rule now:** the intake has its own shell; checklist rule 16.

### L6. "Generic AI look" is a real failure mode
- **What happened:** cream background, high-contrast serif, terracotta accent, tracked all-caps eyebrows, middle-dot meta strings, arrows on every link and identical rounded cards: Anthropic's `frontend-design` skill lists exactly this as the default template look.
- **Why:** each element was added because it "looks designed", not because it carried information.
- **Rule now:** decoration must carry information (checklist rule 14). See the design system's do / don't list.

### L7. Consent defaults are design decisions
- **What happened:** the waiver acknowledgements started checked, so an owner could sign without actively agreeing.
- **Why:** pre-filled demo data was convenient for testing and nobody questioned the default.
- **Rule now:** consent and legal checkboxes always start unchecked; demo convenience lives in sample-data buttons, not in defaults.

## External references worth re-reading

- Anthropic `frontend-design` skill: token plan first, one memorable element, avoid template chrome. https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md
- Vercel Web Interface Guidelines (also as an agent skill, `web-design-guidelines`): focus, hit targets, forms, motion, layout. https://github.com/vercel-labs/web-interface-guidelines
- Impeccable (`/audit`, `/critique`, `/normalize`, `/polish`): audit dimensions and design-drift checks. https://github.com/pbakaus/impeccable
- Utopia fluid type and space scales. https://utopia.fyi
- W3C Chinese / Korean layout requirements. https://www.w3.org/TR/clreq/, https://www.w3.org/TR/kore-lreq/
- WCAG 2.2 2.5.8 Target Size and 2.4.3 Focus Order (the 44px and `column-reverse` findings). https://www.w3.org/TR/WCAG22/
