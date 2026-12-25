# DevStash Design System

## Overview

DevStash is a dark-canvas-only developer workspace for storing and sharing reusable code snippets, CLI commands, and debugging runbooks. Its visual language pairs engineered restraint with practical developer ergonomics: layered near-black surfaces (`#0a0a0a` → `#101216` → `#16181d` → `#1d2027`) with crisp hairline borders (`#2c3038`), zero drop shadows, weight-`400` geometric typography (`Inter` + `Geist Mono`), pill-shaped interactive controls (`9999px`), clear semantic action colors, and a curated 10-tone tech color palette for languages and tags.

Instead of relying on heavy shadows or loud gradients, DevStash communicates hierarchy through **surface elevation steps**, **crisp border contrast**, **negative-tracked headings paired with uppercase mono eyebrows**, and **focused color cues** reserved for actions (`Copy`, `Private`/`Public`, `Pinned`, `Delete`) and technical taxonomy.

**Key Characteristics:**
- Dark-canvas-only layered workspace: `#0a0a0a` base canvas, `#101216` rails, `#16181d` cards/modals/`CodeBlock`, and `#1d2027` headers/inputs.
- Crisp hairline elevation with zero drop shadows: `#2c3038` default borders, `#464c59` hover borders, and `rgba(255, 255, 255, 0.32)` pill borders.
- Two-face weight-`400` typography: **Inter** (negative tracking on headings, never bold) paired with **Geist Mono** (uppercase tracked eyebrows, counters, language/tag pills, and code blocks).
- Pill interactive vocabulary (`9999px`) with purposeful semantic colors: white primary CTAs, Sky→Emerald `Copy`, Violet↔Emerald `Private`/`Public`, Sunset Orange `Pinned`, and muted rose Error/Delete.
- Curated 10-tone tech palette (`apps/web/src/lib/techColors.ts`) mapping known languages and tags automatically, with a deterministic hash fallback for custom tags.
- Pure CSS micro-interactions (`active:scale-[0.97]`, modal fade/scale, preview slide-in, copy check pop) respecting `prefers-reduced-motion: reduce`.
- Pure, dependency-free composable `CodeBlock` (`apps/web/src/components/ui/CodeBlock.tsx`) with pixel-aligned non-selectable line numbers and XSS-safe JSX text rendering.

---

## Colors

All color tokens are defined via Tailwind CSS v4 `@theme` in `apps/web/src/app/globals.css`.

### Surfaces

| Token | Value | Utility | Role / Usage |
| :--- | :--- | :--- | :--- |
| `--color-canvas` | `#0a0a0a` | `bg-canvas` | Primary page canvas (`body`, main workspace shell) |
| `--color-canvas-rail` | `#101216` | `bg-canvas-rail` | Sidebar and snippet list rails for clear 3-pane separation |
| `--color-canvas-card` | `#16181d` | `bg-canvas-card` | Content cards, auth/modal dialogs, `CodeBlock` body, notes cards |
| `--color-canvas-soft` | `#1d2027` | `bg-canvas-soft` | Inputs, `CodeBlockHeader`, hovered nav/list items, active outline fills |
| `--color-canvas-mid` | `#2b303a` | `bg-canvas-mid` | Active hover highlight on nested surfaces and badges |

### Borders

| Token | Value | Utility | Role / Usage |
| :--- | :--- | :--- | :--- |
| `--color-hairline` | `#2c3038` | `border-hairline` | `1px` solid dividers, cards, inputs, `CodeBlock` chrome |
| `--color-border-hover` | `#464c59` | `border-border-hover` | Elevated border contrast on hover for cards, inputs, and `CodeBlock` |
| `--color-pill-border` | `rgba(255, 255, 255, 0.32)` | `border-pill-border` | Translucent white outline for secondary pill buttons and selected cards |

### Text

| Token | Value | Utility | Role / Usage |
| :--- | :--- | :--- | :--- |
| `--color-ink` | `#ffffff` | `text-ink` | Primary headings, active items, code text, primary labels |
| `--color-ink-hover` | `#fafaf7` | `text-ink-hover` | Subtle hover ink / primary pill hover fill |
| `--color-body` | `#dadbdf` | `text-body` | Default body copy, runbook notes, secondary labels |
| `--color-body-muted` | `#7d8187` | `text-body-muted` | Mono eyebrows, placeholders, counters, timestamps, line numbers |

### Brand, Action & Semantic

| Role | Token / Utilities | Value | Usage |
| :--- | :--- | :--- | :--- |
| **Primary CTA** | `--color-primary` / `--color-on-primary` | `#ffffff` / `#0a0a0a` | Rare white-filled pill (`Sign In`, `New Snippet`, `Save Snippet`, `Create Snippet`) |
| **Copy (Idle → Success)** | Tailwind `sky-400` → `emerald-400` | `#38bdf8` → `#34d399` | `Copy`, `Copy Code`, `Copy as Markdown`, `CodeBlockCopyButton` |
| **Visibility (`Private` ↔ `Public`)** | Tailwind `violet-400` ↔ `emerald-400` | `#a78bfa` ↔ `#34d399` | Visibility toggle pill + Emerald public share link banner |
| **Pinned** | `--color-accent-sunset` | `#ff7a17` | Pinned star/pin icon in list and active `Pinned` pill (`pinIdle` hovers subtly toward Sunset) |
| **Error / Destructive** | Tailwind `rose-400` / `rose-500` / `rose-950` | Muted rose | `role="alert"` banners/text, `Retry` outline pill, `Delete snippet` hover state |
| **Illustrative Accents** | `--color-accent-sunset-soft`, `--color-accent-dusk`, `--color-accent-twilight`, `--color-accent-breeze`, `--color-accent-midnight` | `#ffc285`, `#7c3aed`, `#c4b5fd`, `#a0c3ec`, `#0d1726` | Reserved for subtle decorative moments / icons |

### Tech Color Palette (`apps/web/src/lib/techColors.ts`)

`getTechColor(name)` normalizes input (trim, strip leading `#`, lowercase) and returns static Tailwind classes (`badge`, `activeBadge`, `dot`, `accentBorder`) so Tailwind CSS v4 always includes them in the bundle.

| Tone | CSS Token | Hex | Mapped Languages / Tags |
| :--- | :--- | :--- | :--- |
| **Sky** | `--color-tech-ts` | `#38bdf8` | `typescript`, `ts`, `react`, `nextjs`, `next`, `frontend`, `tsx` |
| **Yellow** | `--color-tech-js` | `#facc15` | `javascript`, `js`, `jsx`, `vite` |
| **Blue** | `--color-tech-py` | `#60a5fa` | `python`, `py`, `django`, `fastapi`, `ml`, `ai` |
| **Green** | `--color-tech-bash` | `#4ade80` | `bash`, `sh`, `shell`, `cli`, `linux`, `zsh`, `terminal` |
| **Violet** | `--color-tech-sql` | `#a78bfa` | `sql`, `postgres`, `postgresql`, `db`, `database`, `prisma`, `graphql` |
| **Amber** | `--color-tech-json` | `#fbbf24` | `json`, `yaml`, `yml`, `env`, `config`, `toml` |
| **Cyan** | `--color-tech-docker` | `#22d3ee` | `docker`, `k8s`, `kubernetes`, `devops`, `ops`, `ci`, `nginx`, `cloud` |
| **Orange** | `--color-tech-orange` | `#fb923c` | `git`, `rust`, `html`, `auth`, `security`, `aws` |
| **Pink** | `--color-tech-pink` | `#f472b6` | `css`, `tailwind`, `ui`, `design`, `scss` |
| **Emerald** | `--color-tech-emerald` | `#34d399` | `node`, `nodejs`, `go`, `golang`, `api`, `backend`, `express` |

- **Badge styling:** `10%` tinted fill, `40%` colored border, light readable text (active state raises fill to `20%` and border to `80%`).
- **Custom tags fallback:** Any tag not in `TECH_MAP` hashes deterministically onto one of the 10 curated tones so the same tag always keeps the same color across sessions and panes.

---

## Typography

Both fonts are self-hosted via `next/font/google` in `apps/web/src/app/layout.tsx` (weight `400`, `subsets: ["latin"]`) and attached to Tailwind via `@theme inline` in `apps/web/src/app/globals.css`:
- **`--font-sans`**: `Inter` (`--font-inter`) — headings, body copy, inputs, and buttons.
- **`--font-mono`**: `Geist Mono` (`--font-geist-mono`) — uppercase eyebrows, counters, language/tag pills, line numbers, and code blocks.

### Scale & Hierarchy

| Role | Size | Weight | Line Height | Tracking | Font |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Detail / Share Title | `30px` (`text-3xl`) | `400` | `36px` | `-0.025em` | `Inter` |
| Preview / Auth Title | `24px` (`text-2xl`) | `400` | `32px` | `-0.025em` | `Inter` |
| Modal Title | `20px` (`text-xl`) | `400` | `28px` | `-0.02em` | `Inter` |
| Brand Wordmark | `16px` (`text-base`) | `400` | `24px` | `-0.02em` | `Inter` |
| Body / Runbook Notes | `14px` (`text-sm`) | `400` | `22.75px` (`leading-relaxed`) | `0` | `Inter` |
| Code Content | `14px` (`text-sm`) | `400` | `24px` (`leading-6`) | `0` | `Geist Mono` |
| Line Number Gutter | `12px` (`text-xs`) | `400` | `24px` (`leading-6`) | `0` | `Geist Mono` |
| Section Eyebrow | `12px` (`text-xs`) | `400` | `16px` | `0.1em` (uppercase) | `Geist Mono` |
| Counters / Breadcrumbs | `11px–12px` | `400` | `16px` | `0.08em` (uppercase) | `Geist Mono` |
| Button / Pill Labels | `12px–14px` | `400` | `16px–20px` | `0` | `Inter` / `Geist Mono` (tags) |

**Principles:**
- **Weight `400` everywhere.** Avoid `font-medium`, `font-semibold`, and `font-bold`; use size, surface contrast, and negative letter-spacing for hierarchy.
- **Line-height parity inside `CodeBlock`.** Both the line-number gutter (`text-xs`) and code lines (`text-sm`) use `leading-6` (`24px`) so lines stay pixel-aligned across long snippets.

---

## Layout, Shapes & Elevation

### Spacing & Layout
- **Base unit:** `4px`.
- **Dashboard (`/`):** Full-height 3-pane workspace — `SnippetSidebar` (`w-56`, `bg-canvas`) + `SnippetList` (`w-80`, `bg-canvas-rail`) + `SnippetPreview` (`flex-1`, `bg-canvas`, centered `max-w-4xl`).
- **Detail (`/snippets/[id]`) & Public Share (`/s/[shareId]`):** Single centered column (`max-w-3xl`, `px-4 py-12`).
- **Responsive breakpoint:** Mobile `< 768px` (`md:` in Tailwind). Standalone and primary action pills/links enforce `min-h-11` (`44px`) tap targets on mobile and reset via `md:min-h-0` on desktop.

### Border Radius Scale

| Token / Utility | Value | Usage |
| :--- | :--- | :--- |
| `rounded-none` | `0px` | Full-bleed rails / sections |
| `rounded-lg` | `8px` | Cards, modals, inputs, search bar, `CodeBlock`, alert banners |
| `rounded-full` | `9999px` | Every interactive button, tag pill, language badge, and status dot |

### Elevation
- **Zero drop shadows.** Never use `shadow-*` utilities.
- Elevation is expressed strictly through **surface tone progression** (`#0a0a0a` → `#101216` → `#16181d` → `#1d2027`) and **`1px` hairline borders** (`#2c3038` → `#464c59` → `rgba(255, 255, 255, 0.32)`).

---

## Hover, Focus & Selected States

| Element | Default | Hover | Focus / Active / Selected | Disabled |
| :--- | :--- | :--- | :--- | :--- |
| **Snippet List Card** | `border-hairline bg-canvas-card/40` | `border-border-hover bg-canvas-soft` | Selected: `border-pill-border border-l-2` + tech `accentBorder` + `bg-canvas-card` | N/A |
| **Sidebar Language Filter** | `border-transparent text-body-muted` + tech dot | `border-hairline bg-canvas-soft text-ink` | Selected: `tech.activeBadge` | N/A |
| **Sidebar Tag Pill** | `border-hairline bg-canvas-soft/50 text-body-muted` | `border-border-hover bg-canvas-soft text-ink` | Selected: `tech.activeBadge` | N/A |
| **Text Input / Search / Textarea** | `border-hairline bg-canvas-soft` | `border-border-hover` | `border-sky-400/70 ring-2 ring-sky-400/15` | `opacity-50 cursor-not-allowed` |
| **Primary White Pill** | `border-primary bg-primary text-on-primary` | `bg-ink-hover` | `active:scale-[0.97]` | `opacity-50 cursor-not-allowed` |
| **Outline / Semantic Pills** | See `primitives.ts` | Brighter border (`60–80%`) + deeper fill tint | `active:scale-[0.97]` | `opacity-50 cursor-not-allowed` |
| **Delete Icon Pill** | `border-hairline text-body-muted` | `border-rose-400/70 bg-rose-500/15 text-rose-300` | `active:scale-[0.97]` | `opacity-50 cursor-not-allowed` |
| **CodeBlock Container** | `border-hairline bg-canvas-card` | `border-border-hover` | N/A | N/A |
| **CodeBlock Line** | Transparent on `bg-canvas-card` | `bg-white/[0.04]` | N/A | N/A |

---

## Motion & Micro-interactions

Implemented in pure CSS (`apps/web/src/app/globals.css` & `primitives.ts`) with zero third-party animation dependencies:

| Utility / Pattern | Timing & Easing | Usage |
| :--- | :--- | :--- |
| `active:scale-[0.97]` (`INTERACTIVE_MOTION`) | `150ms` `transition-all` | Tactile press feedback on all pill buttons (`disabled:active:scale-100`) |
| `.animate-ds-fade-in` | `150ms ease-out both` | Modal backdrop entrance (`CreateSnippetModal`) |
| `.animate-ds-scale-in` | `180ms cubic-bezier(0.16, 1, 0.3, 1) both` | Auth card and modal dialog entrance |
| `.animate-ds-fade-slide-up` | `180ms cubic-bezier(0.16, 1, 0.3, 1) both` | Preview, detail, and public share content entrance on switch/load |
| `.animate-ds-pop` | `220ms cubic-bezier(0.16, 1, 0.3, 1) both` | Check icon pop-in when `Copy` transitions to `Copied` |

All `@keyframes` utility classes are automatically disabled inside `@media (prefers-reduced-motion: reduce)`.

---

## Components

### Pill Button Primitives (`apps/web/src/components/ui/primitives.ts`)

Because DevStash does not use `tailwind-merge`, every variant in `PILL_BUTTON_VARIANTS` is kept conflict-free (callers never override padding, font-size, or base colors already set by the variant).

| Variant | Appearance | Typical Usage |
| :--- | :--- | :--- |
| `primary` | White-filled pill (`#ffffff` bg, `#0a0a0a` text) | `Sign In`, `New Snippet`, `Save Snippet`, `Create Snippet` |
| `outline` | Translucent white outline pill (caller sizes padding/text) | `Cancel`, `Load more` |
| `outlineSm` / `outlineSmActive` | Compact outline pill (`px-3 py-1.5 text-xs`) | `Clear filters`, `Back to Home` |
| `outlineMuted` | Muted text outline pill | `Need an account? Register` toggle |
| `copy` / `copySuccess` | Sky → Emerald pill (`px-3 py-1.5 text-xs`) | `Copy`, `Copy Code`, `Copy as Markdown` |
| `copyIcon` / `copyIconSuccess` | Sky → Emerald circular icon pill (`p-1.5`) | `CodeBlockCopyButton` (icon-only mode) |
| `privatePill` / `publicPill` | Violet ↔ Emerald pill (`px-3 py-1.5 text-xs`) | `Private` / `Public` visibility toggle |
| `pinIdle` / `sunsetActive` | Outline w/ Sunset hover → Sunset Orange active | `Pin` / `Pinned` toggle |
| `dangerOutline` | Muted rose outline pill | `Retry` inside `role="alert"` banners |
| `iconOutline` / `iconGhost` | Circular icon pill (`p-1.5`) | `Open snippet detail`, `Sign out` |
| `dangerIcon` | Hairline icon pill with rose hover fill | `Delete snippet` |

Shared surface constants exported from `primitives.ts`:
- `CARD_SURFACE_CLASS`: `rounded-lg border border-hairline bg-canvas-card`
- `INPUT_SURFACE_CLASS`: `rounded-lg border border-hairline bg-canvas-soft ... hover:border-border-hover focus:border-sky-400/70 focus:ring-2 focus:ring-sky-400/15`
- `EYEBROW_MONO_CLASS`: `font-mono text-xs uppercase tracking-[0.1em] text-body-muted`
- `ERROR_ALERT_CLASS`: `rounded-lg border border-rose-500/40 bg-rose-950/30 text-rose-200`

### Pure Composable `CodeBlock` (`apps/web/src/components/ui/CodeBlock.tsx`)

Modeled after shadcn/ui's composable `code-block` anatomy with **zero added npm packages**:

```text
CodeBlock
├── CodeBlockHeader
│   ├── CodeBlockTitle (optional tech color dot + language/line count)
│   └── CodeBlockActions
│       └── CodeBlockCopyButton (Sky → Emerald, aria-label="Copy code block")
├── CodeBlockActions (floating={true}, optional when headerless)
├── CodeBlockContent (select-none aria-hidden line gutter + pure JSX <pre><code>)
│   └── CodeBlockLine (min-h-6 leading-6 + subtle hover highlight)
└── CodeBlockFooter (optional metadata bar)
```

- **Security:** Every line renders strictly as a React text node (never `dangerouslySetInnerHTML`).
- **Ergonomics:** The line-number gutter uses `select-none` and `aria-hidden="true"` so manual drag-selection copies pure code without line numbers.
- **Accessible uniqueness:** `CodeBlockCopyButton` defaults to `aria-label="Copy code block"` so it never collides with outer toolbar buttons (`Copy`, `Copy Code`, `Copy as Markdown`).

### Cards, Modals & Navigation
- **Auth & Modal Cards (`AuthForm.tsx`, `CreateSnippetModal.tsx`):** `CARD_SURFACE_CLASS` with `p-6`, `hover:border-border-hover`, `animate-ds-scale-in`, and `INPUT_SURFACE_CLASS` fields.
- **Sidebar (`SnippetSidebar.tsx`):** `bg-canvas-rail`, white pill `New Snippet`, mono `LANGUAGES` / `TAGS` eyebrows, tech color dots on language filters, tech-colored tag pills, and `iconGhost` `Sign out`.
- **Snippet List (`SnippetList.tsx`):** `bg-canvas-rail`, search bar with Sky focus ring, hoverable snippet cards with left tech accent border when selected, mono `Showing X of Y` counter, and explicit Loading / Empty / Error+Retry / Load-more Error+Retry states.

---

## Do's and Don'ts

### Do
- Keep DevStash dark-canvas-only using the layered `#0a0a0a` → `#101216` → `#16181d` → `#1d2027` surface stack and `#2c3038` / `#464c59` hairline borders.
- Use `Inter` weight `400` with negative tracking on headings and `Geist Mono` uppercase tracked labels for eyebrows, counters, and code.
- Use `rounded-full` pills via `pillButtonClass(...)` without overriding utilities already defined by the chosen variant.
- Reserve distinct semantic colors consistently: Sky→Emerald for `Copy`, Violet↔Emerald for `Private`/`Public`, Sunset Orange `#ff7a17` for `Pinned`, muted rose for Error/Delete.
- Use `getTechColor(name)` (static Tailwind classes only) for all language and tag colors.
- Render all user-supplied snippet content inside `CodeBlock` or JSX as plain text nodes, honoring `prefers-reduced-motion: reduce`.

### Don't
- Don't introduce a light mode or reintroduce legacy `indigo-*`, `#0b0d12`, `#0f1117`, or `#11141c` surfaces.
- Don't bold headings (`font-medium`, `font-semibold`, `font-bold`).
- Don't add `shadow-*` drop shadows to cards, modals, or buttons — use surface contrast and borders instead.
- Don't pass conflicting Tailwind utilities to `pillButtonClass(...)` (add a focused variant in `primitives.ts` instead).
- Don't construct dynamic Tailwind class names like `` `text-${color}-300` `` — always use static strings so Tailwind CSS v4 includes them.
- Don't install heavy syntax-highlighting or animation packages when pure `CodeBlock` and CSS `@keyframes` already cover the need.
- Don't use `dangerouslySetInnerHTML` for snippet content, notes, titles, or tags.
