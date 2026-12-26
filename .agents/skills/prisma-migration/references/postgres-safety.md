# PostgreSQL Migration Safety

## Additive first (expand and contract)
- **Add column**: nullable, or `NOT NULL` with `@default(...)`. A `NOT NULL` column without a default
  fails on tables that already have rows.
- **Rename / drop**: do it in steps. Expand (add new), backfill and switch code, then contract (drop old)
  in a later migration once nothing reads it. Prisma renames appear as drop + add: edit the generated SQL
  to `ALTER TABLE ... RENAME COLUMN` when preserving data.
- **Change type**: `ALTER COLUMN ... TYPE` can rewrite the table or fail; use a new column + backfill.

## Indexes
- Add `@@index` for columns used together in frequent `where` + `orderBy`
  (example: `@@index([userId, isPinned, updatedAt])` on `Snippet`).
- On large tables prefer `CREATE INDEX CONCURRENTLY` (edit SQL by hand; cannot run inside a transaction).
- Unique constraints on existing data can fail: check for duplicates first.

## Destructive operations
- `DROP TABLE`, `DROP COLUMN`, `TRUNCATE` need explicit user approval and a backup/rollback plan.
- Never run `prisma migrate reset --force` or `db push --force-reset` outside the test database.
- Never run `migrate dev` against production; production uses `db:migrate:deploy`.

## Workflow hygiene
- One concern per migration with a descriptive `--name`.
- Never edit a migration that has been applied or merged; add a new one.
- Commit `schema.prisma` and `migrations/` together; regenerate the client after changes.
- Keep `prisma/seed.ts` idempotent (use `upsert`), and when seeding tables with global `@unique` columns (e.g., `Snippet.shareId`), check global uniqueness or generate collision-safe values rather than deduplicating only per `userId` (prevents `P2002` when seeding another user or after title renames).
- Leftover SQLite `.db` files under `apps/api/prisma/` are obsolete (project is PostgreSQL).

## Test database
API tests use PostgreSQL `devstash_test` at `localhost:5432` (`TEST_DATABASE_URL` overrides). CI uses a
`postgres:16-alpine` service container.
