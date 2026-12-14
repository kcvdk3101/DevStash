# Web Architecture & Performance

## 1. Avoid god components
Symptom: one file holds fetching, many `useState`s, handlers, derived data, and large JSX
(for example `apps/web/src/app/page.tsx`, 500+ lines).

Split by responsibility:
| Concern | Where |
| :--- | :--- |
| Route composition / layout | `src/app/**/page.tsx` (thin) |
| API calls, Axios client & types | `src/lib/api.ts` |
| Query key factories | `src/lib/queryKeys.ts` |
| Server state, queries & mutations | `src/hooks/use*.ts` |
| Pure helpers (filter, format, sort) | `src/lib/*.ts` (unit-testable without React) |
| Presentational UI | `src/components/*.tsx` (props in, JSX out) |

Rules of thumb: a component over ~200 lines, over ~5 `useState`, or mixing `fetch` with JSX should be split.
Refactor in small slices and keep tests green after each move.

## 2. Render performance
- **Colocate state**: keep form/input state inside the form component so typing does not re-render the
  whole snippet list.
- **Derive, don't sync**: compute filtered/sorted lists during render (or `useMemo` if measured expensive)
  instead of `useEffect` + `setState` copies.
- **Server vs client**: default to Server Components; add `"use client"` only to interactive leaves.
- **Debounce / cancel** search and filter requests (debounce input ~250 ms and forward React Query's `signal` into `api.*` Axios requests so superseded queries abort in flight).
- **Stable props**: avoid creating new objects/arrays/functions inline for memoized heavy children;
  use `useCallback`/`React.memo` only where profiling shows a benefit.
- **Keys**: use DB `id`, never index.
- **Lists/assets**: paginate long lists, lazy-load heavy components (`next/dynamic`), use `next/image`.

## 3. Data layer
`httpClient` and `request<T>()` in `src/lib/api.ts` use Axios (`withCredentials: true`, `timeout`, `adapter: "fetch"`) with `204` handling, `signal?: AbortSignal` forwarding on `GET` helpers, and a response interceptor that unwraps `{ error: { code, message } }` into `ApiError`. Add new endpoints to the `api` object and register query keys in `src/lib/queryKeys.ts`; do not call `fetch` or `axios` elsewhere. Encode path params with `encodeURIComponent`.

## 4. Required UI states
Loading (skeleton/indicator), Empty (clear call to action), Error (message + Retry button).

## 5. Testing
Vitest + React Testing Library; wrap query-powered UI with `renderWithQueryClient` (`apps/web/tests/test-utils.tsx`) and stub `fetch` returning `new Response(...)` (`apps/web/tests/setup.ts` unsets `Request` so Axios's `fetch` adapter invokes `globalThis.fetch(url, init)` cleanly; see `apps/web/tests/pin-snippets.test.tsx`).
Test hooks' pure logic separately from components where possible.
