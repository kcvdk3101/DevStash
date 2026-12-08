---
name: prisma-migration
description: >-
  Safely changes the Prisma schema and creates PostgreSQL migrations in apps/api, including a static
  risk scan of schema and migration SQL, validation, client generation, and test verification.
  Use when editing apps/api/prisma/schema.prisma, adding models, columns, or indexes, or creating migrations.
---

# Prisma Migration (PostgreSQL)

Safety rules are in [postgres-safety.md](./references/postgres-safety.md). The risk scanner is
[check-prisma.mjs](./scripts/check-prisma.mjs).

## Steps
1. Read `apps/api/prisma/schema.prisma` and existing `apps/api/prisma/migrations/`; confirm the change
   is covered by an approved spec.
2. Edit the schema using safe patterns (new `NOT NULL` columns need a `@default` or must start nullable).
3. Scan current state: `node .agents/skills/prisma-migration/scripts/check-prisma.mjs`
4. Validate: `pnpm --filter @devstash/api exec prisma validate`
5. Create the migration with a descriptive name:
   `pnpm --filter @devstash/api db:migrate -- --name <slug>`
   (never `prisma migrate reset --force`; the safety hook denies it).
6. Re-scan with strict mode and review the generated SQL:
   `node .agents/skills/prisma-migration/scripts/check-prisma.mjs --strict`
7. Regenerate the client: `pnpm --filter @devstash/api db:generate`
8. Verify and report exact output:
   - `pnpm --filter @devstash/api typecheck`
   - `pnpm --filter @devstash/api test` (PostgreSQL `devstash_test` on `localhost:5432`)

## Guardrails
- Commit schema and migration folder together; never edit an applied migration.
- Keep `prisma/seed.ts` idempotent and compatible with the new schema.
