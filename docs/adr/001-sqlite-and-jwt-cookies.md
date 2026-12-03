# ADR-001: SQLite with Prisma and Persistent HttpOnly JWT Cookies

- **Status:** Accepted
- **Date:** 2026-12-01

## Context
DevStash needs zero-friction local setup and fast GitHub Actions CI without external DB dependencies, plus persistent login sessions across browser restarts.

## Decision
1. Use **SQLite + Prisma** for the database layer.
2. Store **JWT** in an `HttpOnly`, `SameSite=Lax` cookie (`devstash_token`) with a 7-day `Max-Age` rather than `localStorage`.

## Alternatives Considered
- PostgreSQL + Docker Compose for local/CI (heavier setup for MVP).
- Storing JWT in `localStorage` (vulnerable to XSS).

## Consequences
- Local dev and CI tests run with zero external database containers.
- Migrating to PostgreSQL later requires only changing Prisma's `provider` and `DATABASE_URL`.
