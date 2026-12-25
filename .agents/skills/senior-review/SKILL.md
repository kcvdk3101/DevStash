---
name: senior-review
description: >-
  Performs a severity-grouped senior code review of the current diff or given files in DevStash,
  covering correctness, security, architecture and performance, and test coverage. Use when the user
  asks to review changes, check quality before a PR, or audit security, performance, or tests.
---

# Senior Code Review

Review the current diff (`git diff`) or the specified files. Detailed checks are in
[security-and-quality-checklist.md](./references/security-and-quality-checklist.md).

## Checklist
1. **Correctness & edge cases:** null handling, race conditions, pagination bounds, and ownership
   checks (`existing.userId === req.user.userId`, note: `userId`, not `id`).
2. **Security:** no `passwordHash` leaks, Zod validation on all inputs, `HttpOnly`/`SameSite=Lax` cookie,
   no raw SQL interpolation, no XSS sinks.
3. **Architecture & performance:** web god components (logic mixed with UI), redundant `useEffect`,
   state not colocated; api fat route handlers, unbounded `findMany()` filtered in JS, N+1 queries.
4. **Code quality:** no duplicated logic, shallow nesting, clear error codes, no `any`.
5. **Docs, GitHub templates & repo config:** verify claims against source-of-truth files, real GitHub
   click/render semantics, public security disclosure hygiene, and external contributor usability.
6. **Tests:** every new behavior and failure mode is covered.
7. **Verification:** run `pnpm lint`, `pnpm typecheck`, `pnpm test` and report exact results.

## Output format
Group findings by **Must Fix**, **Should Improve**, **Nice to Have**, citing exact file paths and
line numbers. Judge the diff only; do not edit files unless the user approves.
