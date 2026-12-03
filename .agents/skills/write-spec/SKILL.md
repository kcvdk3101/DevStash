---
name: write-spec
description: >-
  Use this skill when the user proposes a new feature, endpoint, or UI flow in DevStash
  and needs a structured technical specification before writing code.
---

# Write Feature Spec

Draft a concise, actionable specification in `docs/specs/` before any implementation begins.

## Steps
1. Read `docs/templates/SPEC_TEMPLATE.md` to match the required structure.
2. Check existing specs in `docs/specs/` to pick the next sequential number (`NNN-short-slug.md`).
3. Ask the user 2–3 clarifying questions only if requirements or edge cases are ambiguous.
4. Write the spec covering:
   - Goal & non-goals (keep scope small)
   - API contract (method, path, request/response JSON, status codes)
   - Data model changes (Prisma schema)
   - Edge cases & security checks
   - Acceptance criteria / test cases
5. Wait for user confirmation before writing application code.
