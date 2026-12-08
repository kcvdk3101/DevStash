---
name: write-spec
description: >-
  Drafts a concise technical specification in docs/specs/ with goals, API contract, data model
  changes, edge cases, and numbered acceptance criteria (AC-1, AC-2, ...). Use when the user proposes
  a new feature, endpoint, or UI flow in DevStash and needs a spec before any code is written.
---

# Write Feature Spec

Draft the spec in `docs/specs/` before any implementation begins.

## Steps
1. Read `docs/templates/SPEC_TEMPLATE.md` and match its structure.
2. List `docs/specs/` and pick the next number (`NNN-short-slug.md`).
3. Inspect the current code so the contract matches reality, not assumptions:
   `apps/api/prisma/schema.prisma`, `apps/api/src/routes/`, `apps/api/src/schemas/`,
   and `apps/web/src/lib/api.ts`.
4. Ask the user 2-3 clarifying questions only if requirements or edge cases are ambiguous.
5. Write the spec with `Status: Draft` covering:
   - Goal and explicit non-goals (keep scope small)
   - API contract: method, path, request/response JSON, status codes, error codes from
     `.agents/skills/build-endpoint/references/api-conventions.md` (or `apps/api/src/lib/errors.ts`)
   - Data model changes (Prisma) and migration impact
   - Edge cases, auth (`401`/`403`), validation rules
   - Numbered acceptance criteria `AC-1`, `AC-2`, ... each testable
6. Stop and wait for user approval (`Status: Approved`) before writing application code.
