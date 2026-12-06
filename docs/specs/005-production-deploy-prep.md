# Feature Spec: Production Deployment Prep (Vercel + Render + Neon PostgreSQL)

- **Status:** Implemented
- **Author:** BA Agent (approved by KhoiVuong)
- **Date:** 2026-12-06
- **GitHub Issues:** [#7](https://github.com/kcvdk3101/DevStash/issues/7) (Slice 1: Backend + CI), [#8](https://github.com/kcvdk3101/DevStash/issues/8) (Slice 2: Frontend), [#9](https://github.com/kcvdk3101/DevStash/issues/9) (Slice 3: QA)

## 1. Problem & Goal
DevStash currently runs against a local SQLite database (`file:./dev.db`) and relies on cross-origin browser fetches from `apps/web` (`http://localhost:3000`) to `apps/api` (`http://localhost:4000`) with `SameSite=Lax` cookies.

When deploying for `$0` on **Vercel (Web) + Render Free (API) + Neon Free (PostgreSQL)**:
1. Render Free uses an ephemeral filesystem that wipes `dev.db` on sleep/redeploy, so SQLite cannot persist production data.
2. Calling `*.onrender.com` directly from `*.vercel.app` is cross-site, so browsers block `SameSite=Lax` auth cookies (`devstash_token`).

**Goal:** Prepare the DevStash codebase so `apps/api` runs cleanly on PostgreSQL (local + GitHub Actions CI + Neon) with production-hardened Express/JWT cookie handling, and `apps/web` proxies `/api/*` through Next.js `rewrites` to remain same-origin—while preserving smooth local development and passing all lint, typecheck, test, and build checks.

## 2. Non-Goals (Out of Scope)
- Creating cloud accounts, databases, or deployment services on Neon, Render, or Vercel (handled in Phase 2 / Cloud Setup after this spec is implemented).
- Adding new user-facing UI features or changing API response shapes.
- Modifying `apps/api/Dockerfile` or `apps/web/Dockerfile`.

## 3. Data Model & Infrastructure Changes
1. **Prisma Datasource & Migrations (`apps/api/prisma/`):**
   - Update `apps/api/prisma/schema.prisma` `datasource db` `provider` from `"sqlite"` to `"postgresql"` (keeping existing `User` and `Snippet` models and `@@index([userId, isPinned, updatedAt])` unchanged).
   - Replace SQLite-specific files in `apps/api/prisma/migrations/` with a fresh PostgreSQL baseline migration (`init_postgres`) and `migration_lock.toml` targeting `postgresql`.
   - Add `"db:migrate:deploy": "prisma migrate deploy"` script to `apps/api/package.json`.
2. **PostgreSQL Integration Tests (`apps/api/tests/api.test.ts`):**
   - Replace hardcoded `file:./test.db` with `process.env.TEST_DATABASE_URL || process.env.DATABASE_URL` (defaulting to local PostgreSQL `postgresql://localhost:5432/devstash_test`).
3. **GitHub Actions CI (`.github/workflows/ci.yml`):**
   - Add a `postgres` service (`postgres:16-alpine`) on port `5432` with healthcheck, and pass `DATABASE_URL` / `TEST_DATABASE_URL` environment variables so `pnpm test` runs against PostgreSQL on CI.
4. **Next.js API Proxy & Same-Origin Client (`apps/web/`):**
   - `apps/web/next.config.ts`: add `async rewrites()` proxying `/api/:path*` to `${process.env.API_INTERNAL_URL || "http://localhost:4000"}/api/:path*`.
   - `apps/web/src/lib/api.ts`: change `API_URL` default from `"http://localhost:4000"` to `""` (`process.env.NEXT_PUBLIC_API_URL ?? ""`) so browser requests use relative `/api/*` (same-origin).
5. **Environment Templates:**
   - Update `apps/api/.env.example` with PostgreSQL `DATABASE_URL` and `TEST_DATABASE_URL` examples.
   - Update `apps/web/.env.example` with `API_INTERNAL_URL` (and document optional `NEXT_PUBLIC_API_URL` override if ever needed).

## 4. API Contract & Runtime Hardening
Existing `/api/*` routes, payloads, and error response shapes remain unchanged.

| Component | Change | Reason |
| :--- | :--- | :--- |
| `apps/api/src/app.ts` | Add `app.set("trust proxy", 1)` | Trust Render reverse proxy `X-Forwarded-Proto` so Express accurately detects HTTPS requests. |
| `apps/api/src/middleware/auth.ts` (`clearAuthCookie`) | Pass `{ httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" }` | Match `setAuthCookie` attributes so browsers reliably clear `devstash_token` in production HTTPS. |
| `apps/api/src/middleware/auth.ts` (`getJwtSecret`) | When `NODE_ENV === "production"`, throw an error if `JWT_SECRET` is missing or `< 32` chars | Fail-fast at startup/signing instead of falling back to `"dev-secret-change-me"`. |

## 5. Acceptance Criteria
- **AC-1:** `apps/api/prisma/schema.prisma` uses `provider = "postgresql"`, `apps/api/prisma/migrations/` contains a clean PostgreSQL baseline migration (`init_postgres`) whose `prisma migrate deploy` succeeds on an empty PostgreSQL database, and `apps/api/package.json` includes `db:migrate:deploy`.
- **AC-2:** `apps/api` integration tests (`apps/api/tests/api.test.ts`) execute against PostgreSQL via `TEST_DATABASE_URL` / `DATABASE_URL` with no remaining `file:./test.db` dependency.
- **AC-3:** `.github/workflows/ci.yml` provisions `postgres:16-alpine` and configures `DATABASE_URL` / `TEST_DATABASE_URL` so `pnpm test` passes in CI.
- **AC-4:** `apps/api/src/app.ts` enables `app.set("trust proxy", 1)`, `clearAuthCookie` sets cookie attributes matching `setAuthCookie`, and `getJwtSecret()` fails fast in `NODE_ENV === "production"` when `JWT_SECRET` is missing or shorter than 32 characters.
- **AC-5:** `apps/web/next.config.ts` defines `rewrites()` mapping `/api/:path*` to `${process.env.API_INTERNAL_URL || "http://localhost:4000"}/api/:path*`, and `apps/web/src/lib/api.ts` uses `process.env.NEXT_PUBLIC_API_URL ?? ""` so browser calls target same-origin `/api/*` by default.
- **AC-6:** `apps/api/.env.example` and `apps/web/.env.example` accurately document `DATABASE_URL`, `TEST_DATABASE_URL`, and `API_INTERNAL_URL`.
- **AC-7:** `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, and a local end-to-end smoke test (register/login/logout/CRUD through Next.js `/api/*` proxy against local PostgreSQL) all pass.

## 6. Edge Cases & Security
- **Separate Dev & Test Databases:** Using `TEST_DATABASE_URL` in `api.test.ts` ensures `prisma db push --force-reset` in tests never wipes `devstash_dev`.
- **Empty `NEXT_PUBLIC_API_URL` Handling:** Using nullish coalescing (`?? ""`) instead of `||` ensures an intentionally empty `NEXT_PUBLIC_API_URL=""` stays relative rather than falling back to `http://localhost:4000`.
- **Production `JWT_SECRET` Enforcement:** Only enforced strictly when `NODE_ENV === "production"` so local dev/test ergonomics remain unchanged while preventing insecure default secrets in production.
- **Cookie Clearing Over HTTPS:** Browsers may ignore `clearCookie` if `secure` / `sameSite` / `httpOnly` attributes do not match the original `Set-Cookie` header.

## 7. Test Plan
- [x] Unit tests in `apps/api/tests/` verifying `getJwtSecret()` fail-fast behavior in `NODE_ENV=production` (missing or `< 32` chars) and `clearAuthCookie` / `setAuthCookie` attribute parity.
- [x] Integration tests in `apps/api/tests/api.test.ts` passing against local PostgreSQL (`devstash_test`).
- [x] Frontend unit/component tests (`pnpm --filter @devstash/web test`) + Next.js config/API client verification (`API_URL` relative path default).
- [x] Local QA verification: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, and end-to-end smoke test (`pnpm dev`) over Next.js `/api/*` proxy against PostgreSQL (`devstash_dev`).
