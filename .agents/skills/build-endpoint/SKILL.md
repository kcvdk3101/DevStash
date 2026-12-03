---
name: build-endpoint
description: >-
  Use this skill when adding or modifying an Express API endpoint in apps/api,
  ensuring Zod validation, consistent error responses, auth guards, and Vitest integration tests.
---

# Build Express Endpoint

Follow this procedure whenever implementing an API route in `apps/api`.

## Steps
1. Check the corresponding spec in `docs/specs/` if one exists.
2. Define or update the Zod validation schema (`apps/api/src/schemas/`).
3. Implement the route handler in `apps/api/src/routes/`:
   - Apply `requireAuth` middleware for protected routes.
   - Validate `req.body` / `req.query` / `req.params` with Zod.
   - Return consistent error JSON: `{ error: { code, message } }`.
4. Add or update integration tests in `apps/api/tests/` using `vitest` and `supertest`:
   - Happy path
   - Validation failure (`400`)
   - Unauthorized (`401`) / Forbidden (`403`) where applicable
5. Verify with:
   - `pnpm --filter @devstash/api typecheck`
   - `pnpm --filter @devstash/api test`
