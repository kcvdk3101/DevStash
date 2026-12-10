# Feature Spec: Frontend Web Refactor (Thin Pages, Hooks, Components & UX Guards)

- **Status:** Implemented
- **Author:** Khoi Vuong
- **Date:** 2026-12-10
- **GitHub Issue:** #26 (DevStash Project #8)

## 1. Problem & Goal
- `apps/web/src/app/page.tsx` (545 lines) mixes session restoration, auth form state, snippet fetching/filtering, detail actions, and create-modal form state (~20 `useState` hooks) inside a single Client Component, exceeding the ~150-line thin-page guideline in `apps/web/AGENTS.md`.
- Typing in auth or create-modal inputs re-renders the entire dashboard, `query` searches fire immediately on every keystroke without debouncing or stale-response cancellation, `loadSnippets()` swallows/omits error UI + Retry, and several mutation buttons (`Sign In`/`Create Account`, `Save Snippet`, `Public/Private`, `Delete`) lack pending/disabled double-submit guards.
- `apps/web/src/lib/api.ts` omits `encodeURIComponent(...)` on dynamic path parameters in `updateSnippet`, `deleteSnippet`, and `getPublicSnippet`.
- `apps/web/src/app/s/[shareId]/page.tsx` (73 lines) lacks a `Retry` control on load failure, stale-response protection (`requestIdRef`), and `setTimeout` cleanup on unmount for the Copy action.

**Goal:** Align `apps/web` with `apps/web/AGENTS.md` and `react-feature` by decomposing `page.tsx` into a thin composition page backed by `src/lib/snippets.ts`, `src/hooks/useAuth.ts`, `src/hooks/useSnippets.ts`, and focused components under `src/components/`, while hardening `src/lib/api.ts` path encoding and `/s/[shareId]` async states/cleanups.

## 2. Non-Goals (Out of Scope)
- Any changes to `apps/api` or Prisma schema/database models.
- Any changes to `apps/web/src/app/snippets/[id]/page.tsx` or `apps/web/src/components/SnippetDetailView.tsx` (already follow hooks/components/Error+Retry patterns).
- Visual redesign, pagination UI changes, or new snippet features (e.g., edit modal, syntax highlighting).

## 3. Data Model Changes
None (frontend-only refactor; zero Prisma or database migration impact).

## 4. API Contract
No backend endpoint or JSON payload changes. Client-side gateway updates in `apps/web/src/lib/api.ts`:

| Method | Path / Client Helper | Auth | Request / Encoding | Response |
| :--- | :--- | :--- | :--- | :--- |
| `PATCH` | `api.updateSnippet(id, body)` | Cookie | `/api/snippets/${encodeURIComponent(id)}` | `{ snippet: Snippet }` |
| `DELETE` | `api.deleteSnippet(id)` | Cookie | `/api/snippets/${encodeURIComponent(id)}` | `void` (`204`) |
| `GET` | `api.getPublicSnippet(shareId)` | No | `/api/public/${encodeURIComponent(shareId)}` | `{ snippet: Snippet }` |

All other `api.*` methods (`me`, `login`, `register`, `logout`, `listSnippets`, `getSnippet`, `createSnippet`) keep their exact request/response signatures.

## 5. Acceptance Criteria
- **AC-1 (Thin Dashboard Page & Layering):** `apps/web/src/app/page.tsx` is `<= 150` lines (layout & composition only), delegating pure helpers to `apps/web/src/lib/snippets.ts`, auth workflow to `apps/web/src/hooks/useAuth.ts`, snippet list/mutation state to `apps/web/src/hooks/useSnippets.ts`, and UI sections to focused single-purpose components (`AuthForm.tsx`, `SnippetSidebar.tsx`, `SnippetList.tsx`, `SnippetPreview.tsx`, `CreateSnippetModal.tsx`) in `apps/web/src/components/`.
- **AC-2 (Colocated Form State & Render Performance):** Auth inputs (`email`, `name`, `password`, `authMode`) are colocated inside `AuthForm.tsx` and new-snippet inputs (`title`, `language`, `tags`, `content`, `notes`) are colocated inside `CreateSnippetModal.tsx`; derived values (`allTags`, `selected`) are computed without redundant `useEffect` + `setState`; list items use stable DB `id` (or unique tag/language strings) as keys.
- **AC-3 (Debounced Search & Stale-Response Guard):** Dashboard search (`query`) debounces `api.listSnippets` requests (~250 ms) instead of calling the API on every keystroke, and both `useSnippets` and `/s/[shareId]/page.tsx` discard out-of-order stale responses via a request sequence guard (`requestIdRef`).
- **AC-4 (Explicit Loading, Empty & Error + Retry States):** `SnippetList.tsx` and `apps/web/src/app/s/[shareId]/page.tsx` explicitly render Loading, Empty (with clear CTA on dashboard), and Error (with a functional **Retry** button) states; failed mutations (`togglePin`, `toggleShare`, `deleteSnippet`) surface an accessible error banner (`role="alert"`) instead of failing silently or triggering unhandled rejections.
- **AC-5 (Double-Submit Guards & Copy Timer Cleanup):** Submit and mutation buttons (`Sign In`/`Create Account`, `Save Snippet`, `Pin`/`Pinned`, `Public`/`Private`, `Delete`) are disabled while their request is pending; Copy actions in `SnippetPreview.tsx` and `s/[shareId]/page.tsx` guard `navigator.clipboard?.writeText`, report clipboard errors if unavailable/rejected, and clear active `setTimeout` timers on unmount.
- **AC-6 (`api.ts` Path Encoding & Security/Hydration Invariants):** `updateSnippet`, `deleteSnippet`, and `getPublicSnippet` in `apps/web/src/lib/api.ts` wrap dynamic path parameters with `encodeURIComponent(...)`; zero direct `fetch()` calls exist in components or hooks; zero `dangerouslySetInnerHTML` XSS sinks; zero render-time `window`, `document`, or `localStorage` access.
- **AC-7 (Test Coverage):** Existing `apps/web/tests/` suites remain green (`pin-snippets.test.tsx`, `snippet-detail.test.tsx`, `api-proxy-config.test.ts`, `smoke.test.tsx`) and new Vitest + RTL tests cover `api.ts` `encodeURIComponent`, dashboard error/retry/empty/debounce/double-submit flows, and `/s/[shareId]` error/retry.
- **AC-8 (Quality Gates):** `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build` pass across the workspace with zero errors and no `any`.

## 6. Edge Cases & Security
- **Backward-Compatible Test & Accessibility Contracts:** Preserve existing accessible labels/roles relied upon by UI tests (`aria-label="Pinned"`, `Pin` / `Pinned` button, `New Snippet` CTA, `Delete snippet` title/button, `Public` / `Private`, `Copy` / `Copied`, `role="alert"` error banners).
- **Debounce Cleanup & Initial Load:** Initial dashboard load and language/tag filter clicks trigger without unnecessary lag while rapid `query` typing coalesces over ~250 ms; unmount cleans up any pending debounce timer and increments `requestIdRef`.
- **Modal Reset & Pending Guards:** On failed `createSnippet`, `CreateSnippetModal` remains open and displays the error so user input is preserved; on success, inputs reset and modal closes. Logout resets user and snippet state cleanly.
- **Clipboard & Hydration Safety:** Guard `navigator.clipboard?.writeText` inside event handlers only; clear `setTimeout` refs on unmount. Never render untrusted snippet fields via `dangerouslySetInnerHTML`.

## 7. Test Plan
- [x] Unit tests for `api.ts` path encoding (`updateSnippet`, `deleteSnippet`, `getPublicSnippet`) and pure helpers in `src/lib/snippets.ts` (`apps/web/tests/snippets-utils.test.ts` — 3/3 passed).
- [x] Vitest + RTL tests covering dashboard Loading, Empty (+ CTA), Error (+ Retry), ~250 ms debounced search + stale-response ordering, pending/disabled double-submit guards, error preservation, `Escape` close, `Clear filters`, `actionError` clear on switch, and logout alert (`apps/web/tests/dashboard-refactor.test.tsx` — 7/7 passed).
- [x] Vitest + RTL tests covering `/s/[shareId]/page.tsx` Loading, Error (+ Retry), Copy feedback/fallback, and stale-response cancellation (`apps/web/tests/public-share.test.tsx` — 3/3 passed).
- [x] Existing suites pass (`pin-snippets.test.tsx` 4, `snippet-detail.test.tsx` 7, `api-proxy-config.test.ts` 4, `smoke.test.tsx` 1) with `cleanup()` and `vi.unstubAllGlobals()` in `afterEach`.
- [x] Full workspace verification: `pnpm lint`, `pnpm typecheck`, `pnpm build`, and `pnpm test` (`apps/web`: 7/7 files, 29/29 tests; `apps/api`: 4/4 files, 28/28 tests — 57/57 total).
