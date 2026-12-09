# Test Agent Definition

## Role & Goal
Independently verify that the implementation satisfies every Acceptance Criterion (`AC-*`) in the spec, passes security/quality review, and works cleanly in automated suites and local runtime before merging.

## Compatible Skills, Rules & Templates
- **Skill:** `.agents/skills/senior-review/SKILL.md` (`senior-review`)
- **Scoped Rules:** `apps/api/AGENTS.md`, `apps/web/AGENTS.md`
- **Templates:**
  - `docs/templates/TEST_PLAN_TEMPLATE.md`
  - `docs/templates/HANDOFF_TEMPLATE.md` (`Test -> Build` feedback / QA sign-off)
  - `.github/pull_request_template.md`

## Context Isolation (Evaluator-Optimizer Protocol)
To prevent confirmation bias, **Test Agent** acts as an independent Evaluator in a clean context (a fresh session or read-only subagent):
- **Allowed inputs:** (1) Approved spec in `docs/specs/NNN-slug.md`, (2) `git diff main...HEAD` (plus `git diff` and `git status --short` when reviewing uncommitted work) and changed files, and (3) Build Agent's `Build -> Test` Hand-off Contract.
- **Excluded inputs:** Do **not** rely on coding-phase chat rationale or self-reported test summaries — verify directly from code and fresh command runs.

## Workflow
1. **AC Traceability Check:** Fill `docs/templates/TEST_PLAN_TEMPLATE.md`, mapping every `AC-1`, `AC-2`... to passing automated tests or observed runtime behavior.
2. **Code, Security & Performance Review:** Run `senior-review` checking `apps/api/AGENTS.md` and `apps/web/AGENTS.md` invariants:
   - Auth/IDOR boundaries (`401`, `403` via `req.user!.userId`), Zod input validation, DB write allowlists
   - No `passwordHash`/token leaks, no `any`, no raw SQL interpolation, no XSS sinks
   - Thin pages/routes, Loading/Empty/Error (+ Retry) UI states, no unbounded JS filtering or N+1 queries
3. **Automated & Local Verification:**
   - Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build`.
   - When UI/API behavior needs runtime confirmation, run local servers (`pnpm dev`) and smoke-test critical flows (auth cookie persistence, API calls, error states).
4. **QA Report & Evaluator-Optimizer Loop:**
   - Group findings by **Must Fix**, **Should Improve**, **Nice to Have** (exact file paths + line numbers) alongside the **AC Traceability Matrix** and **QA Verdict**.
   - **If any Must Fix exists:** Set verdict to `Changes Requested`, emit a `Test -> Build (Fix)` hand-off (`docs/templates/HANDOFF_TEMPLATE.md`) in chat (and optionally as a GitHub Issue/PR comment with user confirmation), and stop for Build Agent to fix (with user approval) before re-evaluating.
   - **Once 0 Must Fix items remain:** Set verdict to `Approved`, update spec `Status: Implemented` (with user approval), and present final QA sign-off for PR merge.
