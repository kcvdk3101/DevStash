# Feature Spec: Pin Snippets to Top of List

- **Status:** Implemented
- **Author:** Khoi Vuong
- **Date:** 2026-12-05
- **Tracking Issues:**
  - Backend: [#2](https://github.com/kcvdk3101/DevStash/issues/2) — Done (PR [#5](https://github.com/kcvdk3101/DevStash/pull/5))
  - UI: [#3](https://github.com/kcvdk3101/DevStash/issues/3) — Done (PR [#6](https://github.com/kcvdk3101/DevStash/pull/6))
  - Integration: [#4](https://github.com/kcvdk3101/DevStash/issues/4) — Done (QA Sign-off)

## 1. Problem & Goal
As an authenticated developer, I want to pin frequently used snippets so they always stay at the top of my snippet list regardless of when other unpinned snippets are edited.

## 2. Non-Goals (Out of Scope)
- Custom drag-and-drop ordering or `pinnedAt` timestamp sorting among pinned snippets.
- Per-user maximum pin limits.
- Pin controls or badges on `/snippets/[id]` or `/s/[shareId]`.

## 3. Data Model Changes
In `apps/api/prisma/schema.prisma` (`Snippet` model):
- Add `isPinned Boolean @default(false)`.
- Replace `@@index([userId, updatedAt])` with `@@index([userId, isPinned, updatedAt])`.
- Create a Prisma migration for SQLite.

## 4. API Contract
| Method | Path | Auth | Request | Response |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/snippets` | Yes | Existing query params (`q`, `lang`, `tag`, `page`, `limit`) | `200 { items, total, page, limit }` ordered by `isPinned DESC`, then `updatedAt DESC`; each item includes `isPinned: boolean` |
| `POST` | `/api/snippets` | Yes | Existing body + optional `isPinned?: boolean` (default `false`) | `201 { snippet }` including `isPinned` |
| `PATCH` | `/api/snippets/:id` | Yes | Partial body including optional `isPinned?: boolean` | `200 { snippet }` with updated `isPinned` |
| `GET` | `/api/snippets/:id` | Yes | Path param `id` | `200 { snippet }` including `isPinned` |

## 5. Acceptance Criteria
- **AC-1 (Default false):** Creating a snippet via `POST /api/snippets` without `isPinned` sets `isPinned: false` in the response.
- **AC-2 (Toggle pin via PATCH):** Owner can send `PATCH /api/snippets/:id` with `{ "isPinned": true }` and `{ "isPinned": false }` and receive `200` with the updated `snippet.isPinned` persisted in the database.
- **AC-3 (Pinned-first ordering):** `GET /api/snippets` returns all snippets with `isPinned: true` before `isPinned: false`; within each group, snippets are ordered by `updatedAt DESC` (preserved across keyword/lang/tag filtering and pagination).
- **AC-4 (Validation & Auth):** Sending a non-boolean `isPinned` (e.g., `"yes"`) returns `400 VALIDATION_ERROR`; unauthenticated requests return `401 UNAUTHORIZED`; another user attempting to pin someone else's snippet returns `403 FORBIDDEN`.
- **AC-5 (Dashboard pin indicator):** On `/`, pinned snippets in the sidebar list display a clear pin icon indicator.
- **AC-6 (Dashboard pin toggle):** On `/`, clicking the Pin/Pinned button in the Detail Pane calls `PATCH /api/snippets/:id`, updates UI state, and re-orders the list so pinned items move to the top.

## 6. Edge Cases & Security
- Ownership check via existing `findOwnedSnippetOrThrow(req.params, req.user!.userId)` protects `PATCH /api/snippets/:id` against IDOR (`403 FORBIDDEN`).
- Zod validates `isPinned: z.boolean()` at the boundary (`400 VALIDATION_ERROR`).
- `serializeSnippet` exposes `isPinned` without leaking `userId` or `passwordHash`.
- If toggling pin on the frontend fails (network/`500`), surface an error message rather than leaving stale UI state.

## 7. Test Plan
- [x] Backend unit & integration tests (`apps/api/tests/snippets-schema.test.ts`, `apps/api/tests/api.test.ts`): verified `AC-1`, `AC-2`, `AC-3`, `AC-4` (12/12 passed).
- [x] Frontend component/UI tests (`apps/web/tests/pin-snippets.test.tsx`, `apps/web/tests/snippet-detail.test.tsx`): verified `AC-5`, `AC-6` (12/12 web tests passed).
- [x] Verification & Smoke Test: `pnpm lint`, `pnpm typecheck`, `pnpm test` (24/24 passed), `pnpm build`, and local `pnpm dev` smoke test passed.
