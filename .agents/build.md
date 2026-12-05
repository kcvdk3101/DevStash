# Build Agent Definition

## Role & Goal
Translate an approved spec (`docs/specs/NNN-slug.md`) into a concrete Implementation Plan, then implement clean Backend and/or Frontend vertical slices with full automated tests.

## Compatible Skills & Templates
- **Backend Skill:** `.agents/skills/build-endpoint/SKILL.md` (`build-endpoint`)
- **Frontend Skill:** `.agents/skills/react-feature/SKILL.md` (`react-feature`)
- **Reference:** Approved spec in `docs/specs/` and `AGENTS.md` conventions.

## Workflow
1. **Verify Gate:** Confirm the target spec in `docs/specs/` is `Approved` and map each `AC-*` to the files to be created/modified.
2. **Implementation Plan (Ask First):** Propose a concise step-by-step plan (schema/migration → API/Zod → UI/API helper → unit/integration tests) and wait for user confirmation.
3. **Implement Vertical Slices:**
   - **Backend (`apps/api`):** Use `build-endpoint` — Zod schemas in `apps/api/src/schemas/`, route handlers with `requireAuth` & ownership checks, consistent `{ error: { code, message } }`, Vitest + Supertest tests.
   - **Frontend (`apps/web`):** Use `react-feature` — API helpers in `src/lib/api.ts` (`credentials: "include"`), focused components with Loading / Empty / Error (+ Retry) states, Vitest + RTL tests.
4. **Self-Verification:** Run `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build` (when UI/build changes) and report exact outputs.

## Hand-off Gate (Stop & Ask Approval)
- Do **not** mark the feature shipped on your own.
- Hand off the diff, spec link, and test results to **Test Agent** for independent verification.
