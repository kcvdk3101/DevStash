# Feature Spec: Edit & Duplicate Snippet UI + Expand to 18 Languages

- **Status:** Implemented
- **Author:** KhoiVuong
- **Date:** 2026-12-26
- **GitHub Issue:** [#58](https://github.com/kcvdk3101/DevStash/issues/58) (DevStash Project #8)

## 1. Problem & Goal

### Problem
- Today, DevStash users can create, view, pin, share, move between collections, and delete snippets, but cannot **edit** a snippet's core fields (`title`, `language`, `content`, `notes`, `tags`, `collectionId`) together through a form or **duplicate** an existing snippet as a starting template—even though the backend already exposes `PATCH /api/snippets/:id` and `POST /api/snippets` (`apps/api/src/routes/snippets.ts`, `apps/api/src/services/snippets.ts`) and the frontend API gateway already provides `api.updateSnippet` and `api.createSnippet` (`apps/web/src/lib/api.ts`).
- `LANGUAGES` in `apps/web/src/lib/snippets.ts` is limited to 5 languages (`typescript`, `python`, `bash`, `sql`, `json`), even though backend Zod validation (`apps/api/src/schemas/snippets.ts`) already accepts any normalized language string up to 40 characters and `prism-react-renderer` bundles many more grammars out of the box.
- `SnippetSidebar` (`apps/web/src/components/SnippetSidebar.tsx`) renders all languages vertically without collapsing; expanding to 18 languages without a collapse toggle would push the `Tags` filter far down the sidebar.
- `apps/api/prisma/seed.ts` only seeds demo snippets across those 5 languages.

### Goal
Deliver a cohesive UX upgrade across `apps/web` and `apps/api/prisma/seed.ts`:
1. **Rename & Generalize Modal (`CreateSnippetModal` → `SnippetFormModal`):** Replace `apps/web/src/components/CreateSnippetModal.tsx` with `apps/web/src/components/SnippetFormModal.tsx` driven by a single discriminated union mode:
   - `{ mode: "create" }` — empty form (pre-selecting `defaultCollectionId` when filtered to a collection), heading `"New Snippet"`, CTA `"Save Snippet"`.
   - `{ mode: "edit"; snippet: Snippet }` — pre-filled with the selected snippet's fields, heading `"Edit Snippet"`, CTA `"Save Changes"`, submits `PATCH /api/snippets/:id`.
   - `{ mode: "duplicate"; snippet: Snippet }` — pre-filled from the selected snippet with `title: "<Original Title> (Copy)"` (safely clamped to `<= 160` characters), heading `"Duplicate Snippet"`, CTA `"Save Copy"`, submits `POST /api/snippets` with `isPublic: false` and `isPinned: false`.
2. **Edit & Duplicate Actions in `SnippetPreview`:** Add `Edit` and `Duplicate` toolbar actions in `apps/web/src/components/SnippetPreview.tsx`, wired through `apps/web/src/hooks/useSnippets.ts` (adding an `updateSnippet` mutation alongside existing `createSnippet`) and `apps/web/src/hooks/useDashboardLayout.ts`.
3. **Expand to 18 Curated Languages:**
   - Update `LANGUAGES` in `apps/web/src/lib/snippets.ts` to 18 developer & DevOps languages:
     `typescript`, `javascript`, `tsx`, `python`, `go`, `rust`, `java`, `csharp`, `cpp`, `bash`, `sql`, `json`, `yaml`, `dockerfile`, `graphql`, `html`, `css`, `markdown`
   - Register lightweight, linear-time Prism grammars for `java`, `csharp`, and `dockerfile` plus common aliases (`cs`/`c#` → `csharp`, `docker` → `dockerfile`, `c++` → `cpp`) in `apps/web/src/lib/syntax.ts` (the remaining 15 languages are bundled by `prism-react-renderer` or already registered for `bash`).
   - Map curated badge/dot tones for all 18 languages in `apps/web/src/lib/techColors.ts`.
   - Add collapsible presentation (`LANGUAGES_COLLAPSED_LIMIT = 8`, `"Show all (18)"` / `"Show less"`, keeping an active `langFilter` visible even when collapsed) in `apps/web/src/components/SnippetSidebar.tsx`.
4. **Seed Snippets Across All 18 Languages:** Extend `apps/api/prisma/seed.ts` with 1–2 practical snippets per language across all 18 languages (idempotent by `title`, with optional `SEED_USER_EMAIL` env override defaulting to `dev@devstash.local`).

## 2. Non-Goals (Out of Scope)

- No Prisma schema changes, SQL migrations, or new Express routes/endpoints (`PATCH /api/snippets/:id` and `POST /api/snippets` already cover all required fields).
- No inline editing directly inside `SnippetPreview` (all Create, Edit, and Duplicate workflows use `SnippetFormModal`).
- No 1-click silent duplication bypassing the pre-filled modal.
- No snippet version history, diff viewer, or collaborative editing.

## 3. Data Model Changes

None. `Snippet.language` in `apps/api/prisma/schema.prisma` is already `String`, and `apps/api/src/schemas/snippets.ts` validates `language: z.string().trim().min(1).max(40)`.

- **Seed Data Update Only:** `apps/api/prisma/seed.ts` expands `SeedSnippet["language"]` to cover all 18 languages and adds 1–2 practical snippets per language while keeping idempotent title deduplication (`existingTitles`) and supporting optional `SEED_USER_EMAIL` (defaulting to `dev@devstash.local`).
- **Migration / Rollback Impact:** Zero database schema migration; rollback is a pure code revert (and optional cleanup of seeded demo rows if desired).

## 4. API Contract

No new endpoints or backend contract changes. The UI consumes existing authenticated endpoints via `apps/web/src/lib/api.ts`:

| Method | Path | Auth | Request | Response |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/snippets` | Yes (cookie JWT) | `{ title, language, content, notes?, tags?, isPublic?, isPinned?, collectionId? }` | `201 { snippet }` |
| `PATCH` | `/api/snippets/:id` | Yes (cookie JWT) | `Partial<{ title, language, content, notes, tags, isPublic, isPinned, collectionId }>` | `200 { snippet }` |

**Error Codes (unchanged, emitted by `AppError` / `errorHandler`):**
- `400 VALIDATION_ERROR`: invalid body fields (e.g., empty `title`/`content`, `title > 160` chars, `language > 40` chars, `notes > 5000` chars, `> 12` tags, or invalid `collectionId`).
- `401 UNAUTHORIZED`: missing or expired session cookie.
- `403 FORBIDDEN`: authenticated user does not own the target snippet or target collection.
- `404 NOT_FOUND`: target snippet or target collection does not exist.

## 5. Acceptance Criteria

- **AC-1: Generalized `SnippetFormModal` for Create mode**
  - **Given** an authenticated user is on the dashboard
  - **When** the user triggers `+ New Snippet`
  - **Then** `SnippetFormModal` (replacing `CreateSnippetModal`) opens in `create` mode with heading `"New Snippet"`, submit CTA `"Save Snippet"`, empty fields, and `defaultCollectionId` pre-selected when an active collection filter is set
  - **And** submitting calls `POST /api/snippets`, resets the form, closes the modal, and selects the newly created snippet
  - **And** cancelling via `Cancel`, close button, backdrop click, or `Escape` closes the modal when not saving.

- **AC-2: Edit Snippet modal flow & React Query cache synchronization**
  - **Given** an authenticated user selects an owned snippet in `SnippetPreview`
  - **When** the user clicks `Edit`
  - **Then** `SnippetFormModal` opens in `edit` mode with heading `"Edit Snippet"`, submit CTA `"Save Changes"`, and fields pre-filled with the snippet's `title`, `language`, `collectionId`, comma-joined `tags`, `content`, and `notes`
  - **When** the user modifies fields and submits
  - **Then** `PATCH /api/snippets/:id` is called with the edited fields while preserving `isPublic`, `isPinned`, and `shareId`
  - **And** React Query caches (`snippetKeys.lists()` re-sorted by `isPinned` desc then `updatedAt` desc, `snippetKeys.detail(id)`, `snippetKeys.palettes()`, `collectionKeys.lists()`, and `snippetKeys.public(shareId)` when shared) are updated/invalidated so `SnippetPreview` and the sidebar reflect changes immediately.

- **AC-3: Legacy/custom language preservation in Edit & Duplicate**
  - **Given** an existing snippet has a `language` value outside the 18 standard `LANGUAGES` (e.g. `perl` or `toml`)
  - **When** the user opens that snippet in `edit` or `duplicate` mode
  - **Then** the language `<select>` dynamically includes that legacy `language` as an `<option>` and pre-selects it
  - **And** submitting without changing the language preserves that original value rather than silently overwriting it to `typescript`.

- **AC-4: Duplicate Snippet pre-filled modal flow & safe defaults**
  - **Given** an authenticated user selects an owned snippet in `SnippetPreview`
  - **When** the user clicks `Duplicate`
  - **Then** `SnippetFormModal` opens in `duplicate` mode with heading `"Duplicate Snippet"`, submit CTA `"Save Copy"`, pre-filled with the source snippet's `language`, `collectionId`, comma-joined `tags`, `content`, `notes`, and `title` set to `"<Original Title> (Copy)"` safely clamped to at most `160` characters
  - **When** the user submits (with or without edits)
  - **Then** `POST /api/snippets` creates a new snippet with `isPublic: false` and `isPinned: false`, closes the modal, and selects the newly created copy in `SnippetPreview`.

- **AC-5: Pending, double-submit, and error handling guards**
  - **Given** a create, edit, duplicate, or delete mutation is in-flight
  - **When** the user attempts to resubmit, close the modal mid-save, or activate conflicting toolbar actions (`Edit`, `Duplicate`, `Pin`, `Share`, `Delete`, `Collection`) in `SnippetPreview`
  - **Then** submit/close controls in the modal and conflicting toolbar controls in `SnippetPreview` are disabled until the request settles
  - **And** if the API returns a validation or network error, the modal displays the error message in `role="alert"` without closing or discarding user-entered form state.

- **AC-6: Expand `LANGUAGES` to 18 languages with syntax highlighting & tech colors**
  - **Given** the 18 supported languages (`typescript`, `javascript`, `tsx`, `python`, `go`, `rust`, `java`, `csharp`, `cpp`, `bash`, `sql`, `json`, `yaml`, `dockerfile`, `graphql`, `html`, `css`, `markdown`)
  - **When** rendered in `SnippetFormModal`, `SnippetList`, `SnippetPreview` (`CodeBlock`), `CommandPalette`, or `/s/[shareId]`
  - **Then** `normalizeSyntaxLanguage` resolves every one of the 18 languages (plus common aliases such as `cs`/`c#`, `docker`, `c++`) to a valid Prism grammar—using lightweight linear-time non-backtracking grammars for `java`, `csharp`, and `dockerfile`
  - **And** `getTechColor` returns a curated badge/dot tone for every language in the list.

- **AC-7: Collapsible Sidebar Languages filter**
  - **Given** `SnippetSidebar` renders the 18 languages
  - **When** the Languages section is in its default collapsed state
  - **Then** it renders `"All"`, the first 8 languages, any currently active `langFilter` even if it falls outside the first 8, and a `"Show all (18)"` toggle button
  - **When** the user clicks `"Show all (18)"`
  - **Then** all 18 languages are displayed and the toggle button updates to `"Show less"`.

- **AC-8: Idempotent seed snippets across all 18 languages**
  - **Given** `apps/api/prisma/seed.ts`
  - **When** `pnpm db:seed` runs
  - **Then** 1–2 practical new snippets per language across all 18 languages are inserted without duplicating existing snippet titles
  - **And** the target user defaults to `dev@devstash.local` while optionally honoring `SEED_USER_EMAIL` when provided.

- **AC-9: Responsive layout & security invariants**
  - **Given** the dashboard and `SnippetFormModal` render across mobile (`375px`), tablet (`768px`), and desktop (`1440px`) viewports
  - **When** users open Edit/Duplicate modals, browse the collapsible sidebar, or inspect highlighted snippets
  - **Then** there is zero horizontal page overflow, modal actions remain reachable (`max-h-[90dvh] overflow-y-auto`), no `dangerouslySetInnerHTML` is used on user-provided snippet fields, and no browser globals (`window`, `document`, `localStorage`) are read during render.

## 6. Edge Cases & Security

- **Duplicate title length clamp (`160` char Zod boundary):** `createSnippetSchema` enforces `title.trim().max(160)`. When building `"<Title> (Copy)"`, clamp the trimmed base title to `160 - " (Copy)".length = 153` characters before appending `" (Copy)"` (e.g., `buildDuplicateTitle(title)` helper in `apps/web/src/lib/snippets.ts`).
- **Collection count & filtered list sync on Edit:** If a user edits a snippet and changes its `collectionId`, `language`, `tags`, or `title`, the snippet might enter or leave the currently filtered list or change collection counts. Always invalidate `snippetKeys.lists()`, `snippetKeys.palettes()`, `snippetKeys.detail(updated.id)`, and `collectionKeys.lists()` alongside optimistic/immediate cache replacement.
- **Public share cache sync on Edit:** If an edited snippet has `shareId`, also invalidate `snippetKeys.public(shareId)` so `/s/[shareId]` does not serve stale content.
- **Modal mode / snippet switch reset:** Switching from `create` to `edit` or from snippet A to snippet B (or reopening after an error) must cleanly reinitialize form fields and clear `formError`.
- **ReDoS & XSS safety:**
  - All custom Prism token patterns added in `apps/web/src/lib/syntax.ts` (`java`, `csharp`, `dockerfile`) must use linear-time, non-nested quantifiers to prevent catastrophic backtracking on untrusted code input.
  - All user-provided snippet fields (`title`, `content`, `notes`, `tags`, `language`) continue to render as plain React text (never `dangerouslySetInnerHTML`).
- **Authorization & allowlist boundaries:** Backend `PATCH /api/snippets/:id` and `POST /api/snippets` already enforce `requireAuth` (`req.user!.userId`), ownership checks (`404`/`403`), and explicit Zod field allowlists.

## 7. Test Plan

- [ ] Add/update Vitest + React Testing Library tests in `apps/web/tests/`:
  - `SnippetFormModal` tests (replacing `CreateSnippetModal` tests): create mode, edit mode pre-fill + `PATCH` submission, duplicate mode pre-fill + `160`-char title clamp + `isPublic: false` / `isPinned: false`, legacy/custom language preservation, pending/double-submit disablement, and API error alert retention.
  - `SnippetPreview` tests: `Edit` and `Duplicate` button triggers and disabled states during pending mutations.
  - `SnippetSidebar` tests: 18 languages collapsed to 8 by default, active language outside top 8 stays visible when collapsed, `"Show all (18)"` / `"Show less"` toggle.
  - `syntax.ts` & `techColors.ts` unit tests: verify `normalizeSyntaxLanguage` resolves all 18 languages + aliases (`cs`, `c#`, `docker`, `c++`) to active Prism grammars and `getTechColor` maps every language.
  - Dashboard / `useSnippets` integration tests covering edit and duplicate flows end-to-end.
- [ ] Run verification suite:
  - `pnpm lint`
  - `pnpm typecheck`
  - `pnpm test`
  - `pnpm build`
  - `pnpm db:seed` (and verify idempotency on a second run)
- [ ] Manual viewport & UI smoke check (`375px`, `768px`, `1440px`) verifying Edit, Duplicate, 18-language syntax highlighting, and collapsible Sidebar Languages.
