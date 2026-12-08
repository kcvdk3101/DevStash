# DevStash API Conventions

## Error contract
Every error response has this shape, produced by `errorHandler` in `apps/api/src/lib/errors.ts`:

```json
{ "error": { "code": "STRING_CODE", "message": "Human readable message" } }
```

- Throw `new AppError(statusCode, code, message)` and forward with `next(err)`.
- `ZodError` is converted automatically to `400 VALIDATION_ERROR`; just call `schema.parse(...)`.
- Anything else becomes `500 INTERNAL_ERROR`.

## Error code catalog (currently in use)
| Status | Code | When |
| :--- | :--- | :--- |
| 400 | `VALIDATION_ERROR` | Zod parse failure (body, query, params) |
| 401 | `UNAUTHORIZED` | No token / user no longer exists |
| 401 | `INVALID_TOKEN` | JWT invalid or expired |
| 401 | `INVALID_CREDENTIALS` | Wrong email or password |
| 403 | `FORBIDDEN` | Resource owned by another user |
| 404 | `NOT_FOUND` | Resource missing |
| 409 | `EMAIL_EXISTS` | Duplicate registration |
| 500 | `INTERNAL_ERROR` | Unhandled error |

Reuse an existing code before inventing a new one; add new codes to this table.

## Auth
- `requireAuth` (`apps/api/src/middleware/auth.ts`) reads cookie `devstash_token` (or `Bearer` header)
  and sets `req.user = { userId, email }`. The id field is **`userId`**, not `id`.
- Cookie is `HttpOnly`, `SameSite=Lax`, `secure` in production.

## ESM
`apps/api/package.json` has `"type": "module"`: relative imports must end in `.js`
(`import { AppError } from "../lib/errors.js"`).

## Layering (avoid fat route files)
- Route: validate -> call -> serialize -> respond. No business rules inline.
- Service/helper: ownership lookup, share-id generation, tag normalization, query building.
- Serializer: the only place that shapes API output (strips `passwordHash`, ISO dates).
- Smell: a route file over ~150 lines, or a handler over ~30 lines, needs extraction.

## Query performance
- Filter, sort, and paginate in the database:
  `prisma.x.findMany({ where, orderBy, skip: (page - 1) * limit, take: limit })` plus
  `prisma.x.count({ where })` for `total`.
- Do not load all rows then `.filter()` / `.slice()` in JS (known weak spot: `GET /api/snippets`
  filters tags/keywords in memory; prefer `where` with `contains` / `mode: "insensitive"` or a
  proper tags relation).
- Use `select` (or a serializer) to return only needed columns; avoid N+1 by using `include`/`select`
  on relations instead of querying inside loops.
- Add `@@index` for columns used in frequent `where` + `orderBy` (see `Snippet` index in `schema.prisma`).

## Tests
- Integration tests live in `apps/api/tests/` using Vitest + Supertest with `createApp()`.
- They reset PostgreSQL `devstash_test` (`localhost:5432`) via `prisma db push --force-reset`.
- Use `request.agent(app)` to keep the auth cookie across calls.
