# Feature Spec: Backend API Refactor (Services, Schemas & PostgreSQL Tags Array)

- **Status:** Implemented
- **Author:** Khoi Vuong
- **Date:** 2026-12-09
- **GitHub Issue:** #24 (DevStash Project #8)

## 1. Problem & Goal
- `apps/api/src/routes/snippets.ts` (209 lines) mixes HTTP routing, serialization (`parseTags`, `serializeSnippet`), `shareId` generation, ownership checks (`findOwnedSnippetOrThrow`), and Prisma queries. Furthermore, `GET /api/snippets` performs an unbounded `prisma.snippet.findMany()` followed by in-memory JS `.filter()` and `.slice()`.
- `apps/api/src/routes/auth.ts` (100 lines) inlines Zod schemas (`registerSchema`, `loginSchema`), `serializeUser`, password hashing, and credential verification directly in the route file, and `GET /api/public/:shareId` lacks boundary Zod validation on `req.params.shareId`.
- `Snippet.tags` in `apps/api/prisma/schema.prisma` is stored as a JSON-serialized `String` (`@default("[]")`), preventing native PostgreSQL array filtering.

**Goal:** Align `apps/api` with `apps/api/AGENTS.md` by introducing clean `src/schemas/` and `src/services/` layers for both `snippets` and `auth`, keeping route handlers thin, migrating `Snippet.tags` to native PostgreSQL `String[]` with a data-preserving migration, adding boundary Zod validation on `GET /api/public/:shareId`, and pushing all filtering, sorting, pagination, and total counting into PostgreSQL.

## 2. Non-Goals (Out of Scope)
- Any changes to `apps/web` (all API JSON response shapes remain 100% backward-compatible).
- PostgreSQL full-text search (`tsvector`) or trigram (`pg_trgm`) indexes.
- New authentication capabilities (refresh tokens, password reset, email verification, RBAC).

## 3. Data Model Changes
In `apps/api/prisma/schema.prisma` (`Snippet` model):
- Change `tags String @default("[]")` to `tags String[] @default([])`.
- Retain `@@index([userId, isPinned, updatedAt])`.
- **Migration / Rollback Impact:**
  - Generate a customizable migration (`prisma migrate dev --create-only`) and author data-preserving SQL — **never** drop and recreate the `tags` column.
  - Forward SQL:
    1. `ALTER TABLE "Snippet" ALTER COLUMN "tags" DROP DEFAULT;`
    2. `ALTER TABLE "Snippet" ALTER COLUMN "tags" TYPE TEXT[] USING (...)` converting existing JSON array strings (e.g. `'["postgres","db"]'`) to `TEXT[]`, falling back to `ARRAY[]::TEXT[]` for empty, non-array, or invalid values.
    3. `ALTER TABLE "Snippet" ALTER COLUMN "tags" SET DEFAULT ARRAY[]::TEXT[];`
  - Rollback SQL:
    1. `ALTER TABLE "Snippet" ALTER COLUMN "tags" DROP DEFAULT;`
    2. `ALTER TABLE "Snippet" ALTER COLUMN "tags" TYPE TEXT USING to_json("tags")::text;`
    3. `ALTER TABLE "Snippet" ALTER COLUMN "tags" SET DEFAULT '[]';`
  - **Lock / Static Scan Note:** `ALTER COLUMN "tags" TYPE TEXT[]` acquires an `ACCESS EXCLUSIVE` lock during table rewrite (reviewed and acceptable for DevStash's table size) and accounts for the 1 expected `check-prisma.mjs --strict` warning (`contains ALTER COLUMN ... TYPE`).

## 4. API Contract
All existing response payloads remain backward-compatible with `apps/web/src/lib/api.ts`:

| Method | Path | Auth | Request | Response |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | No | `{ email, name, password }` | `201 { user }` + `HttpOnly` `devstash_token` cookie; `400 VALIDATION_ERROR`, `409 EMAIL_EXISTS` |
| `POST` | `/api/auth/login` | No | `{ email, password }` | `200 { user }` + `HttpOnly` `devstash_token` cookie; `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS` |
| `POST` | `/api/auth/logout` | No | — | `200 { ok: true }` (clears `devstash_token` cookie) |
| `GET` | `/api/auth/me` | Yes | Cookie or Bearer JWT | `200 { user }`; `401 UNAUTHORIZED` / `INVALID_TOKEN` |
| `GET` | `/api/snippets` | Yes | Query: `q?`, `lang?`, `tag?`, `page?` (`1`), `limit?` (`20`, max `50`) | `200 { items, total, page, limit }` ordered by `isPinned DESC, updatedAt DESC` |
| `GET` | `/api/snippets/:id` | Yes | Path param: `id` | `200 { snippet }`; `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND` |
| `POST` | `/api/snippets` | Yes | `{ title, language, content, notes?, tags?, isPublic?, isPinned? }` | `201 { snippet }`; `400 VALIDATION_ERROR`, `401 UNAUTHORIZED` |
| `PATCH` | `/api/snippets/:id` | Yes | Path param: `id`; partial update body | `200 { snippet }`; `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND` |
| `DELETE` | `/api/snippets/:id` | Yes | Path param: `id` | `204` (empty body); `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND` |
| `GET` | `/api/public/:shareId` | No | Path param: `shareId` (Zod `shareIdParamsSchema`) | `200 { snippet }` (includes `authorName`, excludes `userId`); `400 VALIDATION_ERROR`, `404 NOT_FOUND` |

## 5. Acceptance Criteria
- **AC-1 (PostgreSQL `tags` Migration):** `Snippet.tags` uses native `String[] @default([])` in Prisma and PostgreSQL; the migration preserves existing JSON-string tag data as `TEXT[]`; API responses continue returning normalized trimmed lowercase `tags: string[]`.
- **AC-2 (PostgreSQL Query Pushdown):** `GET /api/snippets` executes filtering (`lang`, `tag`, `q`), ordering (`isPinned DESC, updatedAt DESC`), pagination (`skip`, `take`), and `total` count in PostgreSQL via `prisma.$transaction([findMany, count])` — with zero unbounded `findMany()` calls and zero JS `.filter()`/`.slice()`. Specifically:
  - `lang` filters normalized trimmed lowercase `language` (when non-empty after trim).
  - `tag` matches exact normalized lowercase tag element (`tags: { has: tagFilter }`) when non-empty after trim.
  - `q` matches case-insensitively across `title`, `content`, `notes` (`contains`, `mode: "insensitive"`) or exact normalized lowercase tag element (`tags: { has: keyword }`).
- **AC-3 (Thin Snippets Route & Service Layer):** Serialization (`serializeSnippet`), `generateShareId`, `findOwnedSnippetOrThrow`, and Prisma queries are extracted into `apps/api/src/services/snippets.ts`; `apps/api/src/routes/snippets.ts` only parses Zod inputs, delegates to the service, and sends HTTP responses.
- **AC-4 (Thin Auth Route, Schema & Service Layer):** `registerSchema` and `loginSchema` are extracted into `apps/api/src/schemas/auth.ts`, and auth logic (`registerUser`, `loginUser`, `getCurrentUser`, `serializeUser`) is extracted into `apps/api/src/services/auth.ts`; `apps/api/src/routes/auth.ts` only parses Zod inputs, sets/clears the auth cookie, delegates to the service, and sends HTTP responses.
- **AC-5 (Public ShareId Boundary Validation):** `GET /api/public/:shareId` validates `req.params` using `shareIdParamsSchema` in `apps/api/src/schemas/snippets.ts`; malformed `shareId` values return `400 VALIDATION_ERROR`, while validly formatted non-existent or private `shareId` values return `404 NOT_FOUND`.
- **AC-6 (Auth, Ownership & Security Invariants):** Preserve `401 UNAUTHORIZED` / `INVALID_TOKEN`, `403 FORBIDDEN` (`req.user!.userId`), `404 NOT_FOUND`, `409 EMAIL_EXISTS`, and `401 INVALID_CREDENTIALS`; keep explicit DB write allowlists; never leak `passwordHash`, `userId`, or token data in API responses or logs.
- **AC-7 (Test Coverage):** Vitest + Supertest tests cover `auth` schemas and endpoints, `snippets` PostgreSQL filtering/pagination/ordering (including exact `tag` match vs partial non-match, `q`, `lang`, and `page`/`limit`), and `GET /api/public/:shareId` (`200`, `400`, `404`).
- **AC-8 (Quality Gates):** `pnpm lint`, `pnpm typecheck`, and `pnpm test` pass with zero errors and no `any`.

## 6. Edge Cases & Security
- **Auth & Ownership:** Private routes under `/api/snippets` remain protected by `requireAuth` and verify `existing.userId === req.user!.userId` before read/update/delete (`403 FORBIDDEN`). `getCurrentUser` throws `401 UNAUTHORIZED` if the authenticated user record no longer exists.
- **Input Validation & Normalization:**
  - All request bodies, query params, and route params (`:id`, `:shareId`) are parsed with Zod at the boundary (`400 VALIDATION_ERROR`).
  - `q`, `lang`, and `tag` query params are trimmed; whitespace-only values are treated as unset (`undefined`) rather than empty-string filters.
  - `tags` passed to `POST`/`PATCH` are trimmed and lowercased consistently on write so `tags: { has: ... }` matching is deterministic.
  - DB writes use explicit field allowlists (`req.user!.userId` for ownership, never `req.body.userId`).
- **Error Contract:** All expected errors throw `AppError` and flow through `errorHandler` returning `{ error: { code, message } }` (`VALIDATION_ERROR`, `UNAUTHORIZED`, `INVALID_TOKEN`, `INVALID_CREDENTIALS`, `EMAIL_EXISTS`, `FORBIDDEN`, `NOT_FOUND`, `INTERNAL_ERROR`).

## 7. Test Plan
- [x] Schema unit tests in `apps/api/tests/snippets-schema.test.ts` (11 tests, including `shareIdParamsSchema` and whitespace trimming) and `apps/api/tests/auth-schema.test.ts` (4 tests: `registerSchema`, `loginSchema`).
- [x] Integration tests in `apps/api/tests/api.test.ts` (8 tests) against PostgreSQL `devstash_test`:
  - Auth lifecycle (`register` 201/400/409, `login` 200/400/401, `logout`, `me` 200/401 `UNAUTHORIZED` / `INVALID_TOKEN`) without leaking `passwordHash`.
  - Snippets CRUD, ownership (`401`/`403`/`404` across `GET`/`PATCH`/`DELETE`), cross-user list isolation, tag deduplication, and PostgreSQL pushdown (`q` across `title`/`content`/`notes`/`tags`, `lang`, exact `tag` match vs substring non-match, `isPinned DESC, updatedAt DESC`, `page`/`limit`/`total` + invalid bounds `400`).
  - Public share endpoint `GET /api/public/:shareId` (`200`, `400 VALIDATION_ERROR`, `404 NOT_FOUND` for missing or non-public).
- [x] Runtime legacy migration SQL verification against `devstash_test` (`20261206032529_init_postgres` seeded with legacy JSON array, empty array, empty string, and malformed JSON -> `20261209075500_tags_string_array` converted all rows cleanly to `text[]`).
- [x] Verification commands: `pnpm lint`, `pnpm typecheck`, `pnpm build`, and `pnpm test` (`apps/api`: 4/4 files, 28/28 tests; `apps/web`: 4/4 files, 16/16 tests — 44/44 total).
