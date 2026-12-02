---
name: dev-loop
description: Run GroomShield's development loop for a feature or non-trivial fix - Claude Fable writes the plan, Claude Opus (this session) implements it, Codex CLI and Antigravity CLI review it independently, and Opus verifies and triages every finding. Use when the user types /dev-loop <task> or asks to build a feature "the usual way" / "with the workflow".
---

# GroomShield dev loop: plan → implement → independent review

Task: $ARGUMENTS

Roles are fixed: **Fable plans, Opus implements, Codex + Antigravity review.** You, the main session, are the implementer and the orchestrator. If this session is not running on an Opus model, tell the user to switch the model to Opus before Phase 2.

Keep the user's task list current with one step per phase below.

## Phase 0: Branch

- Never work on `main`. If on `main`, create `feat/<slug>` or `fix/<slug>` first. A Claude Code worktree branch is fine as is.
- If `node_modules` is missing, run `npm install` (in the background; it takes a while) and wait for it to finish before Phase 1: the planner needs `node_modules/next/dist/docs/`.

## Phase 1: Plan (Fable)

1. Spawn the `planner` agent (`.claude/agents/planner.md`, runs on Fable). If that agent type is not available (agent definitions load at session start, so a session that predates the file won't have it), spawn a `general-purpose` agent with `model: fable` whose brief starts with "Act as the planner defined in `.claude/agents/planner.md`: read it and follow it exactly; the only file you may write is the plan." Its brief: the task verbatim, plus anything the user said in this conversation that constrains it (decisions, preferences, things ruled out). It writes `docs/plans/YYYY-MM-DD-<slug>.md`.
2. Read the whole plan yourself. If a step is vague, contradicts the code, or misses a Next.js 16 constraint, send it back to the same planner agent (SendMessage) with the specific problem. Do not quietly rewrite the plan yourself.
3. **No approval gate by default** (owner preference): once the plan passes your own review, set `Status: approved (implementer review; open-question defaults accepted)` and go straight to Phase 2, telling the user in one line what the plan does. Stop and ask only when an open question is genuinely the owner's call: spending money, choosing which third party receives client data, legal wording, or a change to the product's scope or pricing.

## Phase 2: Implement (Opus)

1. Follow the plan step by step. Before writing Next-specific code, read the relevant guide in `node_modules/next/dist/docs/` (see `AGENTS.md`).
2. If reality forces a deviation from the plan, make the smallest sensible change and record it under a `## Deviations` heading in the plan, with the reason. Stop and ask the user if the deviation changes the goal or scope.
3. Each new user-visible string gets en / zh / ja / ko entries.
3a. **UI changes** (pages, components, CSS, copy): follow `docs/design/design-system.md` and read `docs/design/lessons.md` first. With a dev server running, run `npm run ui:snapshots -- <url> .reviews/ui-snapshots/before` before your first edit and `... /after` when done. Open the affected screenshots yourself (desktop, laptop and mobile, plus zh or ja) and compare; `after/checks.md` must not list anything that `before/checks.md` did not. No inline `style` except runtime values; no new font sizes or colors outside the tokens.
4. Before review, `npm run check` (lint, typecheck, Vitest, build) must pass, and new behaviour has tests in `tests/`. Fix failures yourself; reviewers' time is for things tools can't catch.
5. Do not commit before the independent review; commit after Phase 4/5 (see Phase 6).

## Phase 3: Independent review (Codex + Antigravity)

Run in the background (it takes several minutes; you will be notified when it exits):

```
pwsh -NoProfile -File scripts/review.ps1 -Plan docs/plans/<plan>.md
```

When the diff touches UI files it first captures screenshots and layout checks into the round's `ui/` folder and adds the UI checklist to the brief (pass `-BaseUrl http://localhost:<port>` if a dev server is already running for this checkout; otherwise it starts one). It reviews everything on the branch since `main` (committed, uncommitted and untracked), runs both reviewers in parallel and read-only, and writes `.reviews/<branch>/round-N/{codex,agy,summary}.md`. Exit code: `0` every reviewer produced a report (whatever its verdict), `1` a reviewer failed or timed out, `2` HEAD / index / working tree changed during the review. On `2`, stop and show the user `git status` / `git diff` before anything else. A summary line marked **STALE** is a verdict on different code or a different plan; rerun that reviewer before relying on it.

If one reviewer fails or times out, read its `.log`, fix the cause if it is local (bad flag, path), and retry it once alone **in the same round**, with the same plan: `-Plan <plan> -Round <N> -Reviewers codex` (or `agy`). If it still fails, tell the user why (auth, model not available, CLI outdated). Do not silently continue with one reviewer.

## Phase 4: Triage (Opus)

Read both reports in full. For **every** finding:

1. Open the cited code (and, for UI findings, the cited screenshot) and check the claim yourself. Reviewers are often wrong; a finding is not true because it is confident, and it is not false because only one reviewer raised it.
2. Decide: **Fix**, **Reject** (with the evidence: why the failure scenario cannot happen), or **Defer** (real, but out of this plan's scope; becomes a follow-up).
3. P0 and P1 findings may only be rejected with concrete evidence. When the two reviewers contradict each other, decide from the code, not by vote.

Append to the plan's `## Review log`:

```markdown
### Round N (codex: <verdict>, agy: <verdict>)
| # | Source | Sev | Finding | Decision | Reason / evidence |
| - | ------ | --- | ------- | -------- | ----------------- |
| 1 | codex, agy | P1 | ... | Fix | ... |
```

Then make the fixes and re-run `npm run check`.

## Phase 5: Re-review (at most once)

Run a second round only if round 1 led to a fix for any P0/P1, or to changes beyond a few lines. Round 2 checks the fixes and anything new; triage it the same way. Never run a third round automatically. If problems remain, stop and put them to the user.

## Phase 6: Hand-off

- Set the plan's `Status: implemented`.
- If review found a kind of problem that the plan, the design system or the checklist should have prevented, add a short entry to `docs/design/lessons.md` (UI) or the plan's review log (other), and tighten the rule that would have caught it.
- Commit on the feature branch without asking (code + plan together; `.reviews/` is git-ignored). Push, open a PR, or deploy only after the user says so: those leave this machine.
- Tell the user: what was built, the review verdicts, what was fixed / rejected / deferred (with the plan path), and anything not verified (needs a browser, live API key, database). Deferred findings are follow-up tasks; continue with the next roadmap phase unless the user said otherwise.

## Skipping phases

- Trivial change (typo, copy text, one obvious line): skip Phase 1; Phase 3 is optional, lint/build is not.
- The user can ask to skip any phase explicitly. Note the skip in the plan or in your final message.
