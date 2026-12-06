# DevStash — Developer Snippet & Runbook Manager

A lightweight full-stack monorepo (`Next.js 15` + `Express` + `Prisma` + `PostgreSQL 16`) built to practice **Spec-Driven 3-Agent AI SDLC workflows** and **GitHub Actions CI/CD**.

## Live Demo

- **Web App:** https://dev-stash-eight-theta.vercel.app
  *(Hosted on Render Free + Neon Free — the first request after 15 minutes of inactivity may take ~30–50 seconds for API cold start.)*

### Workspace Dashboard

![DevStash Workspace Dashboard](docs/assets/devstash-dashboard.png)

### Authentication

![DevStash Sign In](docs/assets/devstash-login.png)

## Production Architecture (`$0` Free-Tier Stack)

- **Frontend (`apps/web` on Vercel):** Next.js App Router + Tailwind CSS. Proxies `/api/*` via Next.js `rewrites()` (`API_INTERNAL_URL`) so browser auth cookies (`devstash_token`) remain same-origin (`HttpOnly`, `SameSite=Lax`, `Secure`).
- **Backend (`apps/api` on Render Free):** Express + TypeScript + Prisma + Zod + JWT auth (`trust proxy` enabled, fail-fast `JWT_SECRET` validation in production).
- **Database (Neon Free):** Managed **PostgreSQL 16** (Singapore region), schema migrations applied via `prisma migrate deploy`.

## Workspace Structure

```text
devstash/
├── AGENTS.md                   # Always-on AI agent rules & 3-Agent Pipeline overview
├── .agents/
│   ├── ba.md                   # BA Agent: GitHub Issues/Project + Spec & ACs
│   ├── build.md                # Build Agent: Plan, vertical slices, tests & PR rules
│   ├── test.md                 # Test Agent: QA, security review & local smoke test
│   └── skills/                 # Modular AI agent skills
│       ├── write-spec/         # Turn an idea into a structured spec before coding
│       ├── build-endpoint/     # Scaffold Express route + Zod validation + tests
│       ├── react-feature/      # Scaffold Next.js UI feature + tests
│       └── senior-review/      # Review diff for bugs, security, and edge cases
├── docs/
│   ├── adr/                    # Architecture Decision Records
│   ├── assets/                 # Production screenshots
│   ├── specs/                  # Feature specs (Draft -> Approved -> Implemented)
│   └── templates/              # SPEC_TEMPLATE.md, ADR_TEMPLATE.md, TEST_PLAN_TEMPLATE.md
├── .github/
│   ├── pull_request_template.md
│   └── workflows/
│       ├── ci.yml              # PR checks: lint, typecheck, tests (Postgres 16), build
│       └── cd.yml              # Main branch: build & push Docker images to GHCR
├── apps/
│   ├── api/                    # Express + TypeScript + Prisma (PostgreSQL 16) + JWT auth
│   └── web/                    # Next.js (App Router) + Tailwind CSS + /api/* proxy
```

## Quick Start (Local PostgreSQL 16)

1. **Ensure PostgreSQL 16 is running locally** and create separate dev/test databases:

   ```bash
   createdb devstash_dev
   createdb devstash_test
   ```

2. **Install dependencies and configure environment variables:**

   ```bash
   pnpm install
   cp apps/api/.env.example apps/api/.env
   cp apps/web/.env.example apps/web/.env.local
   ```

   *(On macOS Homebrew PostgreSQL, update `DATABASE_URL` and `TEST_DATABASE_URL` in `apps/api/.env` to use your macOS username, e.g. `postgresql://<user>@localhost:5432/devstash_dev`.)*

3. **Run migrations, seed sample data, and start dev servers:**

   ```bash
   pnpm db:migrate
   pnpm db:seed
   pnpm dev
   ```

- **Web:** `http://localhost:3000` (proxies `/api/*` to `http://localhost:4000`)
- **API Health:** `http://localhost:4000/api/health`
- **Run Checks:** `pnpm lint && pnpm typecheck && pnpm test && pnpm build`

## Spec-Driven 3-Agent SDLC Workflow

Non-trivial features follow a gated **3-Agent Pipeline** tracked on GitHub Issues & Projects:

1. **BA Agent (`.agents/ba.md`):** Analyze the codebase, create/link GitHub Issues & Project items, and draft `docs/specs/NNN-slug.md` with numbered Acceptance Criteria (`AC-1`, `AC-2`...) → *Gate: Spec Approved*.
2. **Build Agent (`.agents/build.md`):** Propose an Implementation Plan, implement vertical slices on dedicated feature branches (`feat/...`) with unit + integration/component tests, verify checks, and open a PR → *Gate: Plan Approved + Code & Tests Pass*.
3. **Test Agent (`.agents/test.md`):** Independently verify every AC, run `senior-review` security checks and local E2E smoke tests, mark spec `Implemented`, and sign off → *Gate: QA & Security Sign-off*.
4. **CI/CD (`.github/workflows/ci.yml`):** Every PR runs `pnpm lint`, `pnpm typecheck`, `pnpm test` (against `postgres:16-alpine`), and `pnpm build` before merging to `main`.
