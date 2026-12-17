# Feature Spec: Design System Refresh (`DESIGN.md` Adoption)

- **Status:** Implemented
- **Author:** Khoi Vuong
- **Date:** 2026-12-17
- **GitHub Issue:** [#44](https://github.com/kcvdk3101/DevStash/issues/44) (DevStash Project #8)

## 1. Problem & Goal

### Problem
- `apps/web` currently uses ad-hoc dark styling (`#0b0d12`, `#0f1117`, `#11141c`, and `zinc-*` surfaces), `indigo-500`/`indigo-600` primary accents, `shadow-2xl` elevation, `rounded-lg`/`rounded-xl` buttons, bold/semibold heading weights (`font-semibold`, `font-medium`), and the generic system UI sans font stack ([globals.css](file:///Users/KhoiVuong/Projects/DevStash/apps/web/src/app/globals.css)).
- The repository now defines a unified, restrained xAI-inspired dark design system in [DESIGN.md](file:///Users/KhoiVuong/Projects/DevStash/DESIGN.md) (kept at the repository root), which is not yet reflected in `apps/web` tokens, typography, shapes, or components.

### Goal
Adopt the design system defined in [DESIGN.md](file:///Users/KhoiVuong/Projects/DevStash/DESIGN.md) across all `apps/web` routes and components in a single cohesive slice:
- Configure Tailwind v4 `@theme` design tokens in `apps/web/src/app/globals.css` and self-hosted `Inter` + `Geist_Mono` fonts via `next/font/google` in `apps/web/src/app/layout.tsx`.
- Apply a strict near-black canvas (`#0a0a0a`), `#191919` cards, `#1a1c20` soft inputs/hover surfaces, `#363a3f` mid surfaces, `#212327` `1px` hairline borders, and **zero drop shadows**.
- Enforce weight `400` typography with negative letter-spacing on headings and uppercase tracked `Geist Mono` eyebrows/labels/counters.
- Standardize every interactive button on `rounded-full` pills — white-filled primary CTAs (`#ffffff` background, `#0a0a0a` text) used sparingly, and translucent white outline pills (`rgba(255, 255, 255, 0.25)` border) for all secondary actions — with `8px` (`rounded-lg`) cards and inputs.
- Apply **Option A (Restrained Semantic Accents)** for app ergonomics: remove all `indigo-*` and legacy hex surfaces, reserve `#ff7a17` (Sunset Orange from `DESIGN.md`) for Pinned states, and retain muted rose semantics for `role="alert"` errors and destructive Delete actions.

## 2. Non-Goals (Out of Scope)
- Any light-mode theme or theme-switcher (DevStash follows `DESIGN.md` dark-canvas-only).
- Any backend, Prisma schema, PostgreSQL migration, or `apps/api` endpoint changes.
- Any functional/behavioral changes to authentication, React Query hooks (`useAuth`, `useSnippets`, `useCopyToClipboard`), cursor pagination, search debouncing, or API client (`apps/web/src/lib/api.ts`).
- Third-party syntax highlighting libraries or redesigning the 3-pane desktop dashboard layout architecture.
- Moving `DESIGN.md` out of the repository root (stays at `DESIGN.md`).

## 3. Data Model Changes
None (zero Prisma schema or database migration impact; strictly frontend styling and UI structure under `apps/web/`).

## 4. API Contract & Design Token / UI Architecture

### API Contract
None (zero backend or `apps/web/src/lib/api.ts` contract changes; all existing endpoints and payloads remain identical).

### Design Tokens (`apps/web/src/app/globals.css` `@theme` & `layout.tsx`)

| Category | Token / Variable | Value | Role / Usage |
| :--- | :--- | :--- | :--- |
| **Surface** | `--color-canvas` | `#0a0a0a` | Primary page canvas (`body` and main shell) |
| **Surface** | `--color-canvas-card` | `#191919` | Cards, modal surface, code containers |
| **Surface** | `--color-canvas-soft` | `#1a1c20` | Text inputs, hovered nav/list items, nested soft fills |
| **Surface** | `--color-canvas-mid` | `#363a3f` | Nested surface highlights, active badges/pills |
| **Border** | `--color-hairline` | `#212327` | `1px` solid dividers, card chrome, input borders |
| **Border** | `--color-pill-border` | `rgba(255, 255, 255, 0.25)` | Translucent white outline for secondary pill buttons |
| **Text** | `--color-ink` | `#ffffff` | Primary headings, active items, button labels on dark |
| **Text** | `--color-ink-hover` | `#fafaf7` | Subtle hover ink |
| **Text** | `--color-body` | `#dadbdf` | Supporting body text and runbook notes |
| **Text** | `--color-body-muted` | `#7d8187` | Captions, placeholders, counters, secondary metadata |
| **Interactive** | `--color-primary` / `--color-on-primary` | `#ffffff` / `#0a0a0a` | Rare white-filled pill CTA (`Sign In`, `New Snippet`, `Save Snippet`, `Copy Code`, `Copy as Markdown`, `Create Snippet`) |
| **Semantic (Opt A)** | `--color-accent-sunset` | `#ff7a17` | Pinned indicator icon & active Pinned pill accent (`DESIGN.md` Sunset Orange) |
| **Semantic (Opt A)** | Muted Rose (`rose-400`, `rose-500/40`, `rose-950/30`) | Tailwind semantic utilities | `role="alert"` error banners/text and destructive `Delete snippet` hover/state |
| **Typography** | `--font-sans` (`Inter`, weight `400`) | `next/font/google` (`--font-inter`) | All UI copy, buttons, inputs, headings (no bold weights; negative tracking on headings: `-0.025em` to `-0.02em`) |
| **Typography** | `--font-mono` (`Geist_Mono`, weight `400`) | `next/font/google` (`--font-geist-mono`) | Uppercase section eyebrows (`12px–14px`, `tracking-[0.1em]`), counters, language tags, and code `<pre><code>` blocks |
| **Shape & Elevation** | Radius & Shadow | `0px` shadow; `8px` (`rounded-lg`); `9999px` (`rounded-full`) | Zero `shadow-*` classes; `8px` for cards/modals/inputs; `rounded-full` pills for all buttons and interactive controls |

### Component Scope
Small, focused shared UI primitives/styles (e.g., `apps/web/src/components/ui/` or shared semantic utility classes in `globals.css`) may be introduced if they eliminate duplicated button/input/eyebrow class lists cleanly without adding abstraction overhead.

| Route / File | Target Component / Surface | Key Visual Changes |
| :--- | :--- | :--- |
| `/` (`apps/web/src/app/layout.tsx`, `globals.css`, `page.tsx`) | Root shell, `Inter` + `Geist_Mono` font vars, restoring session state | `#0a0a0a` canvas, `#dadbdf` base text, Geist Mono status label for session restore |
| `/` (`AuthForm.tsx`) | Auth card, inputs, primary submit & mode-toggle button | `#191919` card with `1px` `#212327` border (no `shadow-2xl`), `#1a1c20` inputs (`8px`), white-filled pill submit CTA, outline/ghost pill toggle |
| `/` (`SnippetSidebar.tsx`) | Sidebar nav, `New Snippet` CTA, language/tag filters, user footer | `#0a0a0a` / `#191919` hairline-bordered rail, white-filled pill `New Snippet`, uppercase `Geist Mono` eyebrows (`LANGUAGES`, `TAGS`), pill filters, clean white icon logo |
| `/` (`SnippetList.tsx`) | Search bar, snippet cards, count counter, `Load more`, empty/error states | `#1a1c20` search input (`8px`), `#191919` cards (`8px`) with crisp active white/hairline border, Sunset `#ff7a17` pin icon, mono `Showing X of Y` counter, pill `Load more` / `Retry` / `Clear filters` / `Create Snippet` |
| `/` (`SnippetPreview.tsx`) | Header, language/tag metadata, action toolbar, public link banner, code & notes cards | Weight `400` negative-tracked title, mono language label, translucent-white outline pill actions (`Pin`/`Pinned` with `#ff7a17` active state, `Copy`/`Copied`, `Public`/`Private`, `Open snippet detail`, `Delete snippet` with muted rose hover), `#191919` code & notes cards, uppercase mono `RUNBOOK NOTES` eyebrow |
| `/` (`CreateSnippetModal.tsx`) | Modal backdrop & dialog card, form fields, action footer | `#0a0a0a/80` backdrop, `#191919` `8px` modal card with `#212327` hairline border, `#1a1c20` inputs/select/textareas, outline pill `Cancel`, white-filled pill `Save Snippet` |
| `/snippets/[id]` (`SnippetDetailView.tsx`) | Loading skeleton, error/not-found cards, detail view, `Copy as Markdown` | `#191919` cards with hairline borders, weight `400` negative-tracked title, mono metadata, white-filled pill `Copy as Markdown`, outline pill `Back to Home`, uppercase mono `NOTES` eyebrow |
| `/s/[shareId]` (`PublicShareView.tsx`) | Loading, error card, shared snippet view, `Copy Code`, footer | `#191919` code/notes cards, weight `400` negative-tracked title, white-filled pill `Copy Code`, outline pill `Back to Home`, mono footer eyebrow |

## 5. Acceptance Criteria

- **AC-1 (Design Tokens & Typography Foundation):**
  - **Given** `apps/web/src/app/globals.css` defines Tailwind v4 `@theme` design tokens and `apps/web/src/app/layout.tsx` configures `Inter` and `Geist_Mono` via `next/font/google`
  - **When** any DevStash page renders
  - **Then** the root document uses `#0a0a0a` canvas background, `#ffffff`/`#dadbdf` ink/body hierarchy, `Inter` (`--font-sans`) for display/UI text at weight `400` with negative letter-spacing on headings, and `Geist_Mono` (`--font-mono`) for uppercase tracked eyebrows, counters, language labels, and code blocks
  - **And** headings avoid bold weights (`font-semibold` / `font-bold`).

- **AC-2 (Interactive Pill Vocabulary & Hairline Elevation):**
  - **Given** any button, card, modal, or input across `apps/web`
  - **When** rendered in default, active, hover, or disabled states
  - **Then** interactive buttons use `rounded-full` (`9999px`) pill geometry where white-filled primary pills (`#ffffff` background, `#0a0a0a` text) are reserved for primary CTAs and all secondary actions use translucent white outline pills (`rgba(255, 255, 255, 0.25)` border)
  - **And** cards and form inputs use `8px` (`rounded-lg`) radius with `1px` solid `#212327` hairline borders and zero `shadow-*` utilities.

- **AC-3 (Legacy Removal & Restrained Semantic Accents — Option A):**
  - **Given** all CSS files and React components under `apps/web/src/`
  - **When** inspected for colors and semantic states
  - **Then** all legacy `indigo-*` classes and old background hexes (`#0b0d12`, `#0f1117`, `#11141c`) are completely removed
  - **And** Pinned states (`SnippetList` pin icon and `SnippetPreview` active `Pinned` button) use `#ff7a17` Sunset Orange accent styling
  - **And** `role="alert"` error banners/text and destructive `Delete snippet` hover/focus states retain muted rose semantic cues for clear UX contrast.

- **AC-4 (Auth & Dashboard Workspace Refresh):**
  - **Given** the `/` route and its workspace components (`AuthForm`, `SnippetSidebar`, `SnippetList`, `SnippetPreview`, `CreateSnippetModal`)
  - **When** a user restores session, signs in/registers, filters by language/tag, searches, infinite-scrolls or clicks `Load more`, pins/unpins, toggles share, copies code, creates a snippet, or deletes a snippet
  - **Then** every component renders with the refreshed `DESIGN.md` visual system while preserving all existing interactive logic, double-submit disabled guards, keyboard Escape handling on modals, and explicit Loading, Empty, Error+Retry, and Load-more Error+Retry states.

- **AC-5 (Detail, Public Share & Responsive Touch Targets):**
  - **Given** `/snippets/[id]` (`SnippetDetailView`) and `/s/[shareId]` (`PublicShareView`)
  - **When** rendered on desktop and mobile (`< 768px`) viewports
  - **Then** titles, mono eyebrows, `#191919` code/notes cards, error/not-found surfaces, and pill CTAs match `DESIGN.md` tokens and shapes
  - **And** primary/standalone action pills maintain comfortable touch-target sizing on mobile (e.g., `min-h-11` / adequate padding on mobile viewports where appropriate without breaking desktop density).

- **AC-6 (Accessibility, Security & Test Compatibility):**
  - **Given** the existing accessibility contract and Vitest + React Testing Library test suite in `apps/web/tests/`
  - **When** components are refactored to use the new design tokens and UI primitives
  - **Then** all existing `aria-label`, `role="alert"`, `role="status"`, and visible text labels (`aria-label="Pinned"`, `Pin`/`Pinned`, `New Snippet`, `Delete snippet`, `Open snippet detail`, `Sign out`, `Public`/`Private`, `Copy`/`Copied`, `Copy Code`, `Copy as Markdown`, `Clear filters`, `Create Snippet`, `Save Snippet`, `Cancel`, `Load more`, `Retry`) are preserved
  - **And** no `dangerouslySetInnerHTML` XSS sinks or render-time browser API accesses (`window`/`document`/`localStorage`) are introduced
  - **And** all existing tests in `apps/web/tests/` pass alongside targeted unit/component tests for any new shared UI primitives or design-system rendering assertions.

- **AC-7 (Cross-Workspace Quality & Skill Verification):**
  - **Given** all styling, component, and test updates are complete
  - **When** `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build` run and an independent review checks against `apps/web/AGENTS.md` and the `react-feature` skill
  - **Then** all workspace checks pass with zero errors and zero `any` types, and the independent review reports `0 Must Fix`.

## 6. Edge Cases & Security
- **Contrast & Disabled State Legibility:** White-filled primary pills (`#ffffff` bg / `#0a0a0a` text) and outline pills (`rgba(255, 255, 255, 0.25)` border) must remain visibly distinct when `disabled={pending}` (`opacity-50` / `disabled:cursor-not-allowed`) so double-submit prevention remains obvious.
- **No XSS Sinks:** Keep rendering user-supplied `title`, `content`, `notes`, `tags`, and `authorName` strictly as JSX text nodes — never use `dangerouslySetInnerHTML`.
- **Hydration Safety:** `next/font/google` CSS variables (`--font-inter`, `--font-geist-mono`) apply deterministically on `<html>` during SSR; no `window`, `document`, or `localStorage` access during render.
- **Font Loading in Tests (`jsdom`):** Ensure `layout.tsx` or font helpers do not break Vitest/RTL component tests; component tests render components directly, and any tests importing `layout.tsx` remain compatible with Next font mocking if needed.
- **Test & A11y Label Preservation:** Maintain exact accessible names and ARIA roles (`aria-label="Pinned"`, `Pin`/`Pinned`, `New Snippet`, `Delete snippet`, `Public`/`Private`, `Copy`/`Copied`, `Copy Code`, `Copy as Markdown`, `role="alert"`, `role="status"`, `Clear filters`, `Create Snippet`, `Retry`).

## 7. Test Plan
- [x] Update / add Vitest + RTL tests in `apps/web/tests/` covering shared UI primitives and confirming all refreshed views render cleanly across Loading, Empty, Error+Retry, and interactive states (`apps/web/tests/design-system.test.tsx`; `10/10` files, `48/48` tests pass) (`AC-1`..`AC-6`).
- [x] Verify zero occurrences of legacy `indigo-`, `#0b0d12`, `#0f1117`, `#11141c`, and `shadow-` inside `apps/web/src/` (`0` matches) (`AC-2`, `AC-3`).
- [x] Run workspace verification gates: `pnpm lint`, `pnpm typecheck`, `pnpm --filter @devstash/web test` (`48/48`), and `pnpm --filter @devstash/web exec next build --webpack` (`AC-7`).
- [x] Independent review against `apps/web/AGENTS.md` and `.agents/skills/react-feature/SKILL.md` (`0 Must Fix`, `QA Approved`) (`AC-7`).
- [ ] Manual visual/responsive verification across `/`, `/snippets/[id]`, and `/s/[shareId]` on desktop and mobile viewports (`AC-4`, `AC-5`).
