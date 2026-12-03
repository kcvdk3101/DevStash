# Feature Spec: Snippet Detail Page & Copy as Markdown

- **Status:** Implemented
- **Author:** Khoi Vuong
- **Date:** 2026-12-03

## 1. Problem & Goal
As an authenticated user, I want to open a dedicated snippet detail page (`/snippets/[id]`) powered by `GET /api/snippets/:id` so I can inspect a snippet's code, language, tags, and notes, and copy it directly as a Markdown fenced code block.

Success looks like:
- `api.getSnippet(id)` in `apps/web/src/lib/api.ts` fetches the snippet with `credentials: "include"`.
- A pure presentation component `SnippetDetailView` (`apps/web/src/components/SnippetDetailView.tsx`) cleanly renders **Loading**, **Empty**, **Error (with Retry)**, and **Loaded** states.
- A Next.js App Router page (`apps/web/src/app/snippets/[id]/page.tsx`) coordinates fetching and passes state/callbacks to `SnippetDetailView`.
- Clicking the **Copy as Markdown** button (using a custom inline SVG icon, no third-party icon library) copies:
  ````markdown
  ```<language>
  <content>
  ```
  ````
  and shows clear copied feedback.

## 2. Non-Goals (Out of Scope)
- Inline editing or deleting snippets from `/snippets/[id]` (covered by `PATCH`/`DELETE` on the main dashboard).
- Modifying the public share page (`/s/[shareId]`) or any backend API routes.
- Refactoring `apps/web/src/app/page.tsx` beyond what is strictly needed (if any link is added later, it belongs to its own step).

## 3. Data Model Changes
- None (consumes existing `Snippet` shape returned by `GET /api/snippets/:id`).

## 4. API Contract
Consumes the existing backend endpoint defined in `docs/specs/002-get-snippet-by-id.md`:

| Method | Path | Auth | Request | Response |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/snippets/:id` | Yes (`credentials: "include"` sends `devstash_token` cookie) | Path param: `id` | `200 { "snippet": Snippet }` or `{ "error": { "code", "message" } }` (`400`/`401`/`403`/`404`) |

## 5. Edge Cases & Security
- **Async UI States:**
  - **Loading:** Render a clear loading skeleton/indicator while fetching (`loading === true`).
  - **Error:** Display an error banner with the API error message (e.g., `401`, `403`, `404`, or network failure), a **Retry** button (`onRetry`), and a navigation link back to `/`.
  - **Empty:** If not loading, no error, and `snippet === null`, render a clean empty state with a link back to `/`.
- **Clipboard Resilience:** If `navigator.clipboard?.writeText` is unavailable or rejects (e.g., insecure context or denied permission), fail gracefully with a visible inline notice instead of an unhandled promise rejection.
- **XSS Safety:** Render `snippet.content`, `snippet.notes`, and `snippet.title` strictly as React text nodes inside `<pre><code>` / `<p>` — never use `dangerouslySetInnerHTML`.
- **No Third-Party Icons for Copy Button:** Use a lightweight inline `<svg>` for the copy/check icon on the Copy as Markdown button.

## 6. Test Plan
- [ ] Component tests (`apps/web/tests/snippet-detail.test.tsx` with Vitest + React Testing Library):
  - Renders loading state when `loading={true}`.
  - Renders empty state with back-to-home link when `snippet={null}` and no error.
  - Renders error banner with message and triggers `onRetry` when Retry button is clicked.
  - Renders snippet title, language, tags, code content, and notes when `snippet` is provided.
  - Clicking "Copy as Markdown" calls `navigator.clipboard.writeText` with ```` ```<language>\n<content>\n``` ```` and updates button feedback to "Copied".
- [ ] Automated verification:
  - `pnpm --filter @devstash/web typecheck`
  - `pnpm --filter @devstash/web test`
  - `pnpm --filter @devstash/web build`
