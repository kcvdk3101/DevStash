# DevStash Frontend Rules (`apps/web`)

Stack: Next.js 15 App Router (`src/app/`) + React 19 + TypeScript (strict, no `any`) + Tailwind CSS + Axios + TanStack React Query.

## Architecture & API Gateway
- **Thin pages:** Keep `src/app/**/page.tsx` concise (~150 lines max, layout & composition only). Default to Server Components and push `"use client"` down to interactive leaves.
- **Separation of concerns:** Put stateful workflows/effects in custom hooks (`src/hooks/use*.ts`), pure helpers and query keys in `src/lib/`, and focused single-purpose UI in `src/components/`.
- **Single API gateway:** Never call `fetch()` or `axios` directly in components or hooks. Extend `api` in `src/lib/api.ts` using the shared Axios instance `httpClient` (`withCredentials: true`, `timeout`, `adapter: "fetch"`, `204` handling, `ApiError` response unwrapping, and `signal?: AbortSignal` forwarding on `GET` helpers), and always wrap dynamic path params with `encodeURIComponent(...)`.
- **Server state & caching:** Wrap client trees with `QueryProvider` (`src/components/QueryProvider.tsx`) in `src/app/layout.tsx`, define typed query keys in `src/lib/queryKeys.ts`, pass React Query's `signal` to `api.*` `GET` helpers, and clear cached session data (`queryClient.clear()`) on logout.

## Security & Hydration Invariants
- **No XSS sinks:** Never use `dangerouslySetInnerHTML` for user-provided snippet fields (`title`, `content`, `notes`, `tags`); render untrusted strings as text.
- **No double-submit:** Disable create, edit, delete, and pin action buttons while their request is pending to prevent duplicate records and race conditions.
- **Hydration safety:** Never access `window`, `document`, or `localStorage` during component render; restrict browser APIs to `useEffect` or event handlers.

## UX States & Render Performance
- **Explicit async states:** Every data view must handle Loading (skeleton/indicator), Empty (clear CTA), and Error (message + Retry).
- **Render performance:** Colocate input/form state inside child components to avoid re-rendering lists; derive filtered/sorted values during render instead of `useEffect` + `setState`; debounce search requests (~250 ms) and ignore stale responses; always use stable DB `id` as list `key` (never array index).
- **Key-driven form reset & legacy `<select>` options:** Reset multi-mode or multi-record modals/forms by conditionally mounting an inner form body with `key` (per mode + entity/version) instead of mutating `ref.current` during render or syncing draft fields in `useEffect`. When pre-filling a `<select>` from persisted data, include the initial value alongside current value in the options list so non-standard/legacy values never vanish mid-edit.
- **Selection retention across filtered/paginated mutations:** When a create or duplicate mutation selects the newly created entity, store it in a selection override snapshot (e.g. `setSelectedOverride(created)`) instead of clearing it, so active filters or cursor pagination bounds do not snap selection back to `items[0]`.

## Verification & Skills
- Add Vitest + React Testing Library tests in `apps/web/tests/` (wrapping query-powered components with `renderWithQueryClient` from `tests/test-utils.tsx` and relying on `tests/setup.ts` for Axios `fetch` adapter compatibility) covering happy path, empty, and error/retry states, cleaning up with `cleanup()` and `vi.unstubAllGlobals()` in `afterEach`.
- Load the **`react-feature`** skill whenever building or refactoring UI under `apps/web`.
