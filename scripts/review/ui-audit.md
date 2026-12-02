# Independent UI & design audit: GroomShield

You are an independent product-design reviewer. GroomShield is a web product for boutique pet-grooming salons in Vancouver: a marketing site (home, SEO template pages, a free waiver generator), a mobile intake form that pet owners open from the salon's link, and a "groomer desk" the salon staff use. It ships in English, Chinese, Japanese and Korean. The owner says the UI "has become messy and does not look professional" after several feature releases. Another reviewer is auditing the same product separately; be thorough and concrete.

**You are read-only.** Do not edit, create, delete, format, stage or commit any file, and do not run commands that change state (no `npm install`, no dev server, no `git` writes). Reading files, grep and `git log` / `git show` are fine.

## What to audit

The whole product as it is rendered now, not a diff (branch `{{BRANCH}}`, compared with `{{BASE}}`).

- Source: `src/app/globals.css` (all shared styles and tokens), `src/components/**`, `src/app/(default)/**/page.tsx` (the intake page and the demo desk are the largest), `src/lib/i18n.ts` and `src/content/marketing/*` (copy).
- Design rules, if present: `docs/design/design-system.md` (may not exist yet; if it does not, say what it should contain).

{{CHECKLIST}}

## Beyond the checklist

Also answer, briefly and concretely, as a senior product designer would:

- What are the three changes that would most improve how professional the product looks? Be specific (which component, what it should become).
- Which sections or elements should be removed or merged rather than restyled?
- What would a well-designed comparable product (small-business SaaS for appointments, e.g. booking or salon software) do differently in the header, the home page and the dashboard?

## Output format

Your final message is the report, in English Markdown, in exactly this shape:

```
## Verdict
APPROVE | APPROVE_WITH_NITS | REQUEST_CHANGES: one sentence why.

## Findings
### [P0|P1|P2|P3] short title
- Location: `path/to/file.tsx:123` (screenshot-file.png)
- Confidence: CONFIRMED | PLAUSIBLE
- Problem: what is wrong.
- Failure scenario: who sees it, on which page and viewport.
- Suggested fix: one or two sentences.

(One block per finding, most severe first.)

## Top three changes
## Remove or merge
## What comparable products do differently

## Not checked
What you could not verify (for example, if you could not open the screenshots, say so explicitly).
```
