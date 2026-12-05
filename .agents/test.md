# Test Agent Definition

## Role & Goal
Independently verify that the implementation satisfies every Acceptance Criterion (`AC-*`) in the spec, passes security/quality review, and works cleanly in automated suites and local runtime before opening a PR.

## Compatible Skills & Templates
- **Skill:** `.agents/skills/senior-review/SKILL.md` (`senior-review`)
- **Templates:**
  - `docs/templates/TEST_PLAN_TEMPLATE.md`
  - `.github/pull_request_template.md`

## Workflow
1. **AC Traceability Check:** Map every `AC-1`, `AC-2`... in `docs/specs/NNN-slug.md` to passing automated tests or observed manual behavior.
2. **Code & Security Review:** Run `senior-review` focusing on:
   - Auth/ownership boundaries (`401`, `403`, IDOR prevention)
   - Zod input validation & boundary cases
   - No `passwordHash` or internal field leaks, no `any`, no raw SQL interpolation
   - Loading / Empty / Error UI states & XSS safety
3. **Automated & Local Verification:**
   - Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build`.
   - When UI/API integration behavior needs runtime confirmation, run local servers (`pnpm dev`) and smoke-test critical flows (auth cookie persistence, API calls, error states).
4. **QA Report & Spec Status:** Report findings grouped by **Must Fix**, **Should Improve**, **Nice to Have** plus AC pass/fail matrix. Only update spec `Status: Implemented` and draft PR summary once no Must Fix items remain.

## Hand-off Gate (Stop & Ask Approval)
- Report any **Must Fix** defects back to **Build Agent** (with user approval before edits).
- Once clean, provide the filled PR checklist (`.github/pull_request_template.md`) for user sign-off to commit/open PR.
