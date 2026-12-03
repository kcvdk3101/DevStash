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
