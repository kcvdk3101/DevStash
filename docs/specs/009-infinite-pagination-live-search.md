# Feature Spec: Infinite Scroll, Cursor Pagination & Smooth Live Search

- **Status:** Implemented
- **Author:** Khoi Vuong
- **Date:** 2026-12-15
- **GitHub Issue:** [#30](https://github.com/kcvdk3101/DevStash/issues/30) (DevStash Project #8)

## 1. Problem & Goal

### Problem
- `GET /api/snippets` (`apps/api/src/services/snippets.ts`) currently only supports offset pagination (`page`/`limit`, default `20`) ordered by `[{ isPinned: "desc" }, { updatedAt: "desc" }]` without a deterministic `id` tie-breaker, which can drift or duplicate rows when snippets share timestamps or new snippets are inserted mid-scroll.
- `apps/web/src/hooks/useSnippets.ts` fetches only page 1 via `useQuery`, so users with more than 20 snippets cannot browse older snippets in the dashboard list.
- Updating live search (`query`) or language/tag filters switches to a blank loading skeleton instead of keeping previously fetched snippets visible while the new query loads.

### Goal
Add backward-compatible **cursor pagination** (`cursor`, `nextCursor`, `hasMore`) with deterministic ordering in `apps/api`, and upgrade `apps/web` to **TanStack React Query `useInfiniteQuery` + `keepPreviousData` + `AbortSignal` cancellation** with a **Load more** control, `IntersectionObserver` infinite scroll, and inline Load-more Error + Retry recovery.

## 2. Non-Goals (Out of Scope)
- Any Prisma schema or PostgreSQL table/column migrations (existing `@id` and `@@index([userId, isPinned, updatedAt])` suffice).
- Optimistic UI mutations or soft-delete / undo trash (reserved for a dedicated follow-up spec).
- Any changes to `/snippets/[id]` detail or `/s/[shareId]` public share pages.

## 3. Data Model Changes
None (zero Prisma schema or database migration impact; leverages existing `Snippet.id`, `isPinned`, `updatedAt`, and `@@index([userId, isPinned, updatedAt])`).

## 4. API Contract

| Method | Path | Auth | Request | Response |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/snippets` | Cookie (`requireAuth`) | Query: `q?`, `lang?`, `tag?`, `cursor?` (`/^[a-zA-Z0-9_-]+$/`, max 64), `page?` (int `>= 1`, default `1`), `limit?` (int `1..50`, default `20`) | `200 { items: SerializedSnippet[], total: number, page: number, limit: number, nextCursor: string \| null, hasMore: boolean }` |

### Pagination Semantics
- **Deterministic Ordering:** `orderBy: [{ isPinned: "desc" }, { updatedAt: "desc" }, { id: "desc" }]`.
- **Cursor Mode (`cursor` provided):** Takes precedence over `page`; queries Prisma with `cursor: { id: query.cursor }, skip: 1, take: query.limit + 1`.
- **Offset Mode (`cursor` omitted):** Backward-compatible `skip = (query.page - 1) * query.limit`, `take: query.limit + 1`.
- **Window & Metadata:** Executes `findMany` and `count({ where })` inside `prisma.$transaction`. Sets `hasMore = rows.length > query.limit`, slices `items` to `query.limit`, and sets `nextCursor = hasMore ? items[items.length - 1].id : null`.
- **Errors:** `400 VALIDATION_ERROR` for invalid `cursor` / `limit` / `page`; `401 UNAUTHORIZED` when unauthenticated.

### Client Gateway (`apps/web/src/lib/api.ts`)
- `api.listSnippets(params?: { q?: string; lang?: string; tag?: string; cursor?: string; limit?: number }, options?: RequestOptions)` forwards query params + `signal?: AbortSignal` and returns `{ items: Snippet[]; total: number; page?: number; limit?: number; nextCursor: string | null; hasMore: boolean }`.

## 5. Acceptance Criteria

- **AC-1 (Backend Cursor Pagination & Deterministic Order):**
  - **Given** an authenticated user owns more than `limit` snippets (including pinned items and rows sharing the same `updatedAt`)
  - **When** they request `GET /api/snippets?limit=N` and follow `nextCursor` via `GET /api/snippets?cursor=<nextCursor>&limit=N`
  - **Then** the API returns `200` with `{ items, total, page, limit, nextCursor, hasMore }` ordered by `isPinned DESC, updatedAt DESC, id DESC`, queries `take: limit + 1` inside `prisma.$transaction`, and traverses all pages with zero duplicates or skipped rows.

- **AC-2 (Backend Backward Compatibility & Security):**
  - **Given** `GET /api/snippets` is called without `cursor`
  - **When** `page` and `limit` are supplied
  - **Then** offset pagination works as before while including `nextCursor` and `hasMore`
  - **And** when an unknown, deleted, or another user's `cursor` ID is supplied, it returns `200` with `items: []`, `hasMore: false`, and `nextCursor: null` without leaking cross-user existence
  - **And** when `cursor` fails Zod validation (`/^[a-zA-Z0-9_-]+$/`, max `64`), it returns `400 VALIDATION_ERROR`
  - **And** when unauthenticated, it returns `401 UNAUTHORIZED`.

- **AC-3 (Client Gateway `api.ts`):**
  - **Given** `apps/web/src/lib/api.ts` exposes `api.listSnippets`
  - **When** it is called with optional `cursor`, `limit`, `q`, `lang`, `tag` and `options?: RequestOptions` (`signal`)
  - **Then** Axios forwards the query parameters and `AbortSignal` and resolves with typed `{ items: Snippet[]; total: number; nextCursor: string | null; hasMore: boolean; page?: number; limit?: number }`.

- **AC-4 (`useSnippets` `useInfiniteQuery` & `keepPreviousData`):**
  - **Given** the dashboard mounts `useSnippets(true)`
  - **When** the user enters a search query / changes filters (~250 ms debounce) or fetches additional pages
  - **Then** `useSnippets` uses `useInfiniteQuery` keyed by `snippetKeys.list(filters)` with `getNextPageParam`, `placeholderData: keepPreviousData`, and `signal` forwarding to cancel superseded in-flight search requests
  - **And** it flattens pages into a deduplicated snippet array while preserving `selectedId` tracking and `allTags`.

- **AC-5 (`InfiniteData` Mutation Cache Sync):**
  - **Given** one or more pages or filter views are cached under `snippetKeys.lists()`
  - **When** the user toggles pin or share on a snippet
  - **Then** all cached `InfiniteData` list queries update in place (re-sorting pinned items on pin) without triggering unnecessary active list refetches
  - **And** when a snippet is created or deleted, `snippetKeys.lists()` is invalidated.

- **AC-6 (Smooth Live Search & Infinite Scroll UI):**
  - **Given** `SnippetList` has already loaded snippets
  - **When** the user changes search or filters while `isPlaceholderData` is active
  - **Then** previously loaded items remain visible with a non-blocking updating indicator instead of flashing a blank skeleton
  - **And** when `total > 0`, `Showing X of Y` is displayed
  - **And** when `hasMore` is `true`, a **"Load more"** button (disabled with `"Loading more..."` while fetching) and an SSR/jsdom-safe `IntersectionObserver` sentinel trigger `fetchNextPage()`.

- **AC-7 (Load-More Error & Retry Resilience):**
  - **Given** page 1 or more snippets are already rendered in `SnippetList`
  - **When** `fetchNextPage()` fails
  - **Then** the already-loaded snippets remain visible and an inline `role="alert"` error message with a **Retry** button is rendered
  - **And** when **Retry** is clicked, `fetchNextPage()` is retried without wiping loaded items.

- **AC-8 (Test Coverage — API & Web):**
  - **Given** the backend and frontend implementation is complete
  - **When** `apps/api/tests/` and `apps/web/tests/` are executed
  - **Then** `snippets-schema.test.ts` and `api.test.ts` verify cursor validation, multi-page traversal, unknown/cross-user cursor isolation, `400`/`401`, and `page` fallback
  - **And** `apps/web/tests/` keeps all existing suites green while testing multi-page `Load more`, `keepPreviousData` smooth live search, `loadMoreError` + Retry, and `InfiniteData` pin/share cache synchronization.

- **AC-9 (Cross-Workspace Quality & Skill Verification):**
  - **Given** all code, docs, and tests are in place
  - **When** `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, and separate independent `api` (`apps/api/AGENTS.md` + `build-endpoint`) and `web` (`apps/web/AGENTS.md` + `react-feature`) skill reviews run
  - **Then** all workspace gates pass with zero errors and no `any`, and both independent reviews report `0 Must Fix`.

## 6. Edge Cases & Security
- **Cursor Ownership & Non-Existent Cursor (`403`/IDOR Check):** `buildListWhere(req.user!.userId, query)` always scopes `where.userId`. Passing a deleted cursor ID or another user's snippet ID alongside `where: { userId }` returns `items: []`, `hasMore: false`, `nextCursor: null` — never `500` and never revealing whether another user owns that ID.
- **Page Flattening Deduplication:** When a snippet is updated between page 1 and page 2 fetches, flattening `data.pages` in `useSnippets` deduplicates by `snippet.id` (preserving first occurrence order) so React never sees duplicate `key={snippet.id}` entries.
- **Keep-Previous-Data vs. Initial Load Distinction:** Initial load (`isPending`) shows the loading skeleton; subsequent filter/search updates with `isPlaceholderData` keep previous items visible and show a subtle status indicator (`Updating...`) without flashing Empty/Loading states.
- **Hydration & Environment Safety:** Guard `typeof IntersectionObserver !== "undefined"` inside `useEffect` in `SnippetList.tsx` (never access browser-only globals during render).
- **Backward-Compatible Accessibility & Test Labels:** Preserve existing labels/roles relied upon by tests (`aria-label="Pinned"`, `Pin`/`Pinned`, `New Snippet`, `Delete snippet`, `Public`/`Private`, `Copy`/`Copied`, `role="alert"`, `role="status"`, `Clear filters`, `Create Snippet`, `Retry`).

## 7. Test Plan
- [x] Backend unit tests for `listQuerySchema` `cursor` validation (`apps/api/tests/snippets-schema.test.ts`).
- [x] Backend integration tests against `devstash_test` covering cursor pagination, tie-breaking, unknown/other-user/filtered cursor isolation, invalid cursor `400`, and `page` fallback (`apps/api/tests/api.test.ts` — `apps/api`: 4/4 files, 31/31 tests).
- [x] Frontend Vitest + RTL tests covering `useInfiniteQuery` Load more, `IntersectionObserver`, `keepPreviousData` smooth search, `loadMoreError` + Retry, and `InfiniteData` pin/share cache updates (`apps/web/tests/` — `apps/web`: 9/9 files, 41/41 tests).
- [x] Separate verification passes for `api` (`apps/api/AGENTS.md` + `build-endpoint`) and `web` (`apps/web/AGENTS.md` + `react-feature`), with all Phase 3 Must Fix / Should Improve / Nice to Have items resolved (`AC-9`).
- [x] Full workspace gates pass: `pnpm lint`, `pnpm typecheck`, `pnpm test` (`72/72`), and `pnpm build` (`AC-9`).
