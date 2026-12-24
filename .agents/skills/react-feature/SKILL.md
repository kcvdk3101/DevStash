---
name: react-feature
description: >-
  Guides building or updating a Next.js page or React component in apps/web with thin pages,
  custom hooks for logic, focused UI components, Loading/Empty/Error states, render performance,
  strict TypeScript, security hygiene, and Vitest + RTL tests. Use when creating or refactoring
  any UI under apps/web.
---

# Build React / Next.js Feature

Read only the reference guide(s) relevant to the current task:

| Task / Concern | Reference |
| :--- | :--- |
| Server/Client boundary, naming, imports, routing & protected routes | [architecture.md](./references/architecture.md) |
| Component standards, state/Context patterns, composition, events & Error Boundaries | [core.md](./references/core.md) |
| Component, image, bundle, state & form performance + monitoring | [performance.md](./references/performance.md) |
| TypeScript strictness, code quality, error handling, env/config & JSDoc | [typescript.md](./references/typescript.md) |
| RTL queries, hook testing, form testing, API mocking & cleanup | [testing.md](./references/testing.md) |
| Validation/sanitization, CSRF, auth, CSP/headers, open redirects & security tests | [security.md](./references/security.md) |

## Examples
- Read / list vertical slice (API helper, query keys, discriminated-union hook, component & `renderHook` tests): [data-view-and-test.md](./examples/data-view-and-test.md)
- Form / mutation vertical slice (validation, safe URL check, cache invalidation, double-submit & XSS tests): [form-mutation-and-security-test.md](./examples/form-mutation-and-security-test.md)

## Workflow
1. Read the spec/ACs, then inspect `apps/web/src/lib/api.ts`, `src/lib/queryKeys.ts`, and existing components for reuse.
2. Keep `src/app/**/page.tsx` **thin** (Server Component composition only). Split responsibilities across:
   - API calls -> typed helper in `src/lib/api.ts` (shared Axios `httpClient` with `withCredentials: true`, `timeout`, `adapter: "fetch"`, `204` handling, `ApiError` unwrapping, `signal?: AbortSignal` forwarding, and `encodeURIComponent` on dynamic params).
   - Server state & query keys -> TanStack React Query (`useQuery` / `useMutation`) in `src/hooks/use<Feature>.ts` + typed key factory in `src/lib/queryKeys.ts`.
   - Pure logic -> `src/lib/*.ts`.
   - UI -> focused single-purpose components in `src/components/`.
3. Handle every async state explicitly: Loading, Empty (with CTA), Error (with Retry), and pending/disabled mutation controls.
4. Colocate state near consumers and push `"use client"` down to interactive leaves.
5. Add Vitest + RTL tests in `apps/web/tests/` (covering happy, empty, error/retry, hook/form flows, and relevant security cases).
6. Review every item in the **`Self-Check Checklist`** of each reference file you consulted.
7. Verify and report exact output:
   - `pnpm --filter @devstash/web typecheck`
   - `pnpm --filter @devstash/web test`
   - `pnpm --filter @devstash/web build`

## Guardrails
- No `any`; derive domain and error types from `src/lib/api.ts`.
- Never call `fetch` or `axios` directly outside `src/lib/api.ts`.
- Use stable unique entity IDs for list keys, never array index.
- No unsafe HTML sinks (`dangerouslySetInnerHTML`) for untrusted content; clear query cache on logout.
