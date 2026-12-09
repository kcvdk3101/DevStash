# DevStash Frontend Rules (`apps/web`)

Stack: Next.js 15 App Router (`src/app/`) + React 19 + TypeScript (strict, no `any`) + Tailwind CSS.

## Architecture & API Gateway
- **Thin pages:** Keep `src/app/**/page.tsx` concise (~150 lines max, layout & composition only). Default to Server Components and push `"use client"` down to interactive leaves.
- **Separation of concerns:** Put stateful workflows/effects in custom hooks (`src/hooks/use*.ts`), pure helpers in `src/lib/`, and focused single-purpose UI in `src/components/`.
- **Single API gateway:** Never call `fetch()` directly in components or hooks. Extend `api` in `src/lib/api.ts` using `request<T>()` (which handles `credentials: "include"`, `204`, and error unwrapping), and always wrap dynamic path params with `encodeURIComponent(...)`.

## Security & Hydration Invariants
- **No XSS sinks:** Never use `dangerouslySetInnerHTML` for user-provided snippet fields (`title`, `content`, `notes`, `tags`); render untrusted strings as text.
- **No double-submit:** Disable create, edit, delete, and pin action buttons while their request is pending to prevent duplicate records and race conditions.
- **Hydration safety:** Never access `window`, `document`, or `localStorage` during component render; restrict browser APIs to `useEffect` or event handlers.

## UX States & Render Performance
- **Explicit async states:** Every data view must handle Loading (skeleton/indicator), Empty (clear CTA), and Error (message + Retry).
- **Render performance:** Colocate input/form state inside child components to avoid re-rendering lists; derive filtered/sorted values during render instead of `useEffect` + `setState`; debounce search requests (~250 ms) and ignore stale responses; always use stable DB `id` as list `key` (never array index).

## Verification & Skills
- Add Vitest + React Testing Library tests in `apps/web/tests/` covering happy path, empty, and error/retry states, cleaning up with `cleanup()` and `vi.unstubAllGlobals()` in `afterEach`.
- Load the **`react-feature`** skill whenever building or refactoring UI under `apps/web`.
