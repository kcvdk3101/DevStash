# Feature Spec: Parameterized Snippets (`{{variable}}` Dynamic Fill & Copy)

- **Status:** Implemented
- **Author:** KhoiVuong
- **Date:** 2026-12-29
- **GitHub Issue:** [#63](https://github.com/kcvdk3101/DevStash/issues/63) (DevStash Project #8)

## 1. Problem & Goal

### Problem
- Today, DevStash stores and displays snippets (Bash, SQL, Docker, YAML, Terraform, etc.) as static text. Developers who reuse parameterized commands must copy the snippet into a terminal or editor, manually replace placeholders (e.g., environment, host, container name, date, token), and risk syntax mistakes or accidentally running an unedited command.
- Snippets often contain real template syntax from other ecosystems — such as GitHub Actions `${{ secrets.X }}`, Go/Helm `{{ .Values.foo }}`, or JSX `style={{ color: 'red' }}` — so naive regex replacement would produce false positives and corrupt copied code.
- Developers also frequently paste sensitive runtime values (`api_key`, `token`, `password`, etc.) when filling commands. Without ephemeral handling and preview masking, secrets could leak via screen sharing or browser storage.

### Goal
Deliver a **purely client-side** Parameterized Snippets experience across `apps/web` with **zero database schema or backend API changes in v1**:
1. **Conflict-Safe, Linear-Time Template Engine (`apps/web/src/lib/template.ts`):**
   - Scan `snippet.content` in a single `O(n)` pass (no backtracking regexes / ReDoS-safe) to detect placeholders without modifying the stored raw snippet.
   - Supported placeholder forms:
     - `{{var}}` — text input (unfilled value keeps literal `{{var}}` in preview and copied output for shell safety).
     - `{{var=default}}` — text input pre-filled with `default`.
     - `{{env:staging|prod}}` — `<select>` dropdown with `|`-separated options (minimum 2 non-empty trimmed options; defaults to the first option).
     - System tokens (auto-resolved on the client without user input fields):
       - `{{date}}` — current local date formatted as `YYYY-MM-DD`.
       - `{{uuid}}` — generated via `crypto.randomUUID()` (with a safe client-only fallback if unavailable in older environments) plus a `Regenerate` button.
   - **Grammar & Conflict-Avoidance Rules:**
     - Variable name must match `^[A-Za-z_][A-Za-z0-9_-]*$` and be at most `64` characters long.
     - No leading or trailing whitespace immediately inside `{{` and `}}`.
     - No nested `{{...}}` delimiters.
     - Ignore any `{{...}}` immediately preceded by `$` (avoids GitHub Actions `${{ secrets.X }}`).
     - Reject dot-paths and JS object syntax (e.g., Go/Helm `{{ .Values.foo }}`, JSX `{{ color: 'red' }}`) because they contain leading spaces, dots, or colons/quotes not matching the `var:opt1|opt2` grammar.
     - **System token precedence:** `date` and `uuid` written as bare `{{date}}` / `{{uuid}}` resolve as system tokens; `{{date=...}}` or `{{date:a|b}}` are treated as ordinary user-defined variables with explicit default/options.
     - **Deduplication:** Repeated placeholders sharing the same variable name render **one** input control; the **first occurrence** defines the field kind, default value, and dropdown options; all occurrences interpolate simultaneously.
     - **No escape syntax (`\{{var}}`) in v1.**
2. **Secret Leak Guard — Level A (Ephemeral & Masked):**
   - Store all filled variable values strictly in ephemeral React state (never written to `localStorage`, `sessionStorage`, URL query/hash, React Query cache, or API requests). Clear values on snippet switch, command palette close, or unmount.
   - Detect sensitive variable names via case-insensitive substring match against: `secret`, `token`, `password`, `passwd`, `api_key`, `apikey`, `private_key`, `auth`.
   - For sensitive fields:
     - Default the input to `type="password"` with an accessible Show/Hide toggle (`aria-label`, `aria-pressed`).
     - Mask any non-empty filled value as `••••` in the live code preview (`CodeBlockContent`), while **Copy Filled** writes the real unmasked value to the clipboard.
3. **Shared State Hook & UI Component:**
   - `apps/web/src/hooks/useSnippetTemplate.ts` — manages parsed fields, ephemeral values, client-only `date` / `uuid` generation (hydration-safe), `resetValues`, `regenerateUuid`, sensitive masking for preview, and unmasked output for clipboard copy.
   - `apps/web/src/components/TemplateFillBar.tsx` — compact, responsive, keyboard-accessible form bar reusable across `SnippetPreview`, `CommandPalette`, and `PublicShareView`.
4. **Surface Integration (Option 1):**
   - **`SnippetPreview` (`apps/web/src/components/SnippetPreview.tsx`):** Render `TemplateFillBar` above `CodeBlock` only when `≥ 1` placeholder is detected (static snippets remain visually unchanged). Live preview updates as the user types. Keep primary **Copy Filled** and secondary **Copy Raw** solely inside `CodeBlockHeader` (no duplicated copy buttons in `TemplateFillBar`); `TemplateFillBar` hosts variable inputs, `Reset`, and `Regenerate` (only when `{{uuid}}` is present).
   - **`CommandPalette` (`apps/web/src/components/CommandPalette.tsx`):** Keep existing instant copy for static snippets. For parameterized snippets, show a `Fill & Copy` trigger; pressing `⌘/Ctrl+Enter` or clicking `Fill & Copy` transitions to an **inline Fill & Copy sub-view** inside the palette (auto-focus first input, `Tab` navigates fields, `Enter` or `⌘/Ctrl+Enter` copies filled output & closes palette, `Esc` returns to search results without closing palette and clears temporary values). Because `CommandPalette` does not render a full `CodeBlockHeader`, its inline sub-view footer retains `Copy Filled` and secondary `Copy Raw`.
   - **`PublicShareView` (`apps/web/src/components/PublicShareView.tsx`):** Reuse `TemplateFillBar` + live preview locally in the visitor's browser (read-only, zero auth or API calls). For parameterized public snippets, place primary **Copy Filled** and secondary **Copy Raw** solely inside `CodeBlockHeader` (removing duplicate copy buttons from the top-right page header and `TemplateFillBar`); static public snippets retain existing copy behavior.
   - **`SnippetFormModal` (`apps/web/src/components/SnippetFormModal.tsx`):** Improve template discoverability during Create / Edit / Duplicate by rendering a Quick-Insert chip bar (`+ {{var}}`, `+ {{var=default}}`, `+ {{env:staging|prod}}`, `+ {{date}}`, `+ {{uuid}}`) directly above the `Snippet content` `<textarea>` (wrapping selected text into `{{var=<selected>}}` when using `+ {{var}}`) and a Live Detected Variables bar directly below it (showing syntax hint when empty, or live parsed badges including `enum`, `= default`, `· Secret`, `date (system)`, `uuid (system)`, and `${{ ... }} ignored safely`).
   - **`SnippetList` (`apps/web/src/components/SnippetList.tsx`):** Surface compact, design-system-aligned micro-signals on the right side of the card title row — a sky `{{}}` pill (`aria-label="Template variables"`) when parameterized and an emerald `Globe` icon badge (`aria-label="Public"`) when public — without adding vertical height or cluttering static private cards.
   - **Idempotent Seed Templates (`apps/api/prisma/seed.ts`):** Seed 20 practical parameterized sample snippets (tagged `#template`) across all 18 supported languages (2 each for `bash` and `sql`, 1 each for the remaining 16) for `SEED_USER_EMAIL` (defaulting to `dev@devstash.local`).

## 2. Non-Goals (Out of Scope)

- No Prisma schema changes, SQL migrations, or new/modified Express API endpoints.
- No persistence of filled variable values (`localStorage`, `sessionStorage`, URL params, cookies, or DB).
- No hardcoded secret scanner on snippet create/edit/public-share (Level B is deferred to a separate spec if needed).
- No nested templates, conditionals, loops, formatters/filters, or math expressions.
- No escape syntax (`\{{var}}`) in v1.
- No inline editing of the underlying snippet template text inside `SnippetPreview` (use `SnippetFormModal` from Spec 014).

## 3. Data Model Changes

None. Templates are parsed directly from the existing `Snippet.content` string (`String` in `apps/api/prisma/schema.prisma`).

- **Seed Data Update Only:** `apps/api/prisma/seed.ts` appends 20 idempotent parameterized sample snippets across all 18 languages (deduplicated by `title`, scoped to `SEED_USER_EMAIL` or default `dev@devstash.local`).
- **Migration / Rollback Impact:** Zero database migration; rollback is a pure code revert (and optional cleanup of seeded demo rows).

## 4. API Contract

No new endpoints or backend contract changes. The frontend consumes existing endpoints via `apps/web/src/lib/api.ts`:

| Method | Path | Auth | Request | Response |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/snippets` | Yes (cookie JWT) | Existing query params (`q`, `lang`, `tag`, `collectionId`, `cursor`, `limit`) | `200 { items, total, nextCursor, hasMore }` |
| `GET` | `/api/snippets/:id` | Yes (cookie JWT) | Path param `id` | `200 { snippet }` |
| `GET` | `/api/public/:shareId` | No | Path param `shareId` | `200 { snippet }` |

No filled variable values are ever sent to the backend.

## 5. Acceptance Criteria

- **AC-1: Linear-time placeholder parser & conflict avoidance**
  - **Given** a snippet's `content` string containing valid and non-matching brace expressions
  - **When** the template parser scans `content` in a single linear pass
  - **Then** it recognizes `{{var}}`, `{{var=default}}`, `{{env:opt1|opt2}}` (≥2 non-empty options), and system tokens `{{date}}` / `{{uuid}}` matching `^[A-Za-z_][A-Za-z0-9_-]*$` (max 64 chars) with no leading/trailing spaces and no nesting
  - **And** it ignores GitHub Actions `${{ secrets.X }}`, Go/Helm `{{ .Values.foo }}`, JSX `{{ color: 'red' }}`, malformed `{{env:}}` / `{{env:onlyone}}`, and names exceeding 64 chars, keeping them verbatim as literals
  - **And** duplicate variable names are deduplicated into one field definition where the first occurrence determines type, default value, and options.

- **AC-2: Safe interpolation, live preview, unfilled-variable safety, `Reset`, & `{{uuid}}` regeneration**
  - **Given** a snippet has one or more recognized placeholders
  - **When** the user fills values, clears a field, selects an option, clicks `Reset`, or clicks `Regenerate` (for `{{uuid}}`)
  - **Then** all occurrences of each variable interpolate synchronously into the live preview (using `{{date}}` as `YYYY-MM-DD` and `{{uuid}}` from `crypto.randomUUID()` with safe fallback)
  - **And** any unfilled `{{var}}` remains literal `{{var}}` in the rendered preview and copied output
  - **And** `Reset` restores all inputs to their defaults (empty for `{{var}}`, `default` for `{{var=default}}`, first option for `{{env:a|b}}`), while `Regenerate` generates a new UUID only for `{{uuid}}` without resetting other inputs.

- **AC-3: `SnippetPreview` Fill Bar, `Copy Filled`, & `Copy Raw`**
  - **Given** an authenticated user views a snippet in `SnippetPreview`
  - **When** the snippet contains zero recognized placeholders
  - **Then** no Fill Bar is rendered and `SnippetPreview` remains visually unchanged
  - **When** the snippet contains at least one recognized placeholder
  - **Then** a compact `TemplateFillBar` renders above `CodeBlock` with inputs for user variables, `Reset`, and `Regenerate` (when `{{uuid}}` is present), while primary `Copy Filled` and secondary `Copy Raw` render solely in `CodeBlockHeader` (not duplicated inside `TemplateFillBar`)
  - **And** `Copy Filled` copies the interpolated output (with real values for sensitive fields), while `Copy Raw` always copies the untouched `snippet.content`
  - **And** if clipboard copy fails, an accessible error message is shown without clearing user-entered values.

- **AC-4: Secret Leak Guard (Mức A) — ephemeral state & sensitive-variable masking**
  - **Given** a placeholder name matches a sensitive keyword case-insensitively (`secret`, `token`, `password`, `passwd`, `api_key`, `apikey`, `private_key`, `auth`)
  - **When** rendered in `TemplateFillBar` and live code preview
  - **Then** its input defaults to `type="password"` with an accessible Show/Hide toggle button (`aria-label` / `aria-pressed`), and uses browser autofill-suppression attributes (`autoComplete="new-password"`, `data-1p-ignore="true"`, `data-lpignore="true"`) — with `autoComplete="off"`, `data-1p-ignore="true"`, `data-lpignore="true"` on non-sensitive text inputs — so password managers do not autofill adjacent fields
  - **And** its filled value is masked as `••••` in the live code preview while `Copy Filled` writes the real unmasked value to the clipboard
  - **And** all filled variable values live strictly in ephemeral React state (never written to `localStorage`, `sessionStorage`, URL params, or API requests) and are cleared when switching snippets, closing the command palette, or unmounting.

- **AC-5: `CommandPalette` (`⌘/Ctrl+K`) inline Fill & Copy sub-view**
  - **Given** a user searches snippets in `CommandPalette`
  - **When** a static snippet (no placeholders) is copied via `⌘/Ctrl+Enter` or `Copy`
  - **Then** it copies immediately with existing behavior
  - **When** a parameterized snippet is triggered via `⌘/Ctrl+Enter` or `Fill & Copy`
  - **Then** the palette transitions to an inline Fill & Copy sub-view (auto-focusing the first input, with `Tab` navigating fields and a secondary `Copy Raw` action)
  - **And** pressing `Enter` or `⌘/Ctrl+Enter` (or clicking `Copy Filled`) copies the interpolated output and closes the palette
  - **And** pressing `Esc` returns to the search results list without closing the palette (a second `Esc` closes the palette) and clears the temporary filled values.

- **AC-6: `PublicShareView` (`/s/:shareId`) local Fill & Copy support**
  - **Given** an anonymous or authenticated visitor opens a public share link `/s/:shareId`
  - **When** the shared snippet contains at least one recognized placeholder
  - **Then** `PublicShareView` renders the shared `TemplateFillBar` (inputs, `Reset`, `Regenerate` if `{{uuid}}`, and Secret Leak Guard masking) above `CodeBlock` with live preview, and renders primary `Copy Filled` and secondary `Copy Raw` solely in `CodeBlockHeader` (not duplicated in the top-right page header or `TemplateFillBar`)
  - **And** all parsing, filling, and copying execute locally in the visitor's browser with zero authentication or API writes.

- **AC-7: Keyboard accessibility & screen-reader semantics**
  - **Given** a user navigates `TemplateFillBar` or the `CommandPalette` inline Fill & Copy sub-view using keyboard and assistive technology
  - **When** focusing inputs, dropdowns, Show/Hide toggles, `Reset`, `Regenerate`, `Copy Filled`, or `Copy Raw`
  - **Then** every control has an explicit `<label>` or `aria-label`, clear focus indicator, proper `type`/`aria-pressed` states, and status announcements (`role="status"` / `role="alert"`) for copy feedback and errors
  - **And** `Tab` order follows visual reading order without keyboard traps.

- **AC-8: Responsive layout, hydration safety, & security invariants**
  - **Given** `SnippetPreview`, `CommandPalette`, and `PublicShareView` render across mobile (`375px`), tablet (`768px`), and desktop (`1440px`) viewports
  - **When** users fill variables, toggle secret visibility, or copy output
  - **Then** there is zero horizontal page overflow and touch targets remain reachable (`>= 40px` on mobile)
  - **And** no `dangerouslySetInnerHTML`, `eval`, or `new Function` is used, template scanning is strictly linear-time `O(n)` (ReDoS-safe), and `{{date}}` / `{{uuid}}` are initialized only in client effects/state (never causing SSR hydration mismatches).

- **AC-9: `SnippetFormModal` template authoring UX (Quick-Insert & Live Detected Variables)**
  - **Given** a user opens `SnippetFormModal` in `create`, `edit`, or `duplicate` mode
  - **When** `content` contains zero recognized placeholders
  - **Then** the Quick-Insert chip bar (`+ {{var}}`, `+ {{var=default}}`, `+ {{env:staging|prod}}`, `+ {{date}}`, `+ {{uuid}}`) renders above the `Snippet content` `<textarea>` and a concise syntax hint renders below it
  - **When** the user clicks a Quick-Insert chip (or selects text and clicks `+ {{var}}`)
  - **Then** the chip inserts the template expression at the cursor position (wrapping non-empty selection as `{{var=<selected>}}` for `+ {{var}}`), and all chip buttons remain disabled while saving
  - **When** `content` contains one or more recognized placeholders
  - **Then** the Live Detected Variables bar updates synchronously to display the detected count and badges for each field (`enum`, `= default`, `· Secret`), system tokens (`date (system)`, `uuid (system)`), and a subtle `${{ ... }} ignored safely` notice when `${{` is present.

## 6. Edge Cases & Security

- **ReDoS Prevention:** The parser in `apps/web/src/lib/template.ts` must use index-based scanning (`indexOf("{{")`, `indexOf("}}")`) instead of nested/quantified regular expressions, guaranteeing `O(n)` runtime on arbitrary or very large snippet content.
- **Unclosed & Nested Braces:**
  - Unclosed `{{foo` without matching `}}` is treated as literal text.
  - Nested `{{outer={{inner}}}}` or `{{a{{b}}}}`: when scanning the inner body between `{{` and the next `}}`, encountering another `{{` discards the outer start marker and advances to the inner `{{` so `{{b}}` can still be parsed cleanly while preserving literal outer text.
- **Malformed Enum / Default Syntax:**
  - `{{env:}}`, `{{env:single}}`, `{{env:a|}}`, or `{{env:|b}}` (fewer than 2 non-empty options after trimming) are treated as literal text.
  - `{{var=}}` is valid with an empty default string (`""`), behaving like an empty text input unless the user enters a value.
  - `{{var=a=b}}` splits on the **first** `=` so the default value is `"a=b"`.
  - Default values and enum options containing `}` are not possible since scanning stops at the first `}}`; whitespace inside defaults (e.g., `{{greeting=hello world}}`) is preserved as entered.
- **Duplicate Variable Precedence:**
  - If a snippet contains `{{env:staging|prod}}` followed later by `{{env}}` or `{{env=dev}}`, only one dropdown field `env` is rendered with options `["staging", "prod"]` defaulting to `"staging"`, and every `{{env}}` / `{{env:staging|prod}}` / `{{env=dev}}` occurrence interpolates the selected value.
- **Sensitive Variable Masking vs. Clipboard:**
  - Masking applies only to the visual live preview string (replacing non-empty values of sensitive fields with `••••`). Empty/unfilled sensitive fields still display literal `{{token}}` so the user can see what remains unfilled.
  - Clicking Show/Hide on a sensitive input toggles `type="password"` ↔ `type="text"` on that input only; the live preview continues masking with `••••` to reduce shoulder-surfing / screenshot leaks (or follows the masked preview invariant defined in AC-4).
  - Browser password managers may ignore `autoComplete="off"` on a text input adjacent to a `type="password"` field and autofill saved credentials/emails. Sensitive inputs use `autoComplete="new-password"` alongside `data-1p-ignore="true"` and `data-lpignore="true"`, and non-sensitive text inputs include `data-1p-ignore="true"` and `data-lpignore="true"`.
  - Switching snippets (`snippet.id` change), closing `CommandPalette`, or unmounting immediately drops all filled values from React state.
- **SSR & Hydration Safety:**
  - `{{date}}` and `{{uuid}}` must not be computed directly during initial SSR render where server/client time or randomness would diverge. Initialize them inside a client effect (`useEffect`) or lazy client-only hydration state, keeping literal `{{date}}` / `{{uuid}}` briefly until hydrated (or resolving immediately when mounted client-side in `CommandPalette`).
  - `generateUuid()` uses `globalThis.crypto?.randomUUID?.()` with a safe non-predictable fallback via `globalThis.crypto.getRandomValues` if `randomUUID` is unavailable.
- **XSS Safety:**
  - Interpolated values are rendered purely as React text nodes inside `CodeBlockContent` (Prism JSX tokenization), never via `dangerouslySetInnerHTML`, `eval`, or `new Function`.
- **Snippet With Only System Tokens:**
  - If a snippet contains only `{{date}}` and/or `{{uuid}}` (no user text/select inputs), `TemplateFillBar` still renders a minimal bar with `Regenerate UUID` (when `{{uuid}}` is present) while `Copy Filled` and `Copy Raw` remain solely in `CodeBlockHeader` on `SnippetPreview` and `PublicShareView`.
  - In `CommandPalette`, pressing `⌘/Ctrl+Enter` on a system-token-only snippet still opens the compact inline Fill & Copy sub-view (showing the resolved `date`/`uuid` status, `Regenerate` if `{{uuid}}`, `Copy Filled`, and `Copy Raw`) so the user can inspect or regenerate before copying.
- **Clipboard Failure Retention:**
  - If `navigator.clipboard.writeText` fails or is denied, display an accessible error (`role="alert"` / `role="status"`), keep the `CommandPalette` open in the inline sub-view, and preserve all user-entered variable values so they can retry or manually copy.
- **Public Share Auth & Data Boundary:**
  - `PublicShareView` runs entirely on the public snippet payload already returned by `GET /api/public/:shareId`. No authenticated API endpoints are called and no variables are persisted server-side.
- **Input Keydown Conflict in `CommandPalette`:**
  - While inside the inline Fill & Copy sub-view, `Escape` stops at returning to the search results view (does not trigger the global palette close handler until pressed a second time on the search view). `Enter` inside a `<select>` or on secondary buttons (`Copy Raw`, `Reset`, `Regenerate`, Show/Hide) activates that control rather than accidentally triggering `Copy Filled` and closing the palette.

## 7. Test Plan

- [ ] Unit tests in `apps/web/tests/template.test.ts`:
  - Parses `{{var}}`, `{{var=default}}`, `{{var=a=b}}`, `{{var=}}`, `{{env:staging|prod}}`, `{{date}}`, `{{uuid}}`, and deduplication precedence.
  - Ignores `${{ secrets.X }}`, `{{ .Values.foo }}`, `{{ color: 'red' }}`, `{{env:}}`, `{{env:onlyone}}`, `{{env:a|}}`, names `> 64` chars, leading/trailing spaces, unclosed `{{foo`, and nested `{{a{{b}}}}`.
  - Handles system token vs. user-variable override (`{{date=2026-01-01}}`).
  - Verifies `isSensitiveVariableName` for all 8 keywords (case-insensitive) and non-matches.
  - Verifies interpolation leaves unfilled `{{var}}` verbatim, masks sensitive values in preview as `••••`, and outputs unmasked values for clipboard copy.
  - Verifies `O(n)` behavior on large input strings containing repeated unmatched `{{` markers.
- [ ] Component & hook tests in `apps/web/tests/`:
  - `TemplateFillBar`: text input, default value, select dropdown, `Reset`, `Regenerate` (UUID only), sensitive `type="password"` + Show/Hide toggle (`aria-pressed`), `Copy Filled` vs. `Copy Raw`, and accessible labels.
  - `SnippetPreview`: static snippet renders no Fill Bar; parameterized snippet renders Fill Bar, updates live preview (masked for sensitive vars), copies filled vs. raw, retains values on clipboard error, and clears values when switching snippets.
  - `CommandPalette`: static snippet retains instant copy; parameterized snippet opens inline Fill & Copy sub-view on `⌘/Ctrl+Enter` or `Fill & Copy` button, auto-focuses first input, `Enter`/`⌘+Enter` copies filled & closes palette, first `Esc` returns to results & clears temp values, second `Esc` closes palette, `Copy Raw` works, clipboard error keeps sub-view open.
  - `PublicShareView`: parameterized public snippet renders Fill Bar, live masked preview, `Copy Filled`, and `Copy Raw` without auth calls.
  - `SnippetFormModal`: Quick-Insert chips insert at cursor and wrap selection with `+ {{var}}`, Live Detected Variables bar switches between syntax tip and parsed badges (`enum`, `= default`, `· Secret`, `date`, `uuid`, `${{ ... }} ignored safely`), and chips are disabled while saving.
  - `SnippetList`: compact `Template variables` (`{{}}`) and `Public` (`Globe`) micro-signals render accurately for all 4 combinations (`private+static`, `public+static`, `private+template`, `public+template`).
  - `TemplateFillBar`: autofill-suppression attributes (`autoComplete="new-password"`, `data-1p-ignore="true"`, `data-lpignore="true"`) asserted on sensitive and non-sensitive inputs.
- [ ] Seed verification:
  - `pnpm db:seed` (twice) confirming 20 new templates inserted across all 18 languages and `Added 0 new snippets` on the second run.
- [ ] Verification suite:
  - `pnpm typecheck`
  - `pnpm lint`
  - `pnpm test`
  - `pnpm build`
- [ ] Manual smoke check:
  - Viewports `375px`, `768px`, `1440px` across `SnippetPreview`, `CommandPalette`, and `/s/[shareId]`.
  - Verify keyboard-only flow (`⌘K` → `↓` → `⌘+Enter` → `Tab` → `Enter` → `Esc`), no storage writes in DevTools (`localStorage`/`sessionStorage`), and zero console/hydration warnings.
