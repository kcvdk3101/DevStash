# Feature Spec: Secret Leak Guard (Pre-Save & Pre-Share Hardcoded Secret Scanner)

- **Status:** Implemented
- **Author:** KhoiVuong
- **Date:** 2026-12-30
- **GitHub Issue:** [#65](https://github.com/kcvdk3101/DevStash/issues/65) (DevStash Project #8)

## 1. Problem & Goal

### Problem
- Developers frequently paste working commands, CI snippets, or runbook notes directly into DevStash and accidentally include live API keys, access tokens, PEM private keys, database passwords, or `Authorization: Bearer` headers inside `content` or `notes`.
- Spec `015` (**Parameterized Snippets**) already provides **Level A** protection (ephemeral React state, `type="password"` inputs, and `••••` live preview masking for sensitive variable names), but it only protects runtime values typed *into* `{{variable}}` placeholders — it does **not** warn when a secret is hardcoded directly in snippet text before saving or toggling a snippet to **Public** (`/s/:shareId`).
- Because DevStash stores snippets in PostgreSQL and serves public snippets anonymously via `GET /api/public/:shareId`, a single overlooked hardcoded secret can lead to permanent exposure in the database, browser history, or a public link.

### Goal
Deliver a **purely client-side**, **linear-time `O(n)`** hardcoded secret scanner (**Level B**) across `apps/web` with **zero database schema or backend API changes in v1**:

1. **Deterministic Client-Side Scanner (`apps/web/src/lib/secretScanner.ts`):**
   - Scan both `content` and `notes` strictly in the browser (never sending raw secret values to any external service, backend endpoint, `localStorage`, `sessionStorage`, or console logs).
   - Guarantee strictly linear-time `O(n)` scanning using index-based and non-backtracking anchored passes (ReDoS-safe) over arbitrary input sizes.
   - **Rule Set v1 (Deterministic Only — no Shannon entropy heuristic):**
     1. **Provider & Format Signatures (`severity: "high"`):**
        - **PEM Private Key blocks** (`-----BEGIN ... PRIVATE KEY-----`) → `private_key`
        - **AWS Access Key IDs** (`AKIA[0-9A-Z]{16}`, `ASIA[0-9A-Z]{16}`) → `aws_auth_key`
        - **GitHub Tokens** (`ghp_`, `gho_`, `ghu_`, `ghs_`, `ghr_`, `github_pat_`) → `github_token`
        - **OpenAI API Keys** (`sk-proj-...`, `sk-...`) → `openai_api_key`
        - **Anthropic API Keys** (`sk-ant-...`) → `anthropic_api_key`
        - **Stripe Secret Keys** (`sk_live_...`, `rk_live_...`) → `stripe_secret_key`
        - **Slack Tokens** (`xoxb-...`, `xoxp-...`, `xoxa-...`, `xoxr-...`) → `slack_token`
        - **JWTs** (`eyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}`) → `jwt_token`
        - **Database / Auth Connection URIs with embedded non-empty password** (`postgres://`, `postgresql://`, `mysql://`, `mongodb://`, `mongodb+srv://`, `redis://`, `rediss://`, `amqp://`, `amqps://`) → `db_password` (extracts and replaces **only** the password span, preserving scheme, username, host, port, path, and query params)
     2. **Contextual Assignments (`severity: "medium"`):**
        - **`Authorization: Bearer <token>`** (token length `>= 16` chars) → `bearer_token`
        - **Key-Value Assignments** (`KEY=value`, `key: "value"`, `"key": "value"`) where the key contains a sensitive keyword (`api_key`, `apikey`, `secret`, `token`, `password`, `passwd`, `private_key`, `access_key`, `auth_token`, `client_secret`) and the unquoted value is `>= 8` chars → derived valid lowercase variable name guaranteed to match `SENSITIVE_VARIABLE_KEYWORDS` (fallback: `api_secret`).
   - **Spec `015` Integration Invariant:** Every generated `suggestedVarName` is guaranteed to pass `isSensitiveVariableName()` in `apps/web/src/lib/template.ts` (matching one of `secret`, `token`, `password`, `passwd`, `api_key`, `apikey`, `private_key`, `auth`), so converting a hardcoded secret immediately activates Level A (`••••` preview masking + `type="password"` + autofill suppression) in `TemplateFillBar`.
   - **Placeholder / False-Positive Allowlist:** Skip already-parameterized or dummy values so developers are not spammed with false positives:
     - Template & environment expressions: `{{...}}`, `${{...}}`, `$ENV_VAR`, `${ENV_VAR}`, `<placeholder>`
     - Common dummy literals (case-insensitive): `example`, `changeme`, `placeholder`, `your_api_key`, `your-token`, `dummy`, `fake`, `test`, `redacted`, `[redacted]`
     - Repeated mask characters (e.g., `xxxx...`, `****...`, `••••...`)
   - **Masked Preview Invariant:** Scanner output exposes only a safe masked preview (e.g., prefix + `••••` + suffix or pure `••••` for short secrets / PEM blocks), line number, field (`content` | `notes`), rule label, severity, span `[start, end)`, and `suggestedVarName`. The raw secret text is never rendered inside warning banners, dialogs, ARIA labels, or logs.

2. **Quick-Fix & Bulk Fix Helpers (`secretScanner.ts`):**
   - **`content` findings:** 1-click replace the detected secret span with `{{suggestedVarName}}`.
     - **Variable collision handling:** If two findings have the **same raw secret value** and the same base variable name, they share the same `{{var}}` name. If they have **distinct raw values** with the same base variable name, append numeric suffixes (`_2`, `_3`, ...).
   - **`notes` findings:** 1-click replace the detected secret span with `[REDACTED]` (since `notes` is rendered as plain text and does not execute Spec `015` template interpolation).
   - **Bulk `Fix all`:** Applies non-overlapping replacements in **reverse offset order** (`end` descending) so earlier indices remain valid and surrounding code, quotes, query parameters, and URI structure stay intact.

3. **Surface 1 — `SnippetFormModal` (Pre-Save Guard):**
   - Runs live scanning on `content` and `notes` inside `SnippetFormModal` (`create`, `edit`, and `duplicate` modes).
   - **Clean state (0 findings):** Zero visual change to the modal.
   - **Warning state (`>= 1` finding):** Displays a compact **live warning banner** listing detected items (field, line number, rule label, severity badge, masked preview), per-finding quick-fix button (`→ {{var}}` for `content`, `→ [REDACTED]` for `notes`), and a `Fix all` action.
   - **Elevated severity for Public snippets:** When `mode === "edit" && initialSnippet?.isPublic`, escalates the banner styling and copy from warning to danger (highlighting that saving keeps or updates secrets on a live public URL).
   - **Explicit Submit Gate:** Clicking Submit (`Save Snippet` / `Save Changes` / `Save Copy`) while unacknowledged findings exist blocks form submission, reveals/focuses a false-positive acknowledgement checkbox (e.g., *"I confirm these are not real secrets (false positives) and want to save anyway"*), and only allows saving once either all findings are fixed or the checkbox is explicitly checked.
   - **Auto-reset acknowledgement:** Any change to the set of detected findings (e.g., pasting a new secret or editing a flagged value) immediately resets the acknowledgement checkbox back to unchecked.

4. **Surface 2 — `SnippetPreview` (Pre-Share Guard):**
   - Intercepts the **Private → Public** toggle button click in `SnippetPreview` before calling `onToggleShare(snippet)`.
   - **Clean snippet (0 findings):** Publishes immediately with existing behavior (zero friction).
   - **Snippet with findings (`>= 1` finding):** Opens a focused **Pre-Share Guard dialog** listing the masked findings across `content` and `notes`, with:
     - **Primary safe CTA:** `Edit & Convert to {{var}}` — closes the dialog and triggers `onEdit(snippet)` so the user can fix secrets via `SnippetFormModal`.
     - **Explicit bypass path:** Confirmation checkbox + `Publish Anyway` button (disabled until the checkbox is checked).
     - **Safe dismiss:** `Cancel` button / `Escape` key closes the dialog without toggling visibility.
   - **Public → Private toggle:** Never blocked (making a snippet private always executes immediately).

## 2. Non-Goals (Out of Scope)

- No Prisma schema changes, SQL migrations, or new/modified Express API endpoints.
- No Shannon-entropy / high-randomness heuristic scanner in v1 (deferred to avoid false positives on hashes, UUIDs, base64 assets, and fixture IDs).
- No persisted "ignored findings" / allowlist entries stored in PostgreSQL or `localStorage`.
- No external network requests to validate whether a detected key or token is live/revoked.
- No background scanning indicators in `SnippetList` or `CommandPalette` in v1.
- No retroactive bulk scan across all existing snippets in the user's library.

## 3. Data Model Changes

None. Scanning operates purely on in-memory `content` and `notes` strings in `apps/web`.

- **Migration / Rollback Impact:** Zero database migration; rollback is a pure frontend code revert.

## 4. API Contract

No new or modified API endpoints. `apps/web` continues calling the existing endpoints via `apps/web/src/lib/api.ts`:

| Method | Path | Auth | Request | Response |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/snippets` | Yes (cookie JWT) | `{ title, language, content, notes?, tags?, isPublic?, isPinned?, collectionId? }` | `201 { snippet }` |
| `PATCH` | `/api/snippets/:id` | Yes (cookie JWT) | Partial snippet fields (including `{ isPublic }`) | `200 { snippet }` |

No scanner telemetry, raw secrets, or acknowledgement flags are sent to the backend.

## 5. Acceptance Criteria

- **AC-1: Linear-time `O(n)` deterministic secret scanner & placeholder allowlist**
  - **Given** `content` and `notes` strings containing potential credentials, placeholders, or ordinary code
  - **When** `scanSecrets(content, notes)` executes on the client
  - **Then** it detects all v1 provider/format signatures (`severity: "high"`): PEM private key blocks, AWS Access Key IDs (`AKIA`/`ASIA`), GitHub tokens (`ghp_`/`gho_`/`ghu_`/`ghs_`/`ghr_`/`github_pat_`), OpenAI keys (`sk-proj-`/`sk-`), Anthropic keys (`sk-ant-`), Stripe secret keys (`sk_live_`/`rk_live_`), Slack tokens (`xoxb-`/`xoxp-`/`xoxa-`/`xoxr-`), JWTs, and DB/auth connection URIs with embedded non-empty passwords (`postgres`, `postgresql`, `mysql`, `mongodb`, `mongodb+srv`, `redis`, `rediss`, `amqp`, `amqps`)
  - **And** it detects contextual assignments (`severity: "medium"`): `Authorization: Bearer <token>` (`>= 16` chars) and sensitive key-value assignments (`api_key`, `apikey`, `secret`, `token`, `password`, `passwd`, `private_key`, `access_key`, `auth_token`, `client_secret`) with unquoted values `>= 8` chars
  - **And** it ignores allowlisted placeholders (`{{...}}`, `${{...}}`, `$ENV_VAR`, `${ENV_VAR}`, `<placeholder>`, `example`, `changeme`, `placeholder`, `your_api_key`, `your-token`, `dummy`, `fake`, `test`, `redacted`, `[redacted]`, and repeated `x`/`*`/`•` masks)
  - **And** scanning runs in linear `O(n)` time without catastrophic backtracking (ReDoS-safe) on large inputs (e.g., 100 KB of repetitive text).

- **AC-2: Masked preview invariant & Spec `015`-compatible `suggestedVarName`**
  - **Given** one or more secrets are detected in `content` or `notes`
  - **When** scanner findings are returned and rendered in UI components
  - **Then** each finding exposes only a masked preview (never the full raw secret value in rendered text, `aria-label`, `title`, or logs), along with `field`, `line`, `ruleId`, `ruleLabel`, `severity`, `start`, `end`, and `suggestedVarName`
  - **And** every `suggestedVarName` matches the Spec `015` grammar (`^[A-Za-z_][A-Za-z0-9_-]*$`, max `64` chars) and satisfies `isSensitiveVariableName(suggestedVarName) === true` in `apps/web/src/lib/template.ts`
  - **And** colliding variable names reuse the same name when raw values match identically, and append `_2`, `_3`, ... when raw values differ.

- **AC-3: 1-click & bulk quick-fix replacements**
  - **Given** findings exist in `content` and/or `notes`
  - **When** the user clicks a per-finding quick-fix button or `Fix all`
  - **Then** `content` findings are replaced with `{{suggestedVarName}}` (preserving surrounding syntax, quotes, and DB URI scheme/user/host/port/path/query params)
  - **And** `notes` findings are replaced with `[REDACTED]`
  - **And** bulk `Fix all` applies non-overlapping replacements in reverse offset order without corrupting adjacent findings or surrounding text
  - **And** after fixing `content`, Spec `015`'s Live Detected Variables bar immediately recognizes the new `{{var}}` tokens as `· Secret`.

- **AC-4: `SnippetFormModal` live warning banner & Pre-Save submit gate**
  - **Given** a user opens `SnippetFormModal` in `create`, `edit`, or `duplicate` mode
  - **When** `content` and `notes` contain zero findings
  - **Then** no warning banner or acknowledgement control is rendered (modal stays visually unchanged)
  - **When** `content` or `notes` contain one or more findings
  - **Then** a live warning banner renders with masked previews, per-finding quick-fix buttons, and `Fix all`, updating as the user types or pastes
  - **And** clicking Save while findings remain unacknowledged blocks submission, displays and focuses the false-positive acknowledgement checkbox, and keeps the modal open with user input intact
  - **And** once the user checks the acknowledgement checkbox (or fixes all findings), Save proceeds normally
  - **And** if the detected findings change after acknowledgement, the checkbox automatically resets to unchecked.

- **AC-5: Elevated warning when editing an already-`Public` snippet**
  - **Given** a user opens `SnippetFormModal` with `mode === "edit"` and `initialSnippet.isPublic === true`
  - **When** one or more secrets are detected in `content` or `notes`
  - **Then** the warning banner escalates to high-urgency danger styling and clearly states that this snippet is currently **Public** and accessible via its share link.

- **AC-6: `SnippetPreview` Pre-Share Guard on `Private` → `Public` toggle**
  - **Given** an authenticated user views a snippet in `SnippetPreview`
  - **When** the user clicks the `Public` toggle on an already-public snippet (`Public` → `Private`)
  - **Then** it toggles to `Private` immediately without any guard dialog
  - **When** the user clicks the `Private` toggle (`Private` → `Public`) on a snippet with zero findings
  - **Then** it calls `onToggleShare(snippet)` immediately with zero friction
  - **When** the user clicks the `Private` toggle (`Private` → `Public`) on a snippet with one or more findings
  - **Then** a Pre-Share Guard modal opens listing all masked findings across `content` and `notes` without calling `onToggleShare`
  - **And** clicking `Edit & Convert to {{var}}` closes the modal and invokes `onEdit(snippet)`
  - **And** `Publish Anyway` remains disabled until the user checks the explicit confirmation checkbox; once confirmed and clicked, it invokes `onToggleShare(snippet)` and closes the modal
  - **And** clicking `Cancel` or pressing `Escape` closes the modal without changing snippet visibility.

- **AC-7: Keyboard accessibility, screen-reader semantics, & responsive layout**
  - **Given** users interact with the warning banner, acknowledgement checkbox, quick-fix buttons, or Pre-Share Guard dialog across mobile (`375px`), tablet (`768px`), and desktop (`1440px`) viewports
  - **When** navigating by keyboard or screen reader
  - **Then** live finding counts use `aria-live="polite"` / `role="alert"` appropriately, the Pre-Share Guard uses `role="dialog"`, `aria-modal="true"`, and `aria-labelledby`, focus moves into the dialog on open (and to the acknowledgement checkbox when Save is blocked), and `Escape` closes the Pre-Share Guard cleanly
  - **And** interactive buttons maintain `>= 40px` touch targets on mobile with zero horizontal page overflow.

- **AC-8: Security & privacy invariants**
  - **Given** any snippet content or notes scanned by Secret Leak Guard
  - **When** scanning, displaying warnings, applying quick-fixes, or acknowledging false positives
  - **Then** zero network requests, zero `localStorage`/`sessionStorage` writes, zero `console.log` calls with raw secrets, and zero `dangerouslySetInnerHTML`, `eval`, or `new Function` usages occur.

## 6. Edge Cases & Security

- **Overlapping Matches (Deduplication):**
  - If a broad contextual assignment (e.g., `GITHUB_TOKEN=ghp_...`) overlaps with a specific provider signature (`ghp_...`), prefer the **higher-severity / narrower provider signature** and discard the overlapping lower-severity span so quick-fix never produces nested or malformed output like `GITHUB_TOKEN={{github_token}}` broken across spans.
- **Multi-Line PEM Private Keys:**
  - Detect from `-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----` through the matching `-----END [A-Z0-9 ]*PRIVATE KEY-----` (or end of input if truncated/incomplete while still flagging high severity) and mask the entire block as `-----BEGIN ... PRIVATE KEY----- [••••]`.
- **Database URI Parsing:**
  - Handle optional usernames, special characters in passwords, ports, paths, and query parameters (e.g., `postgresql://admin:P@ssw0rd!@db.internal:5432/prod?sslmode=require` → locate the last `@` before host/path delimiter when scanning authority segment).
  - Skip URIs with empty passwords (`postgres://admin:@localhost/db`) or already-parameterized passwords (`postgres://admin:{{db_password}}@localhost/db`, `postgres://admin:$DB_PASS@localhost/db`).
- **Already-Parameterized Values:**
  - Values containing `{{...}}` (Spec `015` syntax), `${{...}}` (GitHub Actions), `$VAR`, or `${VAR}` must not trigger false-positive findings.
- **Large Input & ReDoS Safety:**
  - Use monotonic index scanning and simple bounded linear regexes (avoid nested quantifiers like `(a+)+` or unbounded dot-star backtracking across lines). Benchmark/test on a 100 KB synthetic snippet in `secretScanner.test.ts`.
- **Rapid Paste + Immediate Submit:**
  - Compute `scanSecrets(content, notes)` synchronously inside `useMemo` (not a debounced `useEffect`) so clicking Save immediately after pasting a secret always evaluates the latest input and cannot bypass the gate.
- **Switching Snippets While Pre-Share Guard Is Open:**
  - Automatically close the Pre-Share Guard dialog and reset its confirmation checkbox whenever `snippet?.id` changes so confirming on snippet A can never accidentally publish snippet B.
- **Disabled Save / Pending Guard:**
  - Quick-fix buttons, `Fix all`, and acknowledgement checkbox are disabled while `saving === true` to prevent mid-flight mutations.
- **No `onEdit` Callback in `SnippetPreview`:**
  - If `SnippetPreview` is rendered without `onEdit`, hide or omit the `Edit & Convert to {{var}}` button cleanly while keeping `Cancel` and the gated `Publish Anyway` flow working.

## 7. Test Plan

- [ ] Unit tests in `apps/web/tests/secretScanner.test.ts`:
  - Detects every v1 provider signature (PEM, AWS `AKIA`/`ASIA`, GitHub `ghp_`/`github_pat_`, OpenAI `sk-`/`sk-proj-`, Anthropic `sk-ant-`, Stripe `sk_live_`/`rk_live_`, Slack `xoxb-`/`xoxp-`, JWT, DB URIs with passwords).
  - Detects `Authorization: Bearer <token>` and sensitive key-value assignments (`ENV`, YAML, JSON).
  - Ignores all allowlisted placeholders (`{{var}}`, `${{ secrets.X }}`, `$VAR`, `${VAR}`, `<placeholder>`, `changeme`, `example`, `your_api_key`, `redacted`, `[redacted]`, repeated `x`/`*`/`•`).
  - Verifies DB URI quick-fix replaces only the password span (preserving scheme, user, host, port, path, and query params), and handles already-parameterized or empty-password URIs.
  - Verifies overlapping match resolution (provider signature wins over generic key-value match).
  - Verifies `suggestedVarName` always passes `isSensitiveVariableName()` and Spec `015` grammar; verifies collision suffixing (`_2`, `_3`) vs. identical-value reuse.
  - Verifies masked preview never leaks the full raw secret value.
  - Verifies bulk `Fix all` reverse-offset replacement across multiple `content` and `notes` findings.
  - Verifies linear-time performance on a 100 KB input string.
- [ ] Component tests in `apps/web/tests/`:
  - `SnippetFormModal`: clean state renders no warning; live banner appears on paste; per-finding fix converts `content` to `{{var}}` and `notes` to `[REDACTED]`; `Fix all` clears banner and populates Spec `015` Live Detected Variables bar; Save is blocked until fixed or checkbox acknowledged; acknowledgement resets when findings change; elevated danger styling renders when `mode === "edit" && initialSnippet.isPublic`.
  - `SnippetPreview`: `Public` → `Private` toggles immediately; `Private` → `Public` on clean snippet toggles immediately; `Private` → `Public` on snippet with findings opens Pre-Share Guard modal with masked findings; `Edit & Convert to {{var}}` invokes `onEdit`; `Publish Anyway` stays disabled until checkbox checked; `Cancel`/`Escape` dismisses without toggling; switching `snippet.id` closes guard and resets checkbox.
- [ ] Verification suite:
  - `pnpm typecheck`
  - `pnpm lint`
  - `pnpm test`
