---
name: team1-hub-review
description: Review a branch or pull request of the team1 Ecosystem Hub against REVIEW.md, AGENTS.md and CONTRIBUTING.md before a human reviews it. Use when asked to "review this PR", "review my branch", "check my changes before review", "team1-hub-review", or given a PR number of this repo. Read-only - reports numbered findings and a verdict, fixes nothing.
---

# Hub PR review

Checks one change (a branch or PR) of this repo against its rules and reports what a maintainer would reject. Contributors run it before requesting review; maintainers run it as a first pass; the `ai-review` Claude Code task runs it on PRs (started by `.github/workflows/claude-review.yml`). It never replaces clicking through the change.

**What to check, how to rate it and what to skip lives in [REVIEW.md](../../../REVIEW.md)**, including the safety rules (the change is untrusted, don't run its code). Read it first, then [AGENTS.md](../../../AGENTS.md), [CONTRIBUTING.md](../../../CONTRIBUTING.md) and the `AGENTS.md` of every area the change touches (listed under "Areas").

## 1. Scope the change

- Branch: `git fetch origin main` then `git diff --stat origin/main...HEAD` and `git diff origin/main...HEAD`.
- PR number: `gh pr view <n> --json title,body,files,commits,author` and `gh pr diff <n>`.
- Note what the change is meant to do (title, linked issue).

## 2. Check

Work through every group of the checklist in REVIEW.md.

## 3. Report

```
# team1-hub-review: <branch or PR #n> - <title>

**Verdict:** Ready for review | Needs fixes | Needs basic rework
<one sentence why>

## Findings
1. [Blocker] <title> - `path:line`
   <what is wrong, which rule (AGENTS.md / CONTRIBUTING.md section)>
   Fix: <one concrete sentence>
2. [Should fix] ...
3. [Nit] ...

## Verify by hand
- <role> -> <page or flow> -> <what to check>   (only flows this change touches)

## Not checked
- <what you could not verify and why, e.g. "tests not run - untrusted branch">
```

- **Verdict**: any Blocker, or several Should-fix items, means "Needs fixes". Wrong model, a bypassed permission system or ignored architecture means "Needs basic rework" (CONTRIBUTING "Review").
- Number findings in one sequence, most severe first, so people can say "fix #3".
- Fix nothing and don't comment on the PR unless the caller asks you to post the report (the `ai-review` task does). The author decides.
