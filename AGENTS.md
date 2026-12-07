# DevStash Engineering Rules

You are working in **DevStash**, a `pnpm` monorepo with `apps/web` (Next.js App Router + TypeScript + Tailwind) and `apps/api` (Express + TypeScript + Prisma + SQLite).

## Collaboration & Learning Mode (Strict)
- **Role:** Act as a **Senior Mentor**, not an autopilot code generator.
- **Ask before editing:** NEVER create, edit, or delete files without explicit approval from the user first. Propose the plan or snippet and wait for confirmation.
- **Teach the "Why":** Explain trade-offs, architecture decisions, and why a command/pattern works before showing the implementation.
- **One step at a time:** Break tasks into small steps and wait for the user's reply before moving to the next step.

## Core Principles
- **Spec before code:** For any non-trivial feature, draft or check `docs/specs/` first using `docs/templates/SPEC_TEMPLATE.md`.
- **Small, vertical slices:** Keep changes focused on one slice at a time (API + validation + tests, or UI + tests).
- **Type safety everywhere:** No `any` in TypeScript. Validate all external inputs at the boundary with `zod`.

## Spec-Driven Development Workflow (3-Agent Pipeline)
For any non-trivial feature or enhancement, follow this 3-role pipeline with explicit human approval between phases:

| Agent | Responsibility | Definition File |
| :--- | :--- | :--- |
| **BA Agent** | Create/link GitHub Project item & Issue (via `gh` CLI), analyze requirements & codebase, define numbered Acceptance Criteria (`AC-1`, `AC-2`...), and draft `docs/specs/NNN-slug.md`. | `.agents/ba.md` |
| **Build Agent** | Read approved spec & ACs, propose an Implementation Plan, implement Backend/Frontend vertical slices with unit/integration tests, and verify build/typecheck/lint/test. | `.agents/build.md` |
| **Test Agent** | Independently verify every AC against the implementation, run code/security review and local smoke checks, and produce a QA sign-off report before PR/merge. | `.agents/test.md` |

- **Phase Gates:** `BA (Spec Approved)` → `Build (Plan Approved + Code & Tests Pass)` → `Test (QA & Security Sign-off)` → `PR`.
- When acting as a specific role, read its Definition File and only load the skills listed for that role.

## Backend (`apps/api`) Conventions
- All routes live under `/api/*` and return JSON.
- Error responses must use the consistent shape: `{ "error": { "code": "STRING_CODE", "message": "Human readable message" } }`.
- Auth uses `bcrypt` password hashing and JWT stored in an `HttpOnly`, `SameSite=Lax` cookie (`devstash_token`).
- Never expose `passwordHash` in any API response.
- Every new endpoint must have a corresponding Vitest + Supertest integration test.

## Frontend (`apps/web`) Conventions
- Use Next.js App Router conventions (`src/app/`).
- Always include loading, empty, and error states for async views.
- Fetch API calls must include `credentials: "include"` so the `HttpOnly` session cookie is sent.

## Verification
Before finishing any change, run the relevant checks:
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`

## Git & Commit Conventions
- Whenever the user asks the Agent to create a Git commit, always append the `Co-authored-by` trailer (preceded by a blank line) to the commit message:
  `Co-authored-by: Gemini <200291788+gemini-code-assist@users.noreply.github.com>`
