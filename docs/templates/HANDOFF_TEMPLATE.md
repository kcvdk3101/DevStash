# Phase Hand-off: <From Phase> -> <To Phase>

- **From:** BA Agent | Build Agent | Test Agent
- **To:** Build Agent | Test Agent | Build Agent (Fix)
- **Spec:** `docs/specs/NNN-slug.md` (`Status: Approved | Implemented`)
- **GitHub Issue / PR:** `#<issue>` (DevStash Project #8) | `PR #<pr>`
- **Branch:** `<branch-name>`

> **Delivery:** Always output this hand-off directly in chat. With user confirmation, also post it as a comment on the linked GitHub Issue or PR (`gh issue comment <issue>` / `gh pr comment <pr>`).

## 1. Scope & Summary
- Concise summary of what was completed in this phase and what the next phase should act on.

## 2. AC Traceability Mapping
| AC | Files / Endpoints / UI | Tests / Evidence |
| :--- | :--- | :--- |
| `AC-1` | `<file or endpoint>` | `<test file / observed check>` |

## 3. Verification Results
- `pnpm lint`: `<pass/fail + scope>`
- `pnpm typecheck`: `<pass/fail + scope>`
- `pnpm test`: `<pass/fail + test count>`
- `pnpm build`: `<pass/fail or N/A>`

## 4. Risks & Focus Areas for Next Phase
- Edge cases, auth/IDOR boundaries, query performance, or UI states that need extra scrutiny (keep to 2–3 concise bullets).

## 5. Gate Decision
- **Status:** Ready for Build | Ready for Independent Test | Changes Requested | QA Approved
