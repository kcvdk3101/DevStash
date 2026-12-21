# Feature Spec: Collections / Folders & Professional `README.md` Refresh

- **Status:** Approved
- **Author:** Khoi Vuong
- **Date:** 2026-12-20
- **GitHub Issue:** [#48](https://github.com/kcvdk3101/DevStash/issues/48) (DevStash Project #8)

## 1. Problem & Goal

### Problem
- Snippets in DevStash ([schema.prisma](file:///Users/KhoiVuong/Projects/DevStash/apps/api/prisma/schema.prisma)) can currently only be categorized flatly by `language` and `tags`. As a developer's personal library grows, structured folders (`Collections`, such as *Docker*, *Prod Incident*, or *SQL*) make related snippets and runbooks easier to group and browse.
- The root [README.md](file:///Users/KhoiVuong/Projects/DevStash/README.md) is outdated — it still lists `Next.js 15` instead of the actual upgraded stack (`Next.js 16.5`, `Express 5.3`, `Prisma 7.10`, `TypeScript 7.0`, `Vitest 5`) and omits recently shipped features (Design System, Cursor Pagination + Live Search, Syntax Highlighting, `Cmd+K` Command Palette, and Collections).

### Goal
Deliver structured 1-N `Collections` organization plus a portfolio-grade `README.md` refresh across two small, vertical-slice PRs:
- **PR 1 (Backend):** Additive Prisma migration (`Collection` model + nullable `Snippet.collectionId` with `onDelete: SetNull`), `/api/collections` CRUD API, `collectionId` filtering & assignment on `/api/snippets`, and Vitest + Supertest integration tests.
- **PR 2 (UI + Docs):** Dashboard Sidebar Collections management (Create, Rename, Delete, filter, accurate `snippetCount`), collection assignment/change controls in `CreateSnippetModal` and `SnippetPreview`, Vitest + RTL tests, and the full professional `README.md` refresh.

## 2. Non-Goals (Out of Scope)
- Nested subfolders / hierarchical trees (flat 1-N collections only).
- Many-to-many assignment (each snippet belongs to at most one `Collection`, or `null` for Uncategorized).
- Shared/team collections, roles, or RBAC.
- Custom collection icons or color pickers in this slice.
- Modifying public share route visibility rules (`/s/[shareId]` does not expose the owner's private collection name or `collectionId`).

## 3. Data Model Changes

### Prisma Schema (`apps/api/prisma/schema.prisma`)
- Add model `Collection`:
  ```prisma
  model Collection {
    id        String    @id @default(cuid())
    name      String
    userId    String
    user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)
    snippets  Snippet[]
    createdAt DateTime  @default(now())
    updatedAt DateTime  @updatedAt

    @@unique([userId, name])
    @@index([userId, name])
  }
  ```
- Add relation on `User`:
  ```prisma
  collections Collection[]
  ```
- Add nullable FK and composite index on `Snippet`:
  ```prisma
  collectionId String?
  collection   Collection? @relation(fields: [collectionId], references: [id], onDelete: SetNull)

  @@index([userId, isPinned, updatedAt])
  @@index([userId, collectionId, isPinned, updatedAt])
  ```

- **Migration / Rollback Impact:** Strictly **additive** SQL (`CREATE TABLE "Collection"`, nullable `collectionId` column on `"Snippet"`, foreign key with `ON DELETE SET NULL`, unique & composite indexes). Zero data loss for existing snippets (existing rows default to `collectionId = NULL`). Rollback drops the foreign key, index, nullable column, and `"Collection"` table.

## 4. API Contract, UI Architecture & `README.md` Refresh Scope

### API Contract (`apps/api`)
All `/api/collections` routes require authentication (`requireAuth` with `req.user!.userId`). Errors use `AppError` (`{ "error": { "code": "...", "message": "..." } }`).

| Method | Path | Auth | Request | Response |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/collections` | Yes | — | `200 { items: Array<{ id, name, snippetCount, createdAt, updatedAt }> }` (sorted `name ASC`, counts computed via Prisma `_count: { select: { snippets: true } }`, no N+1) |
| `POST` | `/api/collections` | Yes | `{ name: string }` (trimmed `1..60` chars) | `201 { collection }` or `409 CONFLICT` on duplicate name for same user |
| `PATCH` | `/api/collections/:id` | Yes | `{ name: string }` (trimmed `1..60` chars) | `200 { collection }`, `404 NOT_FOUND`, `403 FORBIDDEN`, or `409 CONFLICT` |
| `DELETE` | `/api/collections/:id` | Yes | — | `204` (`onDelete: SetNull` keeps all snippets intact with `collectionId: null`), `404 NOT_FOUND`, or `403 FORBIDDEN` |
| `GET` | `/api/snippets` | Yes | Adds optional query `collectionId` (`<id>` or `"uncategorized"`) | `200 { items, total, page, limit, nextCursor, hasMore }` (each serialized snippet adds `collectionId: string \| null`) |
| `POST` | `/api/snippets` | Yes | Adds optional `collectionId?: string \| null` | `201 { snippet }` (verifies `collectionId` exists and belongs to `req.user!.userId`, else `404`/`403`) |
| `PATCH` | `/api/snippets/:id` | Yes | Adds optional `collectionId?: string \| null` | `200 { snippet }` (verifies ownership of both snippet and target `collectionId`, else `404`/`403`) |

> **Note:** `GET /api/public/:shareId` continues omitting `collectionId` and `userId` so private folder names are never leaked publicly.

### UI Architecture (`apps/web`, PR 2)
- Extend `apps/web/src/lib/api.ts` with typed `Collection` interface and `listCollections`, `createCollection`, `updateCollection`, `deleteCollection` helpers (using `encodeURIComponent` and `AbortSignal` on `GET`).
- Add `collectionKeys` in `apps/web/src/lib/queryKeys.ts` and extend `SnippetListFilters` with `collectionId?: string`.
- Create `apps/web/src/hooks/useCollections.ts` for TanStack React Query `useQuery` + `useMutation` (Create, Rename, Delete) with cache invalidation for `collectionKeys.lists()`, `snippetKeys.lists()`, and `snippetKeys.palettes()`.
- Update `SnippetSidebar.tsx`: add Collections section (All, Uncategorized, user collections with `snippetCount`), inline Create form, inline Rename control, and Delete button with pending/disabled guards and Loading / Empty / Error (+ Retry) states.
- Update `CreateSnippetModal.tsx` and `SnippetPreview.tsx`: add a collection `<select>` (Uncategorized + user collections) to assign or move snippets; sync Sidebar counts automatically via React Query.

### `README.md` Refresh Specification (PR 2)
Rewrite root [README.md](file:///Users/KhoiVuong/Projects/DevStash/README.md) with a clean, portfolio-grade structure across **6 sections**:
1. **Hero Header & Badges:** Project name, concise 1-line value proposition, Live Demo link, and badges matching actual repo versions (GitHub Actions CI, Next.js 16, Express 5, Prisma 7, PostgreSQL 16, TypeScript 7).
2. **Key Features (Grouped):**
   - *Organization:* Collections / Folders (`onDelete: SetNull`), Tags, Pinning.
   - *Developer UX:* Pure-JSX Syntax Highlighting (`prism-react-renderer`), `Cmd/Ctrl + K` Command Palette, Cursor Pagination + Infinite Scroll + Debounced Live Search, Dark Design System (`DESIGN.md`).
   - *Security & Sharing:* `HttpOnly` JWT Cookie Auth, Public Read-Only Share (`/s/[shareId]`), Ownership & Zod boundary validation.
3. **Screenshots:** Existing Dashboard and Auth previews presented cleanly.
4. **System Architecture & Tech Stack:** Mermaid data-flow diagram (`Next.js 16 App Router -> /api/* proxy -> Express 5 + Zod -> Prisma 7 -> PostgreSQL 16`) + Tech Stack table matching actual package versions (`Next.js 16.5`, `React 19`, `Express 5.3`, `Prisma 7.10`, `PostgreSQL 16`, `TypeScript 7.0`, `Vitest 5`, `TanStack React Query 5`).
5. **API Reference Summary & Spec-Driven 3-Agent SDLC Workflow:** Concise table of endpoint groups (`/api/health`, `/api/auth/*`, `/api/snippets/*`, `/api/collections/*`, `/api/public/:shareId`) and summary of `BA -> Build -> Test` pipeline, lifecycle hooks, and modular skills.
6. **Quick Start & Verification:** Clean local setup steps, key environment variables summary, and verification commands (`pnpm lint && pnpm typecheck && pnpm test && pnpm build`).

## 5. Acceptance Criteria

- **AC-1 (CRUD Collections & N+1-free counts):**
  - **Given** an authenticated user
  - **When** the user calls `POST`, `GET`, `PATCH`, and `DELETE` on `/api/collections`
  - **Then** collections are created (`201`), renamed (`200`), deleted (`204`), and listed sorted A–Z with accurate `snippetCount` computed via Prisma `_count` (no N+1 queries)
  - **And** creating or renaming a collection to a name that already exists for the same user returns `409 CONFLICT` (while two different users may share the same collection name).

- **AC-2 (Ownership enforcement & `onDelete: SetNull`):**
  - **Given** User A owns a collection containing one or more snippets and User B is a different authenticated user
  - **When** User B attempts to rename or delete User A's collection, or assigns User B's snippet to User A's `collectionId`
  - **Then** the API returns `403 FORBIDDEN` (and `404 NOT_FOUND` for non-existent IDs)
  - **And** when User A deletes their own collection, the API returns `204` and all previously contained snippets remain intact with `collectionId: null`.

- **AC-3 (Filtering & assignment on `/api/snippets`):**
  - **Given** snippets distributed across multiple collections plus uncategorized snippets (`collectionId: null`)
  - **When** calling `GET /api/snippets?collectionId=<id>` (or `collectionId=uncategorized`) combined with `q`, `lang`, `tag`, and `cursor`
  - **Then** PostgreSQL filters accurately by `collectionId` while preserving pinned-first ordering and deterministic cursor pagination
  - **And** `POST /api/snippets` and `PATCH /api/snippets/:id` accept explicit `collectionId: string | null` and reject unauthorized foreign IDs.

- **AC-4 (Dashboard Sidebar Collections UI):**
  - **Given** an authenticated user is on Dashboard (`/`)
  - **When** the user creates, renames, deletes, or selects a collection in `SnippetSidebar`
  - **Then** the snippet list filters by the selected collection (or Uncategorized / All) and displays accurate `snippetCount` badges
  - **And** Loading, Empty, and Error (+ Retry) states are handled explicitly, and mutation buttons are disabled while pending to prevent double-submits.

- **AC-5 (Assign / Move Collection in Modal & Preview):**
  - **Given** the user opens `CreateSnippetModal` or views a snippet in `SnippetPreview`
  - **When** the user selects a collection (or Uncategorized)
  - **Then** the snippet is created or updated with that `collectionId`
  - **And** Sidebar collection counts and active filtered views synchronize automatically via React Query cache invalidation.

- **AC-6 (Professional `README.md` Refresh):**
  - **Given** DevStash includes Collections, Design System, Syntax Highlighting, `Cmd+K` Command Palette, and Cursor Pagination
  - **When** a developer opens the root `README.md`
  - **Then** it accurately reflects the current package versions (`Next.js 16.5`, `Express 5.3`, `Prisma 7.10`, `TypeScript 7.0`, `Vitest 5`) and includes all 6 planned sections (Hero & Badges, Key Features, Screenshots, Mermaid Architecture + Tech Stack table, API Reference summary + 3-Agent SDLC workflow, and Quick Start & Verification commands).

- **AC-7 (Quality Gate across both PRs):**
  - **Given** either PR 1 (Backend) or PR 2 (UI + Docs) is complete
  - **When** running `pnpm lint && pnpm typecheck && pnpm test && pnpm build`
  - **Then** all checks pass without errors, with Vitest + Supertest integration tests in `apps/api/tests/` (PR 1) and Vitest + RTL tests in `apps/web/tests/` (PR 2).

## 6. Edge Cases & Security
- **Ownership & IDOR:** Every `/api/collections/:id` mutation and every `collectionId` supplied to `POST`/`PATCH /api/snippets` verifies existence (`404 NOT_FOUND`) and `collection.userId === req.user!.userId` (`403 FORBIDDEN`).
- **Unique constraint races:** Map Prisma `P2002` unique violation on `(userId, name)` cleanly to `AppError(409, "CONFLICT", "Collection name already exists")` so concurrent requests cannot return raw `500` errors.
- **Public share privacy:** `serializePublicSnippet` / `GET /api/public/:shareId` must not leak `collectionId` or collection name.
- **Input validation (Zod):** Trim `name`, enforce `1..60` chars; validate `:id` and `collectionId` params with `/^[a-zA-Z0-9_-]+$/` (allowing literal `"uncategorized"` on `GET /api/snippets`). Use explicit field allowlists on all Prisma writes.
- **No N+1 queries:** Fetch `snippetCount` in a single query via Prisma `_count: { select: { snippets: true } }`.
- **Safe deletion UX:** Deleting the currently selected collection resets `collectionFilter` to `""` (All) so the user is never stranded on a deleted filter view.
- **Frontend invariants:** No `any`, no direct `fetch`/`axios` outside `api.ts`, `encodeURIComponent` on dynamic path params, stable `collection.id` keys, disabled buttons while mutations are pending, and clear `role="alert"` error messaging.

## 7. Test Plan
- [ ] **PR 1 (`apps/api/tests/`):**
  - Zod schema unit tests for `collections` (`name` bounds, empty/whitespace rejection, valid/invalid IDs).
  - Supertest + PostgreSQL integration tests: CRUD happy paths, A–Z ordering + `_count` accuracy, `409 CONFLICT` on duplicate name per user (same name allowed across two users), `401` unauthenticated, `403` cross-user update/delete/assign, `404` missing ID, `204` delete preserves snippets with `collectionId: null`, `GET /api/snippets?collectionId=<id|uncategorized>` combined with `q`/`lang`/`tag`/`cursor`, and `GET /api/public/:shareId` omits `collectionId`.
- [ ] **PR 2 (`apps/web/tests/`):**
  - Vitest + RTL tests covering `SnippetSidebar` Collections (Loading, Empty, Error + Retry, Create, Rename, Delete resetting active filter, pending double-submit disabled), `CreateSnippetModal` collection selection, and `SnippetPreview` moving a snippet between collections with count sync.
  - Verify `README.md` Mermaid syntax, links, and exact version numbers against `apps/api/package.json` and `apps/web/package.json`.
- [ ] Run `pnpm lint && pnpm typecheck && pnpm test && pnpm build` on both PRs.
