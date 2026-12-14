# Feature Spec: Axios & TanStack React Query Foundation

- **Status:** Implemented
- **Author:** Khoi Vuong
- **Date:** 2026-12-14
- **GitHub Issue:** [#28](https://github.com/kcvdk3101/DevStash/issues/28) (DevStash Project #8)

## 1. Problem & Goal

### Problem
- `apps/web/src/lib/api.ts` uses raw `fetch()` with no request timeout, no centralized `ApiError` class or interceptor pipeline, and no `AbortSignal` support for in-flight request cancellation.
- `apps/web/src/hooks/useSnippets.ts` manually re-implements server-state primitives: `requestIdRef` to discard stale search responses (while superseded HTTP requests continue to completion), four manual `useRef` booleans (`creatingRef`, `pinningRef`, `sharingRef`, `deletingRef`) to prevent double-submit, and full list re-fetching without a shared query cache.
- `apps/web/src/hooks/useAuth.ts`, `apps/web/src/app/snippets/[id]/page.tsx`, and `apps/web/src/app/s/[shareId]/page.tsx` each duplicate `useEffect` + `cancelled`/`requestIdRef` fetching boilerplate.

### Goal
Establish a production-ready **Axios + TanStack React Query** foundation in `apps/web` (`axios`, `@tanstack/react-query`, `@tanstack/react-query-devtools`) while keeping `apps/web/src/lib/api.ts` as the single API gateway, migrating existing client queries and mutations cleanly without altering UI contracts, and updating project documentation (`README.md`, `apps/web/AGENTS.md`, `.agents/skills/react-feature/SKILL.md`).

## 2. Non-Goals (Out of Scope)
- Any changes to `apps/api` endpoints, request/response schemas, or Prisma/PostgreSQL models.
- New end-user product features (cursor pagination / infinite scroll, optimistic UI / undo trash, silent refresh-token rotation, import/export with progress bars, or collections) — these will follow as dedicated specs built on top of this foundation.
- Visual redesign or breaking changes to existing component props, DOM structure, or accessible labels/roles.

## 3. Data Model Changes
None (frontend foundation & documentation update; zero Prisma schema or database migration impact).

## 4. API Contract & Client Gateway

### Packages (`apps/web/package.json`)
- `axios`
- `@tanstack/react-query`
- `@tanstack/react-query-devtools`

### Backend Contract Parity
All existing `apps/api` endpoints and envelopes remain unchanged (`200`, `201`, `204 No Content`, and `{ error: { code, message } }` error responses):

| Method | Path / Client Helper | Auth | Request / Encoding | Response |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `api.me(options?)` | Cookie | `/api/auth/me` (`signal?`) | `200 { user: User }` |
| `POST` | `api.login(body)` | No | `/api/auth/login` | `200 { user: User }` |
| `POST` | `api.register(body)` | No | `/api/auth/register` | `201 { user: User }` |
| `POST` | `api.logout()` | Cookie | `/api/auth/logout` | `200 { ok: boolean }` |
| `GET` | `api.listSnippets(params?, options?)` | Cookie | `/api/snippets?...` (`signal?`) | `200 { items: Snippet[], total: number }` |
| `GET` | `api.getSnippet(id, options?)` | Cookie | `/api/snippets/${encodeURIComponent(id)}` (`signal?`) | `200 { snippet: Snippet }` |
| `POST` | `api.createSnippet(body)` | Cookie | `/api/snippets` | `201 { snippet: Snippet }` |
| `PATCH` | `api.updateSnippet(id, body)` | Cookie | `/api/snippets/${encodeURIComponent(id)}` | `200 { snippet: Snippet }` |
| `DELETE` | `api.deleteSnippet(id)` | Cookie | `/api/snippets/${encodeURIComponent(id)}` | `204 void` |
| `GET` | `api.getPublicSnippet(shareId, options?)` | No | `/api/public/${encodeURIComponent(shareId)}` (`signal?`) | `200 { snippet: Snippet }` |

### Client Gateway Upgrades (`apps/web/src/lib/api.ts`)
- `httpClient`: Axios instance configured with `baseURL: API_URL`, `withCredentials: true`, `timeout: 15_000`, `adapter: "fetch"`, and `"Content-Type": "application/json"`.
- `ApiError`: Typed `Error` subclass (`status?: number`, `code?: string`, `message: string`) thrown by the Axios response interceptor after unwrapping `{ error: { code, message } }`.
- `GET` methods accept an optional `{ signal?: AbortSignal }` parameter (backward-compatible with zero-arg / params-only calls).

## 5. Acceptance Criteria

- **AC-1 (Packages & `QueryProvider`):** `axios`, `@tanstack/react-query`, and `@tanstack/react-query-devtools` are installed in `apps/web/package.json`; `apps/web/src/components/QueryProvider.tsx` initializes `QueryClient` via `useState` (SSR-safe) and wraps `{children}` in `apps/web/src/app/layout.tsx` while keeping `RootLayout` a Server Component; React Query Devtools render only in development (`process.env.NODE_ENV === "development"`).
- **AC-2 (Axios Single API Gateway & `ApiError`):** `apps/web/src/lib/api.ts` replaces raw `fetch()` with an Axios instance (`withCredentials: true`, `timeout`, `adapter: "fetch"`) and a response interceptor that unwraps `{ error: { code, message } }` into `ApiError`, handles `204 No Content`, preserves `encodeURIComponent(...)` on all dynamic path parameters, and forwards `signal?: AbortSignal` on `GET` helpers. Zero direct `fetch()` or `axios` imports exist outside `apps/web/src/lib/api.ts`.
- **AC-3 (Query Key Factory):** `apps/web/src/lib/queryKeys.ts` exports typed `authKeys` and `snippetKeys` factories used consistently across hooks and pages for querying, cache updates, and query invalidation.
- **AC-4 (`useAuth` React Query Migration):** `apps/web/src/hooks/useAuth.ts` uses `useQuery` (`retry: false`) for `api.me` and `useMutation` for `login`, `register`, and `logout`; successful login/register updates the auth cache (`setQueryData`), and logout clears cached user/snippet data (`queryClient.clear()`).
- **AC-5 (`useSnippets` React Query Migration):** `apps/web/src/hooks/useSnippets.ts` uses `useQuery` (forwarding React Query's `signal` to cancel superseded search requests in flight, removing `requestIdRef`) and `useMutation` for `createSnippet`, `togglePin`, `toggleShare`, and `deleteSnippet` (removing manual ref double-submit guards while preserving pending/disabled states, ~250 ms debounced search, `role="alert"` error reporting, and the hook's public return interface).
- **AC-6 (Detail & Public Share Pages):** `apps/web/src/app/snippets/[id]/page.tsx` and `apps/web/src/app/s/[shareId]/page.tsx` use TanStack Query (`useQuery` with `signal` and `refetch` for Retry) instead of manual `useEffect` + `requestIdRef`, preserving Loading, Error (+ Retry), and missing-ID handling.
- **AC-7 (Documentation & Tech Stack Updates):** `README.md` Tech Stack includes `Axios` and `TanStack React Query`; `apps/web/AGENTS.md` and `.agents/skills/react-feature/SKILL.md` reflect the Axios gateway + `ApiError` + TanStack Query + `renderWithQueryClient` conventions.
- **AC-8 (Test Coverage):** Shared `apps/web/tests/test-utils.tsx` (`renderWithQueryClient` with a per-test `QueryClient`, `retry: false`, `gcTime: 0`) is used across `apps/web/tests/` UI suites; all existing tests remain green (with `api-proxy-config.test.ts` verifying Axios `fetch` adapter URL + credentials) and new tests verify Axios `ApiError` unwrapping, `204` handling, `AbortSignal` forwarding, and logout cache clearing.
- **AC-9 (Cross-Workspace Quality & Skill Verification):** `pnpm lint`, `pnpm typecheck`, `pnpm test` (both `apps/api` and `apps/web`), and `pnpm build` pass with zero errors and no `any`; separate `web` (`apps/web/AGENTS.md` + `react-feature`) and `api` (`apps/api/AGENTS.md` + `build-endpoint`) reviews confirm contract parity and zero regressions.

## 6. Edge Cases & Security
- **Request Cancellation:** Aborting an Axios request via React Query's `signal` rejects with `CanceledError` (`ERR_CANCELED`); React Query must treat cancelled queries cleanly without surfacing stale errors in `listError` or `error`.
- **Unauthenticated Session Restoration:** A `401` response from `api.me` on initial load must resolve cleanly to `user: null` with `authChecked: true` without triggering automatic retries (`retry: false`).
- **Session Isolation on Logout:** `logout` must call `queryClient.clear()` so cached snippets and user metadata from the previous session cannot leak to a subsequent user on the same browser tab.
- **Test Compatibility with Axios `fetch` Adapter:** In Vitest `jsdom`, `jsdom`'s `AbortController` and Node's `undici.Request` come from separate realms and Node's `Request` rejects relative `/api/*` paths. `apps/web/tests/setup.ts` unsets `globalThis.Request` (`Reflect.deleteProperty(globalThis, "Request")`) so Axios's `fetch` adapter calls `globalThis.fetch(url, init)` directly with `Response` mocks (note Axios's `fetch` adapter checks `'credentials' in Request.prototype`, so tests assert `httpClient.defaults.withCredentials === true` alongside relative `/api/auth/me` URL calls).
- **Session Cache Isolation on Logout:** `useAuth` gives `meQuery` `staleTime: 30_000` and calls `queryClient.cancelQueries()`, `queryClient.clear()`, and `queryClient.setQueryData(authKeys.me(), null)` (batched via `notifyManager.batch`) on logout so cached snippets are wiped without triggering a spurious `GET /api/auth/me` refetch.
- **Accessibility & Security Invariants:** Preserve existing accessible labels/roles (`aria-label="Pinned"`, `Pin`/`Pinned`, `New Snippet`, `Delete snippet`, `Public`/`Private`, `Copy`/`Copied`, `role="alert"`, `Retry`). Maintain zero `any`, zero `dangerouslySetInnerHTML`, and zero render-time `window`, `document`, or `localStorage` access.

## 7. Test Plan
- [x] Unit tests covering Axios `ApiError` unwrapping (`400`, `401`, `403`, `404`), `204 No Content`, `encodeURIComponent`, `AbortSignal` forwarding, and `api-proxy-config.test.ts` (`AC-2`, `AC-8`).
- [x] Vitest + RTL tests using `renderWithQueryClient` (`apps/web/tests/test-utils.tsx`) covering dashboard, pin snippets, snippet detail, public share, and logout cache clearing (`AC-1`, `AC-3`, `AC-4`, `AC-5`, `AC-6`, `AC-8` — `apps/web`: 8/8 files, 34/34 tests).
- [x] Separate verification passes for `web` (`apps/web/AGENTS.md` + `react-feature` — Approved) and `api` (`apps/api/AGENTS.md` + `build-endpoint` — Approved, 10/10 endpoint contract parity, zero `apps/api` diff) (`AC-9`).
- [x] Full workspace gates pass: `pnpm lint`, `pnpm typecheck`, `pnpm test` (`apps/web`: 34/34, `apps/api`: 28/28 — 62/62 total), and `pnpm build` (`AC-9`).
