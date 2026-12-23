# Feature Spec: Responsive Layout (Mobile & Tablet)

- **Status:** Implemented
- **Author:** KhoiVuong
- **Date:** 2026-12-23
- **GitHub Issue:** TBD (DevStash Project #8)

## 1. Problem & Goal

Today, DevStash's dashboard layout breaks on mobile (`< 768px`) and tablet (`768px–1023px`) viewports:

- `HomePage` (`apps/web/src/app/page.tsx`) renders three panes side by side unconditionally inside `flex h-screen overflow-hidden`:
  - `SnippetSidebar` has a fixed width of `w-56` (`224px`).
  - `SnippetList` has a fixed width of `w-80` (`320px`).
  - Together, the two left rails consume `544px` before `SnippetPreview` receives any width. On mobile (`375px–430px`) the panes crush and overflow horizontally; on portrait tablet (`768px`), `SnippetPreview` is squeezed to ~`224px`.
  - Using `h-screen` (`100vh`) causes bottom clipping behind mobile browser chrome (e.g., iOS Safari/Chrome address bars).
- `SnippetPreview` (`apps/web/src/components/SnippetPreview.tsx`) places the title and 5 action controls (`Open`, `Pin`, `Copy`, `Public/Private`, `Delete`) on a single non-wrapping horizontal row.
- `CreateSnippetModal` (`apps/web/src/components/CreateSnippetModal.tsx`) lays out `Language`, `Collection`, and `Tags` on a single horizontal flex row and lacks `max-h-[90dvh] overflow-y-auto`, making controls overflow horizontally and risking hidden submit buttons when the virtual keyboard opens.

**Goal:** Deliver a mobile-first, breakpoint-driven responsive layout across all views without altering desktop aesthetics or backend behavior:

| Breakpoint | Viewport | Layout |
| :--- | :--- | :--- |
| **Mobile** | `< 768px` | **1-pane Master → Detail** (`SnippetList` or `SnippetPreview` with a `← Back` button) + **Top Bar** (Sidebar Drawer toggle + `+ New`) + slide-over **Sidebar Drawer**. |
| **Tablet** | `md:` `768px–1023px` | **2-pane** (`SnippetList` + `SnippetPreview` side by side) + **Top Bar** toggle for the slide-over **Sidebar Drawer**. |
| **Desktop** | `lg:` `≥ 1024px` | **3-pane** (`SnippetSidebar` + `SnippetList` + `SnippetPreview`), unchanged visual layout with `min-w-0` / `shrink-0` overflow guards. |

## 2. Non-Goals (Out of Scope)

- No backend, API, Prisma schema, or database migration changes.
- No new product features (e.g., inline snippet editing, swipe/gesture navigation, bottom tab bar, or offline mode).
- No redesign of the desktop 3-pane visual hierarchy, color palette, typography, or design tokens.

## 3. Data Model Changes

None. This is a UI-only responsive refactor under `apps/web/`.

- **Migration / Rollback Impact:** None. Rollback is a pure frontend revert.

## 4. API Contract

None. All existing endpoints and `apps/web/src/lib/api.ts` contracts remain unchanged.

## 5. Acceptance Criteria

- **AC-1: Mobile 1-pane master-detail flow**
  - **Given** an authenticated user views the dashboard on a mobile viewport (`< 768px`, e.g., `375x812`)
  - **When** the dashboard initially loads
  - **Then** only `SnippetList` (with the mobile top bar) is displayed at full width with no horizontal page overflow
  - **When** the user selects a snippet from the list
  - **Then** the view switches to `SnippetPreview` at full width with a visible Back button (`← Back`)
  - **When** the user activates the Back button
  - **Then** the view returns to `SnippetList`.

- **AC-2: Mobile & Tablet slide-over Sidebar Drawer**
  - **Given** an authenticated user views the dashboard on a mobile (`< 768px`) or tablet (`768px–1023px`) viewport
  - **When** the user activates the menu/sidebar toggle button in the top bar
  - **Then** a slide-over drawer opens displaying `SnippetSidebar` (New Snippet CTA, Collections, Languages, Tags, and Logout footer) over a dimmed backdrop
  - **And** the drawer closes when the user clicks the backdrop, presses `Escape`, clicks the close button, or selects a collection, language, or tag filter.

- **AC-3: Tablet 2-pane layout**
  - **Given** an authenticated user views the dashboard on a tablet viewport (`768px–1023px`, e.g., `768x1024`)
  - **When** the dashboard renders
  - **Then** `SnippetList` and `SnippetPreview` are displayed side by side without the permanent sidebar rail occupying width
  - **And** the drawer toggle button remains accessible in the top bar to open `SnippetSidebar`.

- **AC-4: Desktop 3-pane preservation**
  - **Given** an authenticated user views the dashboard on a desktop viewport (`≥ 1024px`, e.g., `1440x900`)
  - **When** the dashboard renders
  - **Then** `SnippetSidebar`, `SnippetList`, and `SnippetPreview` are all displayed simultaneously as in the existing desktop experience
  - **And** panes include `min-w-0` / `shrink-0` overflow guards so long titles or wide code lines never push the page horizontally.

- **AC-5: `SnippetPreview` responsive header & action toolbar**
  - **Given** a snippet is displayed in `SnippetPreview` on a narrow viewport (`< 768px`, portrait tablet, or narrow desktop pane)
  - **When** the snippet has a long title, multiple tags, or long code lines
  - **Then** the header uses a container query (`@container` / `@[42rem]:flex-row`) so it stacks cleanly whenever the preview pane itself is narrow, and the action buttons (`Pin`, `Public/Private`, `Delete`) wrap onto multiple lines without horizontal page overflow
  - **And** `CodeBlock` keeps the single copy button (`Copy code block`) and long code lines scroll horizontally inside the `CodeBlock` container rather than overflowing the viewport.

- **AC-6: `CreateSnippetModal` responsive layout & viewport safety**
  - **Given** the user opens `CreateSnippetModal` on a mobile viewport (`< 768px`)
  - **When** the modal renders (including when viewport height is constrained, e.g., virtual keyboard open)
  - **Then** the `Language`, `Collection`, and `Tags` controls stack cleanly without horizontal overflow
  - **And** the modal card constrains height (`max-h-[90dvh] overflow-y-auto`) so the `Cancel` and `Save Snippet` buttons remain reachable.

- **AC-7: `CommandPalette`, `PublicShareView`, and `AuthForm` mobile polish**
  - **Given** a user visits the auth screen, command palette, or `/s/[shareId]` on a `375px` viewport (with `/snippets/[id]` removed in favor of the responsive `SnippetPreview` pane)
  - **When** the view renders
  - **Then** there is no horizontal page overflow, spacing and headings scale comfortably for narrow screens, and primary interactive controls remain easy to tap.

- **AC-8: Viewport height & hydration safety**
  - **Given** the dashboard shell renders during SSR and hydrates on the client
  - **When** switching across viewport sizes
  - **Then** the root dashboard shell uses `h-dvh` instead of `h-screen` to avoid mobile browser chrome clipping
  - **And** responsive pane visibility uses CSS breakpoints and client interaction state only, never reading `window.innerWidth` during render, so there are no hydration mismatches.

## 6. Edge Cases & Security

- **Deleting the active snippet on mobile:** Deleting the currently viewed snippet returns the user cleanly to `SnippetList` (or the empty state) instead of stranding them on an empty detail pane.
- **Selecting a snippet via `CommandPalette` on mobile:** Selecting a result closes the palette and switches the mobile view to `SnippetPreview` so the user immediately sees the chosen snippet.
- **Creating a snippet on mobile/tablet:** Submitting a new snippet closes the modal (and closes the drawer if opened from inside it) and shows the newly created snippet (switching to preview on mobile).
- **Security & invariants preserved:**
  - No `dangerouslySetInnerHTML` for user-provided snippet fields.
  - No `window`, `document`, or `localStorage` access during render (hydration-safe).
  - Double-submit / pending guards on create, pin, share, delete, and collection actions remain intact.
  - Authorization (`401`/`403`) and Zod validation boundaries are unaffected because no API code changes.

## 7. Test Plan

- [ ] Add/update Vitest + React Testing Library tests in `apps/web/tests/`:
  - Drawer opens via top bar toggle and closes via backdrop click, `Escape` key, close button, and selecting a collection/language/tag filter.
  - Mobile master-detail flow: selecting a snippet shows preview with Back button; clicking Back returns to list; deleting the selected snippet returns to list.
  - Selecting a snippet from `CommandPalette` reveals preview state on mobile.
  - `CreateSnippetModal` and `SnippetPreview` render cleanly with responsive classes and preserved pending/disabled states.
- [ ] Run verification checks: `pnpm typecheck`, `pnpm lint`, `pnpm test`.
- [ ] Manual viewport verification at `375x812` (mobile), `768x1024` (tablet), and `1440x900` (desktop) confirming zero horizontal overflow, reachable modal actions, scrollable `CodeBlock`, and clean drawer behavior.
