# DevStash — Developer Snippet & Runbook Manager

A lightweight full-stack monorepo (`Next.js 15` + `Express` + `Prisma` + `PostgreSQL 16`) built to practice **Spec-Driven 3-Agent AI SDLC workflows** and **GitHub Actions CI/CD**.

## Live Demo

- **Web App:** https://dev-stash-eight-theta.vercel.app

### Workspace Dashboard

![DevStash Workspace Dashboard](docs/assets/devstash-dashboard.png)

### Authentication

![DevStash Sign In](docs/assets/devstash-login.png)

## Tech Stack

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Axios, TanStack React Query
- **Backend:** Express, TypeScript, Prisma ORM, Zod, JWT (`HttpOnly` cookies) + bcrypt
- **Database:** PostgreSQL 16
- **Testing & CI/CD:** Vitest, React Testing Library, Supertest, GitHub Actions
- **Deployment:** Vercel (Web), Render (API), Neon (PostgreSQL)

## Workspace Structure

```text
devstash/
├── AGENTS.md                   # Always-on AI agent rules & 3-Agent Pipeline overview
├── .agents/
│   ├── ba.md                   # BA Agent: GitHub Issues/Project + Spec & ACs
│   ├── build.md                # Build Agent: Plan, vertical slices, tests & PR rules
│   ├── test.md                 # Test Agent: QA, security review & local smoke test
│   ├── hooks.json              # PreToolUse lifecycle hook definitions
│   ├── hooks/                  # Deterministic safety & main-branch edit guards
│   └── skills/                 # Modular AI agent skills (Progressive Disclosure)
│       ├── write-spec/         # Turn an idea into a structured spec before coding
│       ├── build-endpoint/     # Scaffold Express route + Zod validation + tests
│       ├── react-feature/      # Scaffold Next.js UI feature + performance + tests
│       ├── senior-review/      # Review diff for security, architecture & performance
│       ├── prisma-migration/   # Safe PostgreSQL schema changes + static risk scan
│       └── github-pr-workflow/ # Preflight checks, commit trailer, PR & CI Gate
├── docs/
│   ├── adr/                    # Architecture Decision Records
│   ├── assets/                 # Production screenshots
│   ├── specs/                  # Feature specs (Draft -> Approved -> Implemented)
│   └── templates/              # SPEC_TEMPLATE, ADR_TEMPLATE, TEST_PLAN_TEMPLATE, HANDOFF_TEMPLATE
├── .github/
│   ├── pull_request_template.md
│   └── workflows/
│       ├── ci.yml              # PR checks: lint, typecheck, tests (Postgres 16), build
│       └── cd.yml              # Main branch: build & push Docker images to GHCR
├── apps/
│   ├── api/                    # Express + TypeScript + Prisma (PostgreSQL 16) + JWT auth
│   │   └── AGENTS.md           # Backend invariants, security, layering & query rules
│   └── web/                    # Next.js (App Router) + Tailwind CSS + /api/* proxy
│       └── AGENTS.md           # Frontend invariants, thin pages, XSS & render perf rules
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

Non-trivial features follow a gated **3-Agent Pipeline** with structured hand-offs (`docs/templates/HANDOFF_TEMPLATE.md`) tracked on GitHub Issues & Projects:

1. **BA Agent (`.agents/ba.md`):** Analyze the codebase, create/link GitHub Issues & Project items, and draft `docs/specs/NNN-slug.md` with numbered Acceptance Criteria (`AC-1`, `AC-2`...) → *Gate: Spec Approved + `BA -> Build` Hand-off*.
2. **Build Agent (`.agents/build.md`):** Propose an Implementation Plan, implement vertical slices on dedicated feature branches (`feat/...`) following scoped `AGENTS.md` invariants and skills, verify checks, and open a PR → *Gate: Plan Approved + `Build -> Test` Hand-off*.
3. **Test Agent (`.agents/test.md`):** Independently evaluate in an isolated context (Spec + `git diff` + Hand-off), verify every AC (`TEST_PLAN_TEMPLATE.md`), run `senior-review` security/performance checks, mark spec `Implemented`, and sign off → *Gate: QA & Security Sign-off*.
4. **CI/CD (`.github/workflows/ci.yml`):** Every PR runs `pnpm lint`, `pnpm typecheck`, `pnpm test` (against `postgres:16-alpine`), and `pnpm build` before merging to `main`.
