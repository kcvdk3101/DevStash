---
name: react-feature
description: >-
  Use this skill when building or updating a Next.js page or React component in apps/web,
  ensuring TypeScript strictness, loading/error/empty states, and component tests.
---

# Build React / Next.js Feature

Follow this procedure whenever implementing UI features in `apps/web`.

## Steps
1. Keep components focused and small; separate API client helpers (`src/lib/api.ts`) from presentation components.
2. Always include `credentials: "include"` on API requests so the `HttpOnly` JWT cookie is sent.
3. Explicitly handle all UI states:
   - Loading skeleton / indicator
   - Empty state with clear call-to-action
   - Error banner with retry or clear message
4. Add unit/component tests in `apps/web/tests/` with Vitest + React Testing Library.
5. Verify with:
   - `pnpm --filter @devstash/web typecheck`
   - `pnpm --filter @devstash/web test`
   - `pnpm --filter @devstash/web build`
