---
name: build-endpoint
description: >-
  Guides adding or modifying an Express API endpoint in apps/api, covering Zod validation,
  thin route handlers, auth and ownership checks, AppError responses, query performance, and
  Vitest + Supertest tests. Use when creating or changing a route, schema, or service under apps/api.
---

# Build Express Endpoint

Follow this procedure for any route change in `apps/api`. Conventions and the error-code catalog live in
[api-conventions.md](./references/api-conventions.md); a full working sample is in
[route-and-test.md](./examples/route-and-test.md).

## Steps
1. Read the matching spec in `docs/specs/` (if any) and map each `AC-*` to a test.
2. Define or update the Zod schema in `apps/api/src/schemas/`.
3. Implement the handler in `apps/api/src/routes/`, keeping it **thin**:
   parse input with Zod -> call a helper/service -> serialize -> respond.
   Move business rules, ownership helpers, and serializers to `apps/api/src/services/` or `src/lib/`
   once a route file grows past simple CRUD (~150 lines).
4. Protect private routes with `requireAuth`; check ownership with `req.user!.userId`
   (return `404` if missing, `403` if owned by someone else).
5. Report failures only via `throw new AppError(status, CODE, message)` + `next(err)`.
   Never hand-write `res.status(4xx).json(...)`.
6. Push filter / sort / pagination into Prisma (`where`, `orderBy`, `skip`, `take`).
   Never `findMany()` unbounded and filter in JS memory.
7. Add Vitest + Supertest tests in `apps/api/tests/`: happy path, `400`, `401`, `403`/`404`.
8. Verify and report exact output:
   - `pnpm --filter @devstash/api typecheck`
   - `pnpm --filter @devstash/api test` (needs PostgreSQL `devstash_test` on `localhost:5432`)

## Guardrails
- Relative imports use the `.js` extension (ESM).
- Never return `passwordHash` or raw Prisma rows; use a serializer.
- For schema changes use the `prisma-migration` skill.
