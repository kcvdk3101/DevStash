# Feature Spec: Syntax Highlighting & Command Palette (`Cmd+K`)

- **Status:** Implemented
- **Author:** Khoi Vuong
- **Date:** 2026-12-20
- **GitHub Issue:** [#46](https://github.com/kcvdk3101/DevStash/issues/46) (DevStash Project #8)

## 1. Problem & Goal

### Problem
- Code blocks across Dashboard Preview ([SnippetPreview.tsx](file:///Users/KhoiVuong/Projects/DevStash/apps/web/src/components/SnippetPreview.tsx)), Snippet Detail ([SnippetDetailView.tsx](file:///Users/KhoiVuong/Projects/DevStash/apps/web/src/components/SnippetDetailView.tsx)), and Public Share ([PublicShareView.tsx](file:///Users/KhoiVuong/Projects/DevStash/apps/web/src/components/PublicShareView.tsx)) all render through `<CodeBlockContent />` ([CodeBlock.tsx](file:///Users/KhoiVuong/Projects/DevStash/apps/web/src/components/ui/CodeBlock.tsx)) as unhighlighted plain monospace text, making multi-line code and runbook commands harder to scan.
- Jumping to or copying a snippet currently requires scrolling through the infinite list or clicking manually — there is no keyboard-first quick switcher that searches across all saved snippets.

### Goal
Deliver both developer-UX improvements together in a cohesive, frontend-only slice (`apps/web`):
- **Syntax Highlighting:** Add synchronous, pure-JSX syntax highlighting inside `CodeBlockContent` using `prism-react-renderer` (zero `dangerouslySetInnerHTML`), automatically upgrading Dashboard Preview, `/snippets/[id]`, and `/s/[shareId]` while keeping line numbers, hover row highlights, and Copy controls intact.
- **Command Palette (`Cmd/Ctrl + K`):** Add a keyboard-driven dialog accessible across authenticated routes (`/` and `/snippets/[id]`) that searches via the existing `api.listSnippets` gateway with debounce + `AbortSignal`, supports `ArrowUp`/`ArrowDown` navigation, `Enter` to select/open, and `Cmd/Ctrl + Enter` (or Copy button) to copy `snippet.content` directly.

## 2. Non-Goals (Out of Scope)
- Replacing the `<textarea>` in snippet creation/editing forms with a rich code editor (CodeMirror/Monaco).
- Light-mode themes or user-configurable syntax highlighting theme pickers (one dark theme aligned with `DESIGN.md` tokens).
- Any backend, Prisma schema, PostgreSQL migration, or `apps/api` endpoint changes.
- Activating `Cmd/Ctrl + K` when the user is unauthenticated or on the public share route (`/s/[shareId]`).
- Adding new `CommandPalette` actions unrelated to snippet lookup/copy (e.g., delete, share toggle, or account settings).

## 3. Data Model Changes
None (zero Prisma schema or PostgreSQL migration impact; strictly frontend changes under `apps/web/`).

- **Migration / Rollback Impact:** Not applicable — no database changes. Rollback is a clean revert of the `apps/web` commit/PR.

## 4. API Contract & Frontend Architecture

### API Contract
No new endpoints or payload changes. The Command Palette reuses the existing authenticated endpoint via `apps/web/src/lib/api.ts`:

| Method | Path | Auth | Request | Response |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/snippets` | Yes (`HttpOnly` cookie) | Query: `q?`, `limit?` (`AbortSignal` forwarded) | `200 { items: Snippet[], total: number, nextCursor?: string \| null, hasMore?: boolean }` |

### Frontend Architecture (`apps/web`)
1. **Syntax Highlighting (`apps/web/src/components/ui/CodeBlock.tsx` + language helper):**
   - Add optional `language?: string` prop to `CodeBlockContentProps` and pass `language={snippet.language}` from `SnippetPreview`, `SnippetDetailView`, and `PublicShareView`.
   - Use `prism-react-renderer` (`Highlight` component) with a curated dark token theme aligned to `DESIGN.md` (`#0a0a0a` / `#16181d` canvas contrast and `--color-tech-*` accents).
   - Render tokens strictly as React JSX `<span>` elements (no `dangerouslySetInnerHTML`), keeping line numbers in sync with `CodeBlockLine` height (`min-h-6 leading-6`).
   - Normalize common language aliases (`ts` → `typescript`, `js` → `javascript`, `sh`/`shell`/`zsh` → `bash`, `py` → `python`, `yml` → `yaml`, etc.); unknown or empty languages fall back cleanly to plain-text rendering without throwing.
2. **Command Palette (`useCommandPalette` hook + `CommandPalette` component):**
   - Put keyboard shortcut state, open/close state, debounced query (~250 ms), active index tracking, and quick-copy state inside a dedicated hook (`apps/web/src/hooks/useCommandPalette.ts`).
   - Query snippets through TanStack React Query (`snippetKeys.list({ q })` in [queryKeys.ts](file:///Users/KhoiVuong/Projects/DevStash/apps/web/src/lib/queryKeys.ts)) calling `api.listSnippets({ q, limit }, { signal })` only while the palette is open (`enabled: open`), reusing cached entries and cancelling stale requests via `AbortSignal`.
   - Mount `CommandPalette` in authenticated views:
     - Dashboard (`/` — [page.tsx](file:///Users/KhoiVuong/Projects/DevStash/apps/web/src/app/page.tsx)): `onSelectSnippet` selects the snippet in `SnippetPreview` (and handles snippets not yet loaded in the infinite list cleanly) and closes the palette.
     - Detail (`/snippets/[id]` — [snippets/[id]/page.tsx](file:///Users/KhoiVuong/Projects/DevStash/apps/web/src/app/snippets/%5Bid%5D/page.tsx)): `onSelectSnippet` navigates via Next.js App Router (`router.push(\`/snippets/${encodeURIComponent(snippet.id)}\`)`) and closes the palette.
   - Style strictly with `DESIGN.md` tokens (`bg-canvas-card`, `border-hairline`, `rounded-lg`, zero drop shadows, `rounded-full` action pills, `Geist Mono` keyboard hints).

## 5. Acceptance Criteria

- **AC-1 (Syntax Highlighting across all 3 views):**
  - **Given** a snippet with a supported `language` (such as `typescript`, `javascript`, `bash`, `python`, `sql`, or `json`)
  - **When** the user views the snippet in Dashboard Preview (`/`), Snippet Detail (`/snippets/[id]`), or Public Share (`/s/[shareId]`)
  - **Then** `CodeBlockContent` renders syntax-highlighted token `<span>` elements using pure JSX (no `dangerouslySetInnerHTML`)
  - **And** line numbers (`CodeBlockLine`) and the Copy button continue to work identically.

- **AC-2 (Safe fallback for unknown languages & XSS payloads):**
  - **Given** a snippet with an unknown/unsupported `language` (e.g., `customlang`) or `content` containing HTML/script markup such as `<script>alert(1)</script>`
  - **When** `CodeBlockContent` renders the snippet
  - **Then** the code renders safely as plain text with zero HTML/script execution
  - **And** no runtime error or console crash occurs.

- **AC-3 (Command Palette shortcut & route/auth scope):**
  - **Given** an authenticated user is on `/` or `/snippets/[id]`
  - **When** the user presses `Cmd+K` (macOS) or `Ctrl+K` (Windows/Linux)
  - **Then** the Command Palette dialog (`role="dialog"`, `aria-modal="true"`) opens and automatically focuses the search input
  - **And** pressing `Esc` or clicking the backdrop closes the palette
  - **And** when the user is unauthenticated or on `/s/[shareId]`, pressing `Cmd+K` / `Ctrl+K` does not open the palette.

- **AC-4 (Debounced live search & explicit async states):**
  - **Given** the Command Palette is open
  - **When** the user types a search query
  - **Then** the palette calls `api.listSnippets` with a ~250 ms debounce and forwards React Query's `AbortSignal` to cancel stale requests
  - **And** the UI explicitly renders Loading (while fetching), Empty (when no snippets match), and Error with a Retry button (when the API/network request fails).

- **AC-5 (Keyboard navigation & Enter selection):**
  - **Given** the Command Palette displays one or more snippet results
  - **When** the user presses `ArrowDown` / `ArrowUp` to move the active highlight and presses `Enter`
  - **Then** on `/` the highlighted snippet is selected in `SnippetPreview` and the palette closes
  - **And** on `/snippets/[id]` the app navigates to `/snippets/<selected-id>` and closes the palette.

- **AC-6 (Quick copy via `Cmd/Ctrl + Enter` or Copy button):**
  - **Given** a snippet is highlighted in the Command Palette
  - **When** the user presses `Cmd/Ctrl + Enter` or clicks the snippet's Copy button
  - **Then** `snippet.content` is copied to the clipboard via `useCopyToClipboard` and displays clear success feedback
  - **And** if the Clipboard API is unavailable or rejects, a clear error message is displayed instead of silently failing.

- **AC-7 (Verification & quality gate):**
  - **Given** implementation is complete on a dedicated feature branch
  - **When** running `pnpm lint && pnpm typecheck && pnpm test && pnpm build`
  - **Then** all checks pass without errors
  - **And** Vitest + React Testing Library tests cover `CodeBlockContent` (highlighting, alias/fallback, XSS safety) and `CommandPalette` (shortcut scope, debounced search, `ArrowUp`/`ArrowDown` + `Enter`, `Cmd/Ctrl + Enter` / Copy, Loading/Empty/Error+Retry states).

## 6. Edge Cases & Security
- **No XSS sinks:** Strictly no `dangerouslySetInnerHTML` in `CodeBlockContent` or `CommandPalette`; all user-provided fields (`title`, `language`, `content`, `tags`) render as React text nodes.
- **Hydration safety:** Register `keydown` listeners only inside `useEffect`; never access `window`, `document`, or `navigator` during render.
- **Stale request & rapid typing:** Debounce (~250 ms) + `AbortSignal` forwarded through `api.listSnippets` prevent out-of-order search results.
- **Clipboard unavailable / denied:** Reuse `useCopyToClipboard` so rejected clipboard writes surface a user-visible error message.
- **Session expiry (`401`):** If `api.listSnippets` returns `401` inside the palette, surface the error state cleanly (with Retry) rather than crashing or leaking stale data; existing logout `queryClient.clear()` wipes cached snippet lists.
- **Keyboard focus & accessibility:** Provide `role="dialog"`, `aria-modal="true"`, `aria-label` on dialog and input, `role="listbox"` / `role="option"` with `aria-selected`, prevent browser default on `Cmd/Ctrl + K` while active, and reset active index to `0` whenever the filtered result list changes.
- **Dashboard selection sync:** If a user picks a snippet from `Cmd+K` on `/` that is not yet loaded in the current paginated infinite list (e.g., beyond page 1 or filtered out by sidebar language/tag), ensure `SnippetPreview` still displays it reliably (for example, storing/hydrating the selected snippet object or fetching `snippetKeys.detail(id)`).
- **Bundle & render hygiene:** Keep syntax theme/language mapping in a small pure helper module under `apps/web/src/lib/` and ensure `CommandPalette` only mounts its query when open (`enabled: open`).
- **List keys:** Always use stable DB `snippet.id` as React list `key` (never array index) in `CommandPalette` results.

## 7. Test Plan
- [ ] `apps/web/tests/CodeBlock.test.tsx`: Test syntax token rendering for supported languages (`typescript`, `bash`, `sql`), alias normalization (`ts`, `sh`), unknown language plain-text fallback, preserved line numbers/copy action, and XSS payload (`<script>alert(1)</script>`) rendered as literal text without HTML injection.
- [ ] `apps/web/tests/CommandPalette.test.tsx`: Wrap with `renderWithQueryClient`; test `Cmd/Ctrl + K` open/focus, `Esc` and backdrop close, disabled behavior when `enabled={false}`, debounced `api.listSnippets` calls with `AbortSignal`, `ArrowDown`/`ArrowUp` wrapping + `Enter` selection callback, `Cmd/Ctrl + Enter` & Copy button success/error states, and Loading / Empty / Error + Retry states.
- [ ] Manual verification: Check Dashboard (`/`), Detail (`/snippets/[id]`), and Public Share (`/s/[shareId]`) visually against `DESIGN.md`, confirm `Cmd/Ctrl + K` works on `/` and `/snippets/[id]` and does NOT open when signed out or on `/s/[shareId]`.
- [ ] Run `pnpm lint && pnpm typecheck && pnpm test && pnpm build`.
