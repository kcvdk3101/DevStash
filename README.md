<div align="center">

# DevStash

**A keyboard-first developer snippet & runbook manager — built as a full-stack monorepo with an Agentic Engineering Pipeline.**

[Live Demo](https://dev-stash-eight-theta.vercel.app) · [Design System](DESIGN.md) · [Feature Specs](docs/specs/) · [Report an Issue](https://github.com/kcvdk3101/DevStash/issues)

<p>
  <a href="https://github.com/kcvdk3101/DevStash/actions/workflows/ci.yml"><img src="https://github.com/kcvdk3101/DevStash/actions/workflows/ci.yml/badge.svg" alt="CI Status" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-0a0a0a" alt="License: MIT" /></a>
  <img src="https://img.shields.io/badge/Next.js-16.5-0a0a0a?logo=next.js&logoColor=white" alt="Next.js 16.5" />
  <img src="https://img.shields.io/badge/React-19-0a0a0a?logo=react&logoColor=61dafb" alt="React 19" />
  <img src="https://img.shields.io/badge/Express-5.3-0a0a0a?logo=express&logoColor=white" alt="Express 5.3" />
  <img src="https://img.shields.io/badge/Prisma-7.10-0a0a0a?logo=prisma&logoColor=white" alt="Prisma 7.10" />
  <img src="https://img.shields.io/badge/PostgreSQL-16-0a0a0a?logo=postgresql&logoColor=4169e1" alt="PostgreSQL 16" />
  <img src="https://img.shields.io/badge/TypeScript-7.0-0a0a0a?logo=typescript&logoColor=3178c6" alt="TypeScript 7.0" />
</p>

</div>

---

## Screenshots

| Authentication | Workspace Dashboard | Command Palette (`Cmd/Ctrl + K`) |
| :---: | :---: | :---: |
| <img src="docs/assets/devstash-login.png" alt="DevStash Sign In" width="500" /> | <img src="docs/assets/devstash-dashboard.jpg" alt="DevStash Workspace Dashboard" width="500" /> | <img src="docs/assets/devstash-search.jpg" alt="DevStash Command Palette Search" width="500" /> |

---

## System Architecture

<p align="center">
  <img src="docs/assets/devstash-architecture.svg" alt="DevStash System Architecture" width="1200" />
</p>

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | Next.js (App Router), React, Tailwind CSS |
| **Data & UI** | TanStack React Query, Axios, `prism-react-renderer` |
| **Backend** | Express, Zod, `bcryptjs`, `jsonwebtoken` |
| **Database** | Prisma ORM (`@prisma/adapter-pg`), PostgreSQL |
| **Testing** | Vitest, React Testing Library, Supertest |
| **Tooling** | TypeScript, `pnpm`, Node.js |
| **CI/CD & Hosting** | GitHub Actions, Docker (GHCR), Vercel, Render, Neon |

---

## Agentic Engineering Pipeline

Every non-trivial feature in DevStash moves through a gated 3-Agent pipeline tracked on GitHub Issues & Projects with structured hand-offs ([HANDOFF_TEMPLATE.md](docs/templates/HANDOFF_TEMPLATE.md)):

1. **BA Agent ([`.agents/ba.md`](.agents/ba.md)):** Inspects the codebase, links a GitHub Issue & Project item, and drafts `docs/specs/NNN-slug.md` with numbered Gherkin Acceptance Criteria (`AC-1`, `AC-2`, …). → *Gate: `Status: Approved` + `BA -> Build` Hand-off.*
2. **Build Agent ([`.agents/build.md`](.agents/build.md)):** Proposes an Implementation Plan, implements vertical slices on dedicated feature branches (`feat/...`) following scoped `AGENTS.md` invariants and modular skills, verifies checks, and opens a PR. → *Gate: Plan Approved + `Build -> Test` Hand-off.*
3. **Test Agent ([`.agents/test.md`](.agents/test.md)):** Evaluates independently in an isolated context (Spec + diff + hand-off), runs `senior-review` security/performance audits, verifies every AC, and signs off before merge. → *Gate: QA Approved.*
4. **CI Gate ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)):** Runs lint, typecheck, API tests (against `postgres:16-alpine`), Web tests, and production builds on every pull request.

### Workspace Structure

```text
DevStash/
├── AGENTS.md                   # Always-on engineering rules & Agentic Engineering Pipeline
├── DESIGN.md                   # Dark visual design system tokens & component rules
├── .agents/
│   ├── ba.md / build.md / test.md
│   ├── hooks.json & hooks/     # Deterministic PreToolUse safety & main-branch guards
│   └── skills/                 # write-spec, build-endpoint, react-feature, senior-review, prisma-migration, github-pr-workflow
├── docs/
│   ├── adr/                    # Architecture Decision Records
│   ├── assets/                 # README screenshots
│   ├── specs/                  # Feature specs (001..012)
│   └── templates/              # SPEC, ADR, TEST_PLAN, HANDOFF templates
├── apps/
│   ├── api/                    # Express 5 + Prisma 7 + PostgreSQL 16 + AGENTS.md
│   └── web/                    # Next.js 16.5 App Router + Tailwind 4 + AGENTS.md
└── .github/workflows/          # ci.yml (PR checks & CI Gate) + cd.yml (GHCR Docker builds)
```

---

## Quick Start

### Prerequisites
- **Node.js** `>= 22` and **pnpm** `12.30.1`
- **PostgreSQL 16** running locally

### 1. Create local databases

```bash
createdb devstash_dev
createdb devstash_test
```

### 2. Install dependencies & configure environment

```bash
pnpm install
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```

| File | Key Variables | Notes |
| :--- | :--- | :--- |
| `apps/api/.env` | `PORT`, `DATABASE_URL`, `TEST_DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN` | Production throws at startup if `JWT_SECRET`, `DATABASE_URL`, or `CORS_ORIGIN` is missing |
| `apps/web/.env.local` | `API_INTERNAL_URL`, `NEXT_PUBLIC_API_URL` | Leave `NEXT_PUBLIC_API_URL` empty to keep browser requests same-origin via `/api/*` rewrites |

### 3. Apply migrations, seed demo data & start dev servers

```bash
pnpm db:migrate
pnpm db:seed
pnpm dev
```

- **Web App:** `http://localhost:3000`
- **API Health:** `http://localhost:4000/api/health`
- **Demo Account (seeded):** `dev@devstash.local` / `password123`
- **Production Migrations:** Run `pnpm --filter @devstash/api db:migrate:deploy` against the target database before or after deploying additive schema changes.

### Verification Commands

```bash
pnpm lint       # TypeScript checks across apps/api & apps/web
pnpm typecheck  # Strict monorepo type verification
pnpm test       # Vitest (Web RTL + API unit & PostgreSQL integration tests)
pnpm build      # Production builds (tsc + next build)
```
