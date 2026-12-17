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
| **Surface** | `--color-canvas` | `#0a0a0a` | Primary page canvas (`body` and main workspace) |
| **Surface** | `--color-canvas-rail` | `#101216` | Sidebar & snippet list rails for clear pane separation |
| **Surface** | `--color-canvas-card` | `#16181d` | Cards, modal surface, `CodeBlock` body |
| **Surface** | `--color-canvas-soft` | `#1d2027` | Text inputs, `CodeBlockHeader`, hovered nav/list items |
| **Surface** | `--color-canvas-mid` | `#2b303a` | Nested surface highlights, active badges/pills |
| **Border** | `--color-hairline` | `#2c3038` | Higher-contrast `1px` dividers, card chrome, input borders |
| **Border** | `--color-border-hover` | `#464c59` | Interactive hover border state for cards & inputs |
| **Border** | `--color-pill-border` | `rgba(255, 255, 255, 0.32)` | Crisp translucent white outline for secondary pill buttons |
| **Text** | `--color-ink` | `#ffffff` | Primary headings, active items, button labels on dark |
| **Text** | `--color-ink-hover` | `#fafaf7` | Subtle hover ink |
| **Text** | `--color-body` | `#dadbdf` | Supporting body text and runbook notes |
| **Text** | `--color-body-muted` | `#7d8187` | Captions, placeholders, counters, secondary metadata |
| **Interactive** | `--color-primary` / `--color-on-primary` | `#ffffff` / `#0a0a0a` | Primary CTA pills (`Sign In`, `New Snippet`, `Save Snippet`, `Create Snippet`) |
| **Action Semantic** | `copy` / `copySuccess` (Sky `#38bdf8` → Emerald `#34d399`) | Tailwind sky/emerald utilities | Distinct utility color for `Copy` / `Copy Code` / `Copy as Markdown` buttons & `Copied` feedback |
| **Action Semantic** | `privatePill` / `publicPill` (Violet `#a78bfa` → Emerald `#34d399`) | Tailwind violet/emerald utilities | Distinct visibility state pills (`Private` vs `Public`) and public share link banner |
| **Tech Palette** | `--color-tech-ts`, `--color-tech-js`, `--color-tech-py`, `--color-tech-bash`, `--color-tech-sql`, `--color-tech-json`, `--color-tech-docker`, `--color-tech-orange`, `--color-tech-pink`, `--color-tech-emerald` | `#38bdf8`, `#facc15`, `#60a5fa`, `#4ade80`, `#a78bfa`, `#fbbf24`, `#22d3ee`, `#fb923c`, `#f472b6`, `#34d399` | Mapped via `apps/web/src/lib/techColors.ts` to language dots/badges and tag pills (with deterministic fallback for custom tags) |
| **Semantic (Opt A)** | `--color-accent-sunset` | `#ff7a17` | Pinned indicator icon & active `Pinned` pill accent (`DESIGN.md` Sunset Orange) |
| **Semantic (Opt A)** | Muted Rose (`rose-400`, `rose-500/40`, `rose-950/30`) | Tailwind semantic utilities | `role="alert"` error banners/text and destructive `Delete snippet` hover/state |
| **Motion** | Pure CSS animations (`animate-ds-fade-in`, `animate-ds-scale-in`, `animate-ds-fade-slide-up`, `animate-ds-pop`) | CSS `@keyframes` + `prefers-reduced-motion` | Subtle modal/preview entrance, button press `active:scale-[0.97]`, and copy check pop |
| **Typography** | `--font-sans` (`Inter`, weight `400`) | `next/font/google` (`--font-inter`) | All UI copy, buttons, inputs, headings (no bold weights; negative tracking on headings: `-0.025em` to `-0.02em`) |
| **Typography** | `--font-mono` (`Geist_Mono`, weight `400`) | `next/font/google` (`--font-geist-mono`) | Uppercase section eyebrows (`12px–14px`, `tracking-[0.1em]`), counters, language tags, and code `<pre><code>` blocks |
| **Shape & Elevation** | Radius & Shadow | `0px` shadow; `8px` (`rounded-lg`); `9999px` (`rounded-full`) | Zero `shadow-*` classes; `8px` for cards/modals/inputs; `rounded-full` pills for all buttons and interactive controls |

### Component Scope
Small, focused shared UI primitives (`apps/web/src/components/ui/primitives.ts`, `apps/web/src/components/ui/CodeBlock.tsx`) and tech color helpers (`apps/web/src/lib/techColors.ts`) are used to keep styling consistent without installing external UI libraries.

| Route / File | Target Component / Surface | Key Visual Changes |
| :--- | :--- | :--- |
| `/` (`apps/web/src/app/layout.tsx`, `globals.css`, `page.tsx`) | Root shell, `Inter` + `Geist_Mono` font vars, CSS animations | `#0a0a0a` canvas, higher-contrast `@theme` surfaces/borders, tech palette tokens, CSS `@keyframes` with `prefers-reduced-motion` |
| Shared (`apps/web/src/lib/techColors.ts`, `components/ui/CodeBlock.tsx`) | Tech color mapping & pure shadcn/ui-inspired `CodeBlock` | Deterministic tech-colored badges/dots/accents; composable `CodeBlock` (`Header`, `Title`, `Actions`, `CopyButton`, `Content`, `Line`) with non-selectable line numbers and zero external packages |
| `/` (`AuthForm.tsx`) | Auth card, inputs, primary submit & mode-toggle button | `#16181d` card with `#2c3038` border + hover border + scale-in entrance, `#1d2027` inputs with sky focus ring, pill CTAs |
| `/` (`SnippetSidebar.tsx`) | Sidebar nav, `New Snippet` CTA, language/tag filters, user footer | `#101216` rail with crisp hairline, white pill `New Snippet`, tech dots on languages, tech-colored tag pills |
| `/` (`SnippetList.tsx`) | Search bar, snippet cards, count counter, `Load more`, empty/error states | `#101216` rail, hoverable `#16181d` cards with left tech accent on selected card, tech badges & tags, Sunset pin icon |
| `/` (`SnippetPreview.tsx`) | Header, metadata, action toolbar, public link banner, `CodeBlock` & notes | Fade-slide transition, Sky→Emerald `Copy`, Violet→Emerald `Private`/`Public`, Sunset `Pin`/`Pinned`, composable `CodeBlock` |
| `/` (`CreateSnippetModal.tsx`) | Modal backdrop & dialog card, form fields, action footer | Fade-in backdrop, scale-in `#16181d` modal card, high-contrast inputs with focus ring, pill footer actions |
| `/snippets/[id]` (`SnippetDetailView.tsx`) | Loading skeleton, error/not-found cards, detail view, `CodeBlock`, `Copy as Markdown` | Tech-colored language/tag pills, Sky→Emerald `Copy as Markdown` pill, composable `CodeBlock`, fade-slide transition |
| `/s/[shareId]` (`PublicShareView.tsx`) | Loading, error card, shared snippet view, `CodeBlock`, `Copy Code`, footer | Tech-colored language metadata, Sky→Emerald `Copy Code` pill, composable `CodeBlock`, fade-slide transition |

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

- **AC-8 (Tech Color Palette & Tag/Language Mapping):**
  - **Given** `apps/web/src/app/globals.css` defines tech color tokens and `apps/web/src/lib/techColors.ts` exports `getTechColor(name)`
  - **When** language badges, language filter indicators, and tag pills render in `SnippetSidebar`, `SnippetList`, `SnippetPreview`, `SnippetDetailView`, and `PublicShareView`
  - **Then** known languages/tech tags display their mapped palette color (Sky for TypeScript/React, Yellow for JS, Blue for Python, Green for Bash/CLI, Violet for SQL/Postgres, Amber for JSON/YAML, Cyan for Docker/Ops, Orange for Git/Rust/Security, Pink for CSS/UI, Emerald for Node/Go/API) and unknown custom tags receive a deterministic muted tech accent.

- **AC-9 (Distinct Action Colors & Higher-Contrast Surfaces/Hovers):**
  - **Given** interactive action toolbars, rails, cards, and inputs across `apps/web`
  - **When** rendered in default, hover, focus, active, or selected states
  - **Then** `Copy` / `Copy Code` / `Copy as Markdown` buttons use Sky styling transitioning to Emerald on `Copied`, `Private` / `Public` visibility pills use Violet (`Private`) vs Emerald (`Public`), surfaces separate `#0a0a0a` canvas from `#101216` rails and `#16181d` cards, borders use higher-contrast `#2c3038` with `#464c59` hover states, and selected list cards display a clear border and tech accent indicator.

- **AC-10 (Pure CSS Micro-Interactions & Reduced Motion):**
  - **Given** pure CSS keyframes and transitions in `apps/web/src/app/globals.css` and `apps/web/src/components/ui/primitives.ts`
  - **When** users press pills, open `CreateSnippetModal`, switch snippets in `SnippetPreview`, or copy code
  - **Then** tactile `active:scale-[0.97]`, modal fade/scale entrance, preview slide-in, and copy icon pop transitions run smoothly via pure CSS without external animation packages
  - **And** `@media (prefers-reduced-motion: reduce)` suppresses entrance/pop animations cleanly.

- **AC-11 (Pure Composable `CodeBlock` Component):**
  - **Given** `apps/web/src/components/ui/CodeBlock.tsx` modeled on shadcn/ui's `code-block` with zero added npm dependencies
  - **When** rendered in `SnippetPreview`, `SnippetDetailView`, and `PublicShareView`
  - **Then** it exposes composable `CodeBlock`, `CodeBlockHeader`, `CodeBlockTitle`, `CodeBlockActions`, `CodeBlockCopyButton`, `CodeBlockContent`, `CodeBlockLine`, and `CodeBlockFooter` primitives
  - **And** renders non-selectable line numbers (`aria-hidden="true"`, `select-none`) in a dedicated gutter alongside pure JSX text lines inside `<pre><code>` (zero `dangerouslySetInnerHTML`), an interactive header copy button that does not collide with outer toolbar labels, and line-level hover highlights.

## 6. Edge Cases & Security
- **Contrast & Disabled State Legibility:** White-filled primary pills (`#ffffff` bg / `#0a0a0a` text) and outline pills (`rgba(255, 255, 255, 0.25)` border) must remain visibly distinct when `disabled={pending}` (`opacity-50` / `disabled:cursor-not-allowed`) so double-submit prevention remains obvious.
- **No XSS Sinks:** Keep rendering user-supplied `title`, `content`, `notes`, `tags`, and `authorName` strictly as JSX text nodes — never use `dangerouslySetInnerHTML`.
- **Hydration Safety:** `next/font/google` CSS variables (`--font-inter`, `--font-geist-mono`) apply deterministically on `<html>` during SSR; no `window`, `document`, or `localStorage` access during render.
- **Font Loading in Tests (`jsdom`):** Ensure `layout.tsx` or font helpers do not break Vitest/RTL component tests; component tests render components directly, and any tests importing `layout.tsx` remain compatible with Next font mocking if needed.
- **Test & A11y Label Preservation:** Maintain exact accessible names and ARIA roles (`aria-label="Pinned"`, `Pin`/`Pinned`, `New Snippet`, `Delete snippet`, `Public`/`Private`, `Copy`/`Copied`, `Copy Code`, `Copy as Markdown`, `role="alert"`, `role="status"`, `Clear filters`, `Create Snippet`, `Retry`).

## 7. Test Plan
- [x] Update / add Vitest + RTL tests in `apps/web/tests/design-system.test.tsx` covering `getTechColor`, `CodeBlock` composable sub-components, pill action colors (`copy`, `copySuccess`, `privatePill`, `publicPill`, `pinIdle`, `sunsetActive`), zero conflicting Tailwind classes, and all refreshed views (`10/10` files, `49/49` tests pass) (`AC-1`..`AC-11`).
- [x] Verify zero occurrences of legacy `indigo-`, `#0b0d12`, `#0f1117`, `#11141c`, and `shadow-` inside `apps/web/src/` (`0` matches) (`AC-2`, `AC-3`).
- [x] Run workspace verification gates: `pnpm lint`, `pnpm typecheck`, `pnpm --filter @devstash/web test` (`49/49`), and `pnpm --filter @devstash/web exec next build --webpack` (`AC-7`).
- [x] Independent review against `apps/web/AGENTS.md` and `.agents/skills/react-feature/SKILL.md` (`0 Must Fix`, `QA Approved`) (`AC-7`).
- [ ] Manual visual/responsive verification across `/`, `/snippets/[id]`, and `/s/[shareId]` on desktop and mobile viewports (`AC-4`, `AC-5`).
