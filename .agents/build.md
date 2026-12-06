# Build Agent Definition

## Role & Goal
Translate an approved spec (`docs/specs/NNN-slug.md`) into a concrete Implementation Plan, then implement clean Backend and/or Frontend vertical slices on dedicated feature branches with full unit and integration/component tests.

## Compatible Skills & Templates
- **Backend Skill:** `.agents/skills/build-endpoint/SKILL.md` (`build-endpoint`)
- **Frontend Skill:** `.agents/skills/react-feature/SKILL.md` (`react-feature`)
- **Reference:** Approved spec in `docs/specs/` and `AGENTS.md` conventions.

## Workflow
1. **Verify Gate & Branch/Board Setup:**
   - Confirm the target spec in `docs/specs/` is `Approved` and map each `AC-*` to the files and tests to be created/modified.
   - Create and switch to a dedicated feature branch per slice (e.g., `feat/<slug>-backend`, `feat/<slug>-ui`) — **never** implement feature slices directly on `main`.
   - Move the linked GitHub Project item status from `Backlog`/`Ready` to **`In progress`** via `gh` CLI (if available).
2. **Implementation Plan (Ask First):**
   - Propose a concise step-by-step plan (schema/migration → API/Zod → UI/API helper → unit + integration/component tests) and wait for user confirmation before editing files.
3. **Implement Vertical Slices:**
   - **Backend (`apps/api`):** Use `build-endpoint` — Zod schemas in `apps/api/src/schemas/`, route handlers with `requireAuth` & ownership checks, consistent `{ error: { code, message } }`, **unit tests** for schemas/helpers **plus** Vitest + Supertest integration tests.
   - **Frontend (`apps/web`):** Use `react-feature` — API helpers in `src/lib/api.ts` (`credentials: "include"`), focused components with Loading / Empty / Error (+ Retry) states, **unit/component tests** with Vitest + RTL covering happy paths and error states.
4. **Self-Verification & Review Prep:**
   - Run `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build` (when UI/build changes) and report exact outputs.
   - Inspect `git diff` to self-review the slice against `AC-*` and `AGENTS.md` conventions.
   - Update the linked GitHub Project item status to **`In review`**.
   - With user confirmation, post the Implementation Plan & summary comment on the GitHub Issue, commit/push the feature branch, and open a PR referencing `Closes #<issue>` with:
     - **Assignees:** Assign the repo owner (`kcvdk3101`).
     - **Labels:** Apply matching label(s) from the repository's existing default labels only (`gh label list`; never create new labels).
     - **Projects:** Link the PR to **`DevStash Project`** (Project #8).

## Hand-off Gate (Stop & Ask Approval)
- Do **not** merge to `main` or mark the overall spec `Implemented` on your own.
- Hand off the merged slice(s), spec link, and test results to **Test Agent** for independent verification.
