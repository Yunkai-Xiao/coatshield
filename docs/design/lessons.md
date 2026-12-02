# Design lessons

What went wrong with GroomShield's UI, why, and the rule that now prevents it. Read this before planning or building anything a user sees; add an entry whenever a review finds a new kind of UI problem. Newest first.

Each entry: **what happened → why → the rule now (and where it is enforced)**.

---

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
