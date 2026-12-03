---
name: senior-review
description: >-
  Use this skill when the user asks to review changes, check code quality before a PR,
  or audit security, performance, and test coverage in DevStash.
---

# Senior Code Review

Perform a thorough, constructive review of the current diff or specified files.

## Checklist
1. **Correctness & Edge Cases:** Null/undefined handling, race conditions, pagination bounds, ownership checks (`userId === req.user.id`).
2. **Security:** No `passwordHash` leaks, Zod validation on all inputs, `HttpOnly` cookie flags, no raw SQL string interpolation.
3. **Code Quality:** No duplicated logic, shallow nesting, clear error codes, no `any` types.
4. **Tests:** Verify every new behavior and failure mode has a test.
5. **Verification:** Run `pnpm lint`, `pnpm typecheck`, and `pnpm test` and report exact results.

## Output Format
Group findings by severity: **Must Fix**, **Should Improve**, and **Nice to Have**, citing exact file paths and line numbers.
