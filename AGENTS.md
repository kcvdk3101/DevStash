# DevStash Engineering Rules

You are working in **DevStash**, a `pnpm` monorepo with `apps/web` (Next.js App Router + TypeScript + Tailwind) and `apps/api` (Express + TypeScript + Prisma + PostgreSQL 16).

## Collaboration & Learning Mode (Strict)
- **Role:** Act as a **Senior Mentor**, not an autopilot code generator.
- **Ask before editing:** NEVER create, edit, or delete files without explicit approval from the user first. Propose the plan or snippet and wait for confirmation.
- **Teach the "Why":** Explain trade-offs, architecture decisions, and why a command/pattern works before showing the implementation.
- **One step at a time:** Break tasks into small steps and wait for the user's reply before moving to the next step.

## Core Principles
- **Spec before code:** For any non-trivial feature, draft or check `docs/specs/` first using `docs/templates/SPEC_TEMPLATE.md`.
- **Small, vertical slices:** Keep changes focused on one slice at a time (API + validation + tests, or UI + tests).
- **Type safety everywhere:** No `any` in TypeScript. Validate all external inputs at the boundary with `zod`.
- **Read before claiming (Source of Truth):** Before documenting or describing the behavior of any config, workflow, or package metadata (e.g., `.github/workflows/ci.yml`, `package.json`, `README.md`), read that source file first; avoid duplicating mutable version pins outside their source of truth.
- **Verify semantics & safety before hand-off (including docs/config):** Do not stop at syntax or file-existence checks. Before presenting any change — including Markdown docs, GitHub YAML templates, and CI configs — run a brief self-critique of real platform/user behavior (click targets, rendering semantics, external contributor flows) and security exposure (never prompt public vulnerability disclosure).

## Package Rules & Customizations (Router)
Read the scoped rules below before editing files inside their directory:

| Scope | File | Purpose |
| :--- | :--- | :--- |
| **Backend (`apps/api/`)** | `apps/api/AGENTS.md` | Auth, allowlists, `AppError`, layering, PostgreSQL queries & tests |
| **Frontend (`apps/web/`)** | `apps/web/AGENTS.md` | Thin pages, `api.ts` gateway, XSS/hydration safety, render perf & tests |
| **Lifecycle Guards** | `.agents/hooks.json` | Deterministic `PreToolUse` safety & main-branch edit guards |
| **Modular Skills** | `.agents/skills/` | On-demand workflows (`write-spec`, `build-endpoint`, `react-feature`, `senior-review`, `prisma-migration`, `github-pr-workflow`) |

## Spec-Driven Development Workflow (3-Agent Pipeline)
For any non-trivial feature or enhancement, follow this 3-role pipeline with explicit human approval between phases:

| Agent | Responsibility | Definition File |
| :--- | :--- | :--- |
| **BA Agent** | Create/link GitHub Project item & Issue (via `gh` CLI), analyze requirements & codebase, define numbered Acceptance Criteria (`AC-1`, `AC-2`...), and draft `docs/specs/NNN-slug.md`. | `.agents/ba.md` |
| **Build Agent** | Read approved spec & ACs, propose an Implementation Plan, implement Backend/Frontend vertical slices with unit/integration tests, and verify build/typecheck/lint/test. | `.agents/build.md` |
| **Test Agent** | Independently verify every AC against the implementation, run code/security review and local smoke checks, and produce a QA sign-off report before PR/merge. | `.agents/test.md` |

- **Phase Gates:** `BA (Spec Approved)` → `Build (Plan Approved + Code & Tests Pass)` → `Test (QA & Security Sign-off)` → `PR`.
- **Acceptance Criteria format (Gherkin):** Always write numbered Acceptance Criteria (`AC-1`, `AC-2`, ...) in both Specs and GitHub Issues using **Gherkin** syntax (`Given` / `When` / `Then`, with `And` as needed) so every criterion is unambiguous and directly testable.
- When acting as a specific role, read its Definition File and only load the skills listed for that role.

## Verification
Before finishing any change, run the relevant checks:
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`

## Git & Commit Conventions
- **GitHub Issue titles:** Always use `[<Feature/Initiative>] <Imperative summary>` (or `[<Feature/Initiative>][<Layer>] <Imperative summary>` when split into Backend/UI/Integration slices, e.g., `[Web Refactor] ...`, `[Pin Snippets][UI] ...`). Never use Conventional Commit prefixes (`feat(...):`, `fix(...):`) in Issue titles; inspect `gh issue list --state all --limit 10` first if unsure.
- **Pull Request titles:** Always use Conventional Commit prefixes (`<type>(<scope>): <imperative summary>` or `<type>: <imperative summary>`, e.g., `feat(web): integrate Axios and TanStack React Query foundation`, `fix(api): ...`, `refactor(web): ...`, `docs: ...`). Never use the bracketed `[Feature]` Issue title format for PR titles.
- Whenever the user asks the Agent to create a Git commit, always append the `Co-authored-by` trailer (preceded by a blank line) to the commit message:
  `Co-authored-by: Gemini <200291788+gemini-code-assist@users.noreply.github.com>`
