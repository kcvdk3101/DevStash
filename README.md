# DevStash — Developer Snippet & Runbook Manager

A lightweight full-stack monorepo (`Next.js` + `Express` + `SQLite`) built to practice **Spec-Driven AI Agent workflows** and **GitHub Actions CI/CD**.

## Workspace Structure

```text
devstash/
├── AGENTS.md                   # Always-on AI agent rules for this repo
├── .agents/skills/             # Modular AI agent skills (Antigravity / Claude style)
│   ├── write-spec/             # Turn an idea into a structured spec before coding
│   ├── build-endpoint/         # Scaffold Express route + Zod validation + integration test
│   ├── react-feature/          # Scaffold Next.js UI feature + tests
│   └── senior-review/          # Review diff for bugs, security, and edge cases
├── docs/
│   ├── templates/              # SPEC_TEMPLATE.md, ADR_TEMPLATE.md, TEST_PLAN_TEMPLATE.md
│   └── specs/                  # Feature specs created before implementation
├── .github/
│   ├── pull_request_template.md
│   └── workflows/
│       ├── ci.yml              # PR checks: lint, typecheck, tests, production build
│       └── cd.yml              # Main branch: build & push Docker images to GHCR
├── apps/
│   ├── api/                    # Express + TypeScript + Prisma (SQLite) + JWT auth
│   └── web/                    # Next.js (App Router) + Tailwind CSS
```

## Quick Start

```bash
pnpm install
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
pnpm db:migrate
pnpm dev
```

- Web: `http://localhost:3000`
- API: `http://localhost:4000/api/health`

## SDLC Workflow with Your AI Agent

1. **Spec:** Ask the agent to use `write-spec` to draft `docs/specs/NNN-feature.md`.
2. **Decide:** Record architectural trade-offs in `docs/adr/NNN-title.md` using `ADR_TEMPLATE.md`.
3. **Build:** Implement in small slices using `build-endpoint` and `react-feature`.
4. **Review:** Run `senior-review` on your changes before opening a PR.
5. **Ship:** Open a PR to trigger `.github/workflows/ci.yml`; merge to `main` to trigger `cd.yml`.
