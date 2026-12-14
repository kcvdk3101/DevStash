---
name: react-feature
description: >-
  Guides building or updating a Next.js page or React component in apps/web with thin pages,
  custom hooks for logic, focused UI components, Loading/Empty/Error states, render performance,
  and Vitest + RTL tests. Use when creating or refactoring any UI under apps/web, especially
  files mixing state logic and markup.
---

# Build React / Next.js Feature

Architecture and performance rules are in
[architecture-and-performance.md](./references/architecture-and-performance.md); a full sample
(hook + component + test) is in [component-and-test.md](./examples/component-and-test.md).

## Steps
1. Read the spec/ACs, then check `apps/web/src/lib/api.ts` and existing components for reuse.
2. Keep `src/app/**/page.tsx` **thin** (composition only, ~150 lines max). Split a file when it mixes
   data fetching, state, handlers, and markup:
   - API calls -> typed helper in `src/lib/api.ts` (uses Axios `httpClient` with `withCredentials: true`, `timeout`, `adapter: "fetch"`, `204` handling, `ApiError` unwrapping, and `signal?: AbortSignal` forwarding).
   - Server state & query keys -> TanStack React Query (`useQuery` / `useMutation`) in `src/hooks/use<Feature>.ts` + typed key factory in `src/lib/queryKeys.ts`.
   - Pure formatting/filtering -> `src/lib/`.
   - UI -> small single-purpose components in `src/components/` (forms, cards, filter bars).
3. Handle every async state explicitly: Loading, Empty (with call to action), Error (with Retry).
4. Colocate state with the component that uses it; push `"use client"` down to interactive leaves.
5. Add Vitest + RTL tests in `apps/web/tests/` (using `renderWithQueryClient` from `tests/test-utils.tsx`) for the happy path and the error/retry path.
6. Verify and report exact output:
   - `pnpm --filter @devstash/web typecheck`
   - `pnpm --filter @devstash/web test`
   - `pnpm --filter @devstash/web build`

## Guardrails
- No `any`; derive types from `Snippet`/`User` in `src/lib/api.ts`.
- Stable list keys (`id`), never array index.
- Do not duplicate `fetch` or `axios` calls inside components or hooks.
