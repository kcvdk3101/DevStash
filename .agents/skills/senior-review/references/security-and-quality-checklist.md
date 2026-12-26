# Security & Quality Checklist (DevStash)

## Security
- [ ] Private routes use `requireAuth`; ownership compares against `req.user.userId`
      (`403 FORBIDDEN` for other owners, `404 NOT_FOUND` for missing). IDOR: never trust ids alone.
- [ ] `req.body`, `req.query`, `req.params` parsed by Zod at the boundary.
- [ ] Responses go through serializers; no `passwordHash`, no raw Prisma rows.
- [ ] Cookie `devstash_token` is `HttpOnly`, `SameSite=Lax`, `secure` in production; JWT secret
      enforced (>= 32 chars) in production.
- [ ] No raw SQL string interpolation (`$queryRawUnsafe` with user input).
- [ ] Web: no `dangerouslySetInnerHTML` with user content; user text rendered as text.
- [ ] Web: every `fetch` goes through `request<T>()` (`credentials: "include"`).

## Architecture & performance red flags
Web (`apps/web`):
- [ ] God component: > ~200 lines, > ~5 `useState`, or `fetch` + handlers + large JSX in one file.
- [ ] `useEffect` that only copies props/state into other state or resets multi-field forms (derive during render or mount a keyed inner form body instead; never mutate `ref.current` during render).
- [ ] State kept too high (typing re-renders the whole list); missing debounce on search.
- [ ] `"use client"` on a whole page where only leaves need it; index used as list `key`.

API (`apps/api`):
- [ ] Fat route file/handler (> ~150 / ~30 lines) with inline business rules.
- [ ] Unbounded `findMany()` then JS `.filter()`/`.slice()` instead of `where`/`skip`/`take`.
- [ ] Queries inside loops (N+1); over-fetching columns; missing `@@index` for hot filters.
- [ ] Hand-written error JSON instead of `AppError` + `next(err)`.
- [ ] Seed/batch scripts deduplicating only per `userId` while inserting hardcoded values into table-wide `@unique` columns (`P2002` risk across users or renames).

## Docs, GitHub Templates & Repo Config
- [ ] **Source-of-truth parity:** Every claim about CI path-filters, scripts, or requirements matches `.github/workflows/ci.yml`, `package.json`, and `README.md`; no hardcoded mutable patch versions outside their canonical file.
- [ ] **Platform click & render semantics:** Links to GitHub Issue Forms use `/issues/new?template=<file>.yml` (not raw `.yml` blob links); `textarea` fields expecting screenshots/Markdown do **not** set `render: <lang>` (which wraps the entire field in a code fence and breaks image rendering).
- [ ] **Template schema & labels:** Every GitHub Issue Form field has a unique `id`, valid YAML syntax, and `labels` verified against existing repo labels (`gh label list`).
- [ ] **Public security hygiene:** Public issue forms do not invite vulnerability disclosure without a private reporting warning; logs/screenshots prompts remind users to strip secrets/tokens.
- [ ] **Contributor persona fit:** External contributor instructions include forking before branching; title conventions match `AGENTS.md`.

## Tests
- [ ] New behavior has a happy-path test and each failure mode (`400`, `401`, `403`/`404`) has one.
- [ ] Web: Loading, Empty, and Error+Retry states covered.
- [ ] Tests are deterministic (no reliance on prior test order or wall clock).

## Verification
`pnpm lint`, `pnpm typecheck`, `pnpm test` (and `pnpm build` for UI changes): quote exact results.
