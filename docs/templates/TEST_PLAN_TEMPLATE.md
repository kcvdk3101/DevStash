# Test Plan: <Feature Name>

## Automated Checks
- [ ] `pnpm lint`
- [ ] `pnpm typecheck`
- [ ] `pnpm test`

## Integration Test Cases (`apps/api`)
- [ ] Happy path returns expected status & payload
- [ ] Invalid payload returns `400 VALIDATION_ERROR`
- [ ] Unauthenticated request returns `401 UNAUTHORIZED`

## UI / Manual Verification (`apps/web`)
- [ ] Loading, empty, and error states render cleanly
- [ ] Session persists across page reload
