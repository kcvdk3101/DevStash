# Test Plan: <Feature Name>

- **Spec:** `docs/specs/NNN-slug.md`
- **Branch / PR:** `<branch-name>` / `PR #<number>`
- **Review Context:** Isolated (Spec + `git diff main...HEAD` + Hand-off)

## AC Traceability Matrix
| AC | Automated Test / Manual Check | Result | Notes |
| :--- | :--- | :--- | :--- |
| `AC-1` | `<test file :: test name>` | Pass / Fail | |

## Automated Checks
- [ ] `pnpm lint`
- [ ] `pnpm typecheck`
- [ ] `pnpm test`
- [ ] `pnpm build`

## Integration Test Cases (`apps/api`)
- [ ] Happy path returns expected status & serialized payload
- [ ] Invalid payload returns `400 VALIDATION_ERROR`
- [ ] Unauthenticated request returns `401 UNAUTHORIZED`
- [ ] Cross-user access returns `403 FORBIDDEN` (IDOR check via `req.user!.userId`)
- [ ] Missing resource returns `404 NOT_FOUND`

## UI / Manual Verification (`apps/web`)
- [ ] Loading, empty, and error (+ Retry) states render cleanly
- [ ] Session persists across page reload

## QA Verdict
- **Status:** Approved | Changes Requested
- **Summary:** `<0 Must Fix items remaining, or link to Changes Requested hand-off>`
