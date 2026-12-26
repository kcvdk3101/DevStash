# DevStash Backend Rules (`apps/api`)

Stack: Express 4 + TypeScript (`"type": "module"`, ESM `.js` relative imports) + Prisma (`PostgreSQL 16`) + Zod.

## Security & Auth Invariants
- **Auth identity:** Protect private routes under `/api/*` with `requireAuth`; the user id is **`req.user!.userId`** (never `req.user.id`).
- **Ownership check before mutation:** Verify resource exists (`404 NOT_FOUND`) and `resource.userId === req.user!.userId` (`403 FORBIDDEN`) before updating or deleting.
- **Session cookie & secrets:** Hash passwords with `bcryptjs`; store JWT in `HttpOnly`, `SameSite=Lax`, `secure` (in prod) cookie `devstash_token`. Never expose `passwordHash` or raw Prisma rows.
- **Allowlist on DB writes (anti-mass-assignment):** Never pass raw `req.body` into `prisma.*.create` or `update`; always parse with Zod and map allowed fields explicitly. Never read `userId` from `req.body` (use `req.user!.userId`).
- **Fail-fast in production:** Never fall back to weak defaults for sensitive env vars (`JWT_SECRET`, `DATABASE_URL`, `CORS_ORIGIN`) when `NODE_ENV=production` — throw at startup if missing or invalid.
- **No sensitive logs:** Never log `password`, `passwordHash`, `req.cookies`, JWT tokens, or `DATABASE_URL` strings containing credentials.

## Error Contract & Layering
- **Errors:** Always `throw new AppError(statusCode, code, message)` and forward via `next(err)` so `errorHandler` emits `{ "error": { "code": "STRING_CODE", "message": "..." } }`. Never hand-write `res.status(4xx).json(...)`.
- **Thin routes:** Route handlers only parse input with Zod -> call service/helper -> respond. Extract business rules, ownership checks, and serializers into `src/services/` or `src/lib/` once a route exceeds simple CRUD (~150 lines).

## Database & Query Performance
- Push filtering, sorting, and pagination into PostgreSQL (`where`, `orderBy`, `skip`, `take`); never fetch unbounded `findMany()` rows and filter in JS.
- Avoid N+1 queries (use `include`/`select` on relations instead of querying in loops) and add `@@index` for frequent `where` + `orderBy` columns.
- **Seed & batch idempotency across global `@unique` columns:** Never deduplicate seed/batch rows solely by user-scoped keys (e.g. `title` per `userId`) when inserting table-wide `@unique` columns (e.g. `Snippet.shareId`); check global uniqueness or generate collision-safe values before `createMany`/`upsert`.

## Verification & Skills
- Every new/modified endpoint requires Vitest + Supertest integration tests (`apps/api/tests/`, PostgreSQL `devstash_test` on `localhost:5432`) covering happy path, `400`, `401`, and `403`/`404`. Because `tests/api.test.ts` runs `prisma db push --force-reset` on `devstash_test` (triggering Prisma 7's AI safety guard), always ask explicit user consent before passing `PRISMA_USER_CONSENT_FOR_DANGEROUS_AI_ACTION`.
- Load the **`build-endpoint`** skill for routes/schemas and **`prisma-migration`** skill before editing `prisma/schema.prisma`.
