# Contributing to DevStash

Thank you for your interest in contributing to **DevStash**! This guide outlines our workflow, conventions, and quality gates so changes stay consistent and easy to review.

## Community Standards

Please keep all interactions in issues, code reviews, and pull requests respectful, constructive, and focused on the work.

## Ways to Contribute

- **Report a bug:** Open an issue using the [Bug Report form](https://github.com/kcvdk3101/DevStash/issues/new?template=bug_report.yml).
- **Propose a feature or enhancement:** Open an issue using the [Feature Request form](https://github.com/kcvdk3101/DevStash/issues/new?template=feature_request.yml).
- **Report a security vulnerability:** Do **not** open a public issue — contact the repository maintainer privately instead.
- **Improve docs or tests:** Fix unclear documentation, add missing test coverage, or tighten edge-case checks.
- **Submit code changes:** Pick an approved issue or discuss your change in an issue before opening a pull request.

## Spec Before Code

For non-trivial features, database schema updates, or API contract changes:

1. Open a **Feature Request** issue first to align on scope and problem statement.
2. Draft a technical specification in [`docs/specs/`](docs/specs/) using [`docs/templates/SPEC_TEMPLATE.md`](docs/templates/SPEC_TEMPLATE.md).
3. Write numbered **Acceptance Criteria** (`AC-1`, `AC-2`, ...) in **Gherkin** format (`Given` / `When` / `Then`, with `And` as needed) so both implementation and review trace 1-to-1.

## Local Development Setup

DevStash is a `pnpm` monorepo requiring **Node.js `>= 22`**, the **`pnpm` version pinned in [`package.json`](package.json) (`packageManager`)**, and **PostgreSQL 16** (with `devstash_dev` and `devstash_test` databases).

Follow the [Quick Start section in `README.md`](README.md#quick-start) for environment setup, migrations, seeding, and running the dev servers. Keeping setup instructions in `README.md` ensures a single source of truth.

## Branching & PR Workflow

1. **Fork the repository** (for external contributors), then create a branch from `main` using a descriptive prefix:
   - `feat/<slug>`
   - `fix/<slug>`
   - `refactor/<slug>`
   - `docs/<slug>`
   - `chore/<slug>`
2. Never commit or push directly to `main`.
3. Keep pull requests focused on **small, vertical slices** (for example, API + validation + tests, or UI + tests).
4. Fill out [`.github/pull_request_template.md`](.github/pull_request_template.md) completely when opening your PR.

## Coding Standards & Conventions

Before editing code, review the relevant repository guidelines:

- **Global rules & pipeline:** [`AGENTS.md`](AGENTS.md)
- **Backend (`apps/api`):** [`apps/api/AGENTS.md`](apps/api/AGENTS.md)
- **Frontend (`apps/web`):** [`apps/web/AGENTS.md`](apps/web/AGENTS.md)
- **Visual tokens & UI rules:** [`DESIGN.md`](DESIGN.md)

Key expectations across the codebase:

- **Type safety:** Keep TypeScript strict — do not use `any`.
- **Boundary validation:** Validate all external inputs with `zod`.
- **Security & hygiene:** Never commit secrets, tokens, or `.env` files.

### Naming Conventions

- **Issue titles:** Use `[<Feature/Initiative>] <Imperative summary>` (or `[<Feature/Initiative>][<Layer>] <Imperative summary>` when split into layers, such as `[Pin Snippets][UI] ...`). Do not use Conventional Commit prefixes in issue titles.
- **Commit & PR titles:** Use Conventional Commits (`<type>(<scope>): <imperative summary>` or `<type>: <imperative summary>`), for example:
  - `feat(web): add keyboard shortcut hint`
  - `fix(api): reject malformed pagination cursor`
  - `refactor(web): extract snippet card hook`
  - `docs: add contributing guidelines`
  - `chore: update dependency config`

## Verification & CI Gate

Before opening or updating a pull request, run the relevant local checks:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build  # required when changing app or UI code
```

Every pull request must pass the required **CI Gate** check in GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)). Skipped path-filtered jobs are expected for documentation-only (`*.md`) or non-CI template/config changes; changes to `package.json`, lockfiles, or CI workflows trigger the full suite.
