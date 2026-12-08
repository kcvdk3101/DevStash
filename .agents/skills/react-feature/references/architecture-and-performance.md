# Web Architecture & Performance

## 1. Avoid god components
Symptom: one file holds fetching, many `useState`s, handlers, derived data, and large JSX
(for example `apps/web/src/app/page.tsx`, 500+ lines).

Split by responsibility:
| Concern | Where |
| :--- | :--- |
| Route composition / layout | `src/app/**/page.tsx` (thin) |
| API calls and types | `src/lib/api.ts` |
| State, effects, async workflows | `src/hooks/use*.ts` |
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
- **Debounce / cancel** search and filter requests (debounce input ~250 ms, ignore stale responses with
  an `AbortController` or request counter).
- **Stable props**: avoid creating new objects/arrays/functions inline for memoized heavy children;
  use `useCallback`/`React.memo` only where profiling shows a benefit.
- **Keys**: use DB `id`, never index.
- **Lists/assets**: paginate long lists, lazy-load heavy components (`next/dynamic`), use `next/image`.

## 3. Data layer
`request<T>()` in `src/lib/api.ts` already applies `credentials: "include"`, JSON headers, `204` handling,
and error-message unwrapping. Add new endpoints to the `api` object; do not call `fetch` elsewhere.
Encode path params with `encodeURIComponent`.

## 4. Required UI states
Loading (skeleton/indicator), Empty (clear call to action), Error (message + Retry button).

## 5. Testing
Vitest + React Testing Library; stub `fetch` (see `apps/web/tests/pin-snippets.test.tsx`).
Test hooks' pure logic separately from components where possible.
