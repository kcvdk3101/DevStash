# Feature Spec: Get Snippet by ID

- **Status:** Implemented
- **Author:** Khoi Vuong
- **Date:** 2026-12-02

## 1. Problem & Goal
As an authenticated user, I want to fetch the full details of a single snippet I own by its `id` (`GET /api/snippets/:id`) so the client can display a dedicated snippet detail view without fetching the entire snippet list.

Success looks like:
- Authenticated owners receive `200 OK` with the serialized snippet object.
- Unauthenticated, unauthorized, malformed, or non-existent requests fail safely with DevStash's standard JSON error shape.

## 2. Non-Goals (Out of Scope)
- Updating the web UI detail view or adding a copy-to-clipboard SVG button (will be a separate UI vertical slice).
- Editing snippet content from the detail view (already covered by `PATCH /api/snippets/:id`).
- Changing the public read-only share endpoint (`GET /api/public/:shareId`).

## 3. Data Model Changes
- None (uses existing `Snippet` model in `apps/api/prisma/schema.prisma`).

## 4. API Contract
| Method | Path | Auth | Request | Response |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/snippets/:id` | Yes (`devstash_token` cookie via `requireAuth`) | Path param: `id` (non-empty alphanumeric/hyphen/underscore string, max 64 chars) | `200 { "snippet": { "id", "title", "language", "content", "notes", "tags", "isPublic", "shareId", "createdAt", "updatedAt" } }` |

## 5. Edge Cases & Security
- **Authentication (`401 UNAUTHORIZED`):** Requests without a valid `devstash_token` `HttpOnly` cookie are rejected by `requireAuth`.
- **Input validation (`400 VALIDATION_ERROR`):** Validate `req.params` with Zod (`id: z.string().trim().min(1).max(64).regex(/^[a-zA-Z0-9_-]+$/)`). Invalid IDs fail at the boundary before hitting Prisma.
- **Not found (`404 NOT_FOUND`):** Return `{ "error": { "code": "NOT_FOUND", "message": "Snippet not found" } }` when no snippet exists for the given `id`.
- **Ownership / Authorization (`403 FORBIDDEN`):** Verify `existing.userId === req.user!.userId`. If another user owns the snippet, return `{ "error": { "code": "FORBIDDEN", "message": "You do not own this snippet" } }`.
- **Data minimization:** Reuse `serializeSnippet` so internal fields like `userId` and any user credentials (`passwordHash`) are never exposed.

## 6. Test Plan
- [ ] Integration test (`apps/api/tests/api.test.ts`):
  - `200` — Owner fetches their own snippet and receives the expected serialized payload (with parsed `tags` array).
  - `400` — Malformed `id` param (e.g., invalid characters) returns `400 VALIDATION_ERROR`.
  - `401` — Unauthenticated request returns `401 UNAUTHORIZED`.
  - `403` — Authenticated User B attempting to fetch User A's snippet returns `403 FORBIDDEN`.
  - `404` — Validly formatted but non-existent `id` returns `404 NOT_FOUND`.
- [ ] Automated verification:
  - `pnpm --filter @devstash/api typecheck`
  - `pnpm --filter @devstash/api test`
  - `pnpm lint`
