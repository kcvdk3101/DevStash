# Frontend Security & Security Testing

> Grounded in: Next.js Data Security Guide, OWASP XSS / CSRF / Frontend Security Cheat Sheets, and modern browser security standards.

## 1. Input Validation & Sanitization
- **Client validation is UX; server validation is security:** Always validate types, lengths, formats, and ownership on the backend — never assume requests originated from your UI.
- **Validate at every boundary:** Parse untrusted inputs (API responses, query strings, storage, form values) with a schema validator (e.g., Zod where installed) or strict TypeScript type-guard functions before trusting them.
- **No unsafe HTML sinks:** React escapes text in JSX by default. Avoid `dangerouslySetInnerHTML`, `innerHTML`, or `document.write` for untrusted content. If rich HTML rendering is strictly required, sanitize immediately before rendering using a maintained sanitizer (e.g., DOMPurify) with an explicit allowlist.
- **Validate dynamic URLs:** Reject `javascript:`, `vbscript:`, and untrusted `data:` schemes before binding dynamic values to `href`, `src`, or `window.open`.
- **Encode URL segments:** Always wrap dynamic path and query parameters with `encodeURIComponent(...)` when building URLs.

```ts
// ✅ Good: allow only safe HTTP(S) or same-origin relative paths
export function isSafeUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}
```

```tsx
// ❌ Bad: unvalidated href enables javascript: injection; unescaped HTML enables XSS
<a href={userInputUrl}>Open</a>
<div dangerouslySetInnerHTML={{ __html: userContent }} />
```

## 2. CSRF Protection
Cross-Site Request Forgery exploits browsers automatically attaching session cookies to cross-origin requests.

- **SameSite cookies:** Configure auth/session cookies with `SameSite=Lax` (or `Strict` for high-sensitivity flows) alongside `HttpOnly` and `Secure`.
- **Validate `Origin` / `Referer` or anti-CSRF tokens:** Every state-changing endpoint (`POST`, `PUT`, `PATCH`, `DELETE`) must verify the request origin against an explicit allowlist or require a validated CSRF token header when cross-site contexts are possible.
- **Never mutate state on `GET`:** Reserve `GET`/`HEAD` strictly for safe, idempotent reads.
- **Scope credentialed requests:** Only send `withCredentials: true` to trusted first-party API origins (never wildcard CORS origins with credentials).

## 3. Secure Authentication & Authorization
- **Cookie-based sessions over Web Storage:** Do **not** store bearer tokens, refresh tokens, or session secrets in `localStorage` or `sessionStorage` — any XSS bug can exfiltrate them. Prefer server-managed `HttpOnly`, `Secure`, `SameSite` cookies.
- **Zero-trust UI:** Hiding buttons, tabs, or client routes is purely UX. Authentication, role checks, and resource ownership MUST be enforced server-side in the API / Data Access Layer.
- **Clear client caches on auth transitions:** Call `queryClient.clear()` (and reset sensitive local/Context state) on logout or account switch so cached data from one user never leaks to the next.
- **Handle `401` safely:** Redirect to login cleanly on session expiration without triggering infinite retry or redirect loops.
- **Never ship secrets in client bundles:** Keep private API keys and signing secrets server-only; only non-sensitive public configuration belongs in `NEXT_PUBLIC_*` variables.

## 4. Content Security Policy (CSP) & Security Headers
Harden responses against XSS, clickjacking, and MIME-sniffing via `next.config.*` headers or middleware (using per-request nonces for strict script policies):

| Header | Recommended Baseline | Purpose |
| :--- | :--- | :--- |
| `Content-Security-Policy` | `default-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none';` (+ nonce-based `script-src` in strict setups) | Restrict script/resource origins and block inline/injected execution |
| `X-Content-Type-Options` | `nosniff` | Prevent MIME-type confusion attacks |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Avoid leaking full URLs/tokens in cross-origin referers |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains` (HTTPS prod) | Force HTTPS connections |
| `Permissions-Policy` | Restrict unused APIs (e.g., `camera=(), microphone=(), geolocation=()`) | Shrink browser attack surface |

```ts
// ✅ Good: baseline security headers helper (customize img-src/connect-src for actual origins)
export function applySecurityHeaders(headers: Headers, nonce?: string): void {
  const scriptSrc = nonce ? `'self' 'nonce-${nonce}' 'strict-dynamic'` : "'self'";
  headers.set(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      `script-src ${scriptSrc}`,
      "object-src 'none'",
      "base-uri 'self'",
      "frame-ancestors 'none'",
    ].join("; "),
  );
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
}
```

> Avoid adding `'unsafe-inline'` or `'unsafe-eval'` to `script-src` in production unless explicitly audited and documented as unavoidable.

## 5. Open Redirects, RSC Serialization, Hydration & Double-Submit
- **Open redirect prevention:** Validate post-login or callback redirect targets so they start with `/` and **never** `//` (protocol-relative redirect to another host); otherwise fall back to a safe internal route (e.g., `/`).
- **Minimize RSC serialization:** Next.js serializes props passed from Server Components into Client Components. Pass only minimal DTO fields needed for rendering — never pass full DB records, password hashes, tokens, or unneeded PII across the `"use client"` boundary.
- **Prevent double-submit:** Disable create, edit, delete, and toggle action buttons while their mutation is pending to avoid duplicate writes and race conditions.
- **Hydration safety:** Never access `window`, `document`, `localStorage`, or non-deterministic values (`Date.now()`, `Math.random()`) during render; confine browser-only APIs to `useEffect` or event handlers.

## 6. Security Testing Requirements
Add targeted tests whenever a feature processes untrusted strings, dynamic URLs, redirects, mutations, or session transitions:

| Threat | What to Test | Expected Assertion |
| :--- | :--- | :--- |
| **XSS injection** | Submit/render `<script>alert(1)</script>` and `<img src=x onerror=alert(1)>` | Rendered as literal text; `container.querySelector("script")` and injected `img[onerror]` are `null` |
| **URL scheme injection** | Pass `javascript:alert(1)` and `data:text/html,...` to URL validators or links | Rejected by validation or not rendered into executable `href`/`src` |
| **Open redirect** | Pass `//evil.example`, `https://evil.example`, or `/\evil.example` as `next` | Falls back safely to default internal route |
| **Double-submit race** | Trigger rapid double-click on submit/mutation button while request promise is unresolved | Button is disabled while pending and `fetch` is called **exactly once** |
| **Session cache leak** | Populate query cache, trigger logout / `401` transition | `queryClient.getQueryData(...)` is cleared and previous user data is no longer visible |

## Self-Check Checklist
- [ ] All untrusted inputs are validated at boundaries; server-side validation is never skipped in favor of client checks.
- [ ] No un-sanitized `dangerouslySetInnerHTML`, `innerHTML`, or unvalidated `href`/`src` URL schemes exist.
- [ ] Dynamic path/query parameters are encoded with `encodeURIComponent(...)`.
- [ ] Redirect targets reject protocol-relative (`//`) and external origins (open redirect safe).
- [ ] State-changing calls use non-`GET` methods, `SameSite` cookies, and scoped `withCredentials` (CSRF aware).
- [ ] No auth tokens or secrets are stored in `localStorage`/`sessionStorage` or bundled into `"use client"` modules.
- [ ] Server → Client props contain minimal DTOs only (no excess PII or internal fields).
- [ ] Security headers / CSP avoid unnecessary `'unsafe-inline'` and `'unsafe-eval'`.
- [ ] Logout clears client query caches (`queryClient.clear()`); mutation triggers disable while pending; render stays hydration-safe.
- [ ] Security test cases cover XSS inert rendering, URL/redirect validation, double-submit, and cache clearing where applicable.
