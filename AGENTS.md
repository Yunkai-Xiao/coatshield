<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Development workflow (plan → implement → independent review)

Every non-trivial change goes through three roles, each played by a different model:

| Role | Who | Output |
| :--- | :--- | :--- |
| Planner | Claude **Fable** (`.claude/agents/planner.md`) | `docs/plans/YYYY-MM-DD-<slug>.md` |
| Implementer | Claude **Opus** (the main Claude Code session) | Code on a feature branch, passing `npm run lint` and `npm run build` |
| Reviewers | **Codex CLI** and **Antigravity CLI (`agy`)**, independently and in parallel | `.reviews/<branch>/round-N/{codex,agy}.md` via `scripts/review.ps1` |

The implementer verifies every review finding in the code before acting on it, then records each decision (fix / reject / defer, with the reason) in the plan's **Review log**. In Claude Code the whole loop runs with `/dev-loop <task>` (`.claude/skills/dev-loop/SKILL.md`).

Trivial changes (typo, copy text, a single obvious one-line fix) may skip the planner, but not the build check.

### UI changes

Anything a user sees (pages, components, CSS, copy) follows `docs/design/design-system.md` and gets a visual check, because tools like lint and build cannot see layout:

- The plan has a **Design** section: where the element sits, which design-system components it uses, how it looks on mobile.
- The implementer runs `npm run ui:snapshots` (screenshots of every page at 1440 / 1024 / 390px plus automatic layout checks) before and after the change, opens the screenshots, and fixes anything new in `checks.md`.
- `scripts/review.ps1` captures the same screenshots and adds the UI checklist (`scripts/review/ui-checklist.md`) to both reviewers' brief whenever the diff touches UI files. `-UiAudit` audits the whole product's UI.
- Lessons from past mistakes are in `docs/design/lessons.md`; read it before planning or building UI, and add to it when a review finds a new kind of problem.

**If you are a reviewer** (Codex, Antigravity, or any model asked to review): you are read-only. Do not edit, create, delete, stage or commit files, and do not run commands that change state. Report findings; the implementer fixes them.
