---
name: github-pr-workflow
description: >-
  Runs the DevStash commit and pull request workflow: preflight checks, commit with the required
  Co-authored-by trailer, push of a feature branch, PR creation with assignee, existing labels and
  project, and CI Gate verification. Use when the user asks to commit, push, open a PR, or check CI.
---

# GitHub PR Workflow

The preflight script is [preflight-pr.mjs](./scripts/preflight-pr.mjs).

## Steps
1. Run `node .agents/skills/github-pr-workflow/scripts/preflight-pr.mjs`; fix every `[FAIL]` first.
2. Run `pnpm lint`, `pnpm typecheck`, `pnpm test` (plus `pnpm build` for UI changes) and keep the output.
3. Commit only after the user asks. Use a conventional message and end with a blank line then:
   `Co-authored-by: Gemini <200291788+gemini-code-assist@users.noreply.github.com>`
4. Push the feature branch: `git push -u origin <branch>` (never commit or push feature work to `main`).
5. Run `gh label list` and choose only existing labels (never create new ones).
6. Open the PR with `gh pr create`: fill `.github/pull_request_template.md`, add
   `--assignee kcvdk3101`, `--label <existing>`, and `--project "DevStash Project"`.
7. Check CI with `gh pr checks <number>`. The required check is **CI Gate**; skipped path-filtered
   jobs are expected for docs/config-only changes. Report the PR URL and check status.
8. Merge only when the user asks (squash, delete branch).
