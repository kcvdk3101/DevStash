# Feature Spec: <Feature Name>

- **Status:** Draft | Approved | Implemented
- **Author:** <Name>
- **Date:** YYYY-MM-DD
- **GitHub Issue:** #<number> (DevStash Project #8)

## 1. Problem & Goal
Why are we building this, and what does success look like?

## 2. Non-Goals (Out of Scope)
Explicitly list what we are *not* building in this slice.

## 3. Data Model Changes
Prisma model / field additions or schema updates.
- **Migration / Rollback Impact:** Additive vs. breaking SQL notes (new `NOT NULL` columns require `@default` or backfill).

## 4. API Contract
| Method | Path | Auth | Request | Response |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/...` | Yes/No | Query/Body | `200 { ... }` |

## 5. Acceptance Criteria
Number every criterion so Build and Test phases can trace it 1-to-1:
- **AC-1:** <Testable requirement / expected status & behavior>
- **AC-2:** <Testable requirement / expected status & behavior>
- **AC-3:** <Testable failure or edge-case behavior>

## 6. Edge Cases & Security
- Ownership / authorization checks (`401` / `403` via `req.user!.userId`)
- Input validation rules (Zod boundaries)
- Error codes (`VALIDATION_ERROR`, `NOT_FOUND`, `FORBIDDEN`, etc.)

## 7. Test Plan
- [ ] Unit / integration tests to add (`apps/api/tests/`, `apps/web/tests/`)
- [ ] Manual verification steps
