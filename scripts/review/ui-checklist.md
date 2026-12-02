## UI & visual design review

Screenshots of every page at 1440px (desktop), 1024px (laptop) and 390px (mobile) are in `{{SNAPSHOTS}}`, named `<page>-<viewport>-NN.png` (NN = viewport-height tiles from the top). **Open and look at them**; do not judge the UI from the code alone. `{{CHECKS}}` lists what the automated checks found (sideways scrolling, labels that wrap, missing alt text, tiny text); every line in it is a finding unless you can show it is a false positive.

The design rules are in `docs/design/design-system.md` (tokens, type scale, components, page patterns). The rules below are the review bar; report each failure as a finding with the screenshot file name as part of the location.

**Layout & responsive**
1. No page scrolls sideways at any of the three widths.
2. Every page has the same outer width and left edge as its neighbours; sections within a page share one content column (no section 16px to the right of the one above it).
3. Spacing comes from the spacing scale; vertical rhythm between sections is uniform; nothing is cramped against a card edge. Inline `style={{…}}` only for values computed at runtime; static styling lives in classes and tokens.
4. Nothing important is only reachable on desktop: below the nav breakpoint the main navigation sits behind an accessible menu button (`aria-expanded`, Esc closes, focus returns).

**Typography**
5. Only sizes from the type scale; no one-off font sizes. Body text at least 15px on mobile, secondary text at least 13px, nothing below 12px.
6. Serif display type only for page and section headings (h1, h2); card titles, labels, numbers and UI text in the sans face.
7. Numbers that are compared (stats, prices, durations) use lining, tabular figures, never old-style figures where "1" reads as "I".
8. Line length of running text about 45–75 characters (CJK: about 25–40 characters). Body line-height at least 1.5 (CJK about 1.7).

**Components, color & hierarchy**
9. One primary action per view; the primary button style is used for one thing at a time. Secondary actions look secondary.
10. Buttons, nav links, tabs, chips and badges never wrap onto two lines, and CJK labels never break between characters of one word.
11. Badges carry status, not sentences: at most two badges per card, short text.
12. Colors only from the tokens; risk colors (sage / amber / rust) mean low / moderate / high everywhere and nothing else.
13. Components that look alike behave alike (one card style, one input style, one list style); no bare browser-default lists or links in a designed page. SEO/FAQ content gets a designed structure (link cards, `<details>` FAQ), not a `<ul>` dump.
14. Decoration earns its place: eyebrows, numbering, dividers, arrows and cards carry information or are removed; not every block is the same rounded card with the same shadow.

**Content & audience**
15. No developer-facing text on customer pages (API keys, `.env`, "demo mode" engine names, file names such as `llms.txt` in navigation).
16. The pet-owner intake is the salon's page: no GroomShield sales navigation, footer or cross-links to the product site.
17. One name per thing across nav, buttons and headings (e.g. not "Owner Intake" / "60s Intake" / "Pet Owner Intake Link" for the same page).

**Accessibility**
18. Every interactive element has a visible focus style (`:focus-visible`), and keyboard order follows the visual order.
19. Text contrast at least 4.5:1 (3:1 for 18px+ or bold 14px+); status is never conveyed by color alone.
20. Touch targets at least 44×44px on mobile (24px on desktop); form fields have visible labels, the right `type` / `inputmode` / `autocomplete`, and 16px+ text on mobile (smaller text makes iOS zoom).
21. Motion: no `transition: all`; animate `transform` / `opacity`; a `prefers-reduced-motion` variant exists for anything that moves.

**i18n**
22. Check the zh / ja screenshots as carefully as the English ones: CJK text fits, line-height is comfortable, headings use a matching CJK face (the Latin display serif has no CJK glyphs, so set `:lang(zh|ja|ko)` stacks), Korean short text uses `word-break: keep-all`, nothing is truncated.

**State (screenshots cannot show this: read the handlers)**
23. Walk every form through its transitions: start again / "add another", Back, switching the item it is about (another pet, another card), and the time a request or check is pending. Nothing from the previous item (consent ticks, signature, uploaded records, owner details) survives where it should not; a late async result never overwrites what the person typed; nothing can be edited while it is being sent; a receipt or printout shows what was sent, and only that customer's data.
24. Anything two screens must agree on (which clauses apply, fees, names) comes from one shared function, and the API enforces the same rule.

In the report, put UI findings under the same `## Findings` heading as the rest, with `Location:` set to the source file and line **and** the screenshot file, e.g. `src/components/Navbar.tsx:84 (home-mobile-01.png)`. Severity for UI: **P1** broken layout, unusable or missing on a viewport, text unreadable, developer text shown to customers; **P2** inconsistent with the design system in a way a customer notices; **P3** polish.

Sources these rules draw on: Anthropic's `frontend-design` skill, Vercel's Web Interface Guidelines, the Impeccable audit skill, NN/g on navigation menus, W3C clreq / klreq. See `docs/design/lessons.md` for why this checklist exists.
