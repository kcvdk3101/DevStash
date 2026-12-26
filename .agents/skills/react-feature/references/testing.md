# React Testing (Vitest + React Testing Library)

> Grounded in: Testing Library Guiding Principles, Kent C. Dodds (*Common Mistakes with RTL*), & Vitest Docs.

## 1. Core Philosophy & Query Priority
**"The more your tests resemble the way your software is used, the more confidence they can give you."**
Assert visible UI, accessibility semantics, and network/navigation outcomes — never internal component state, private helper calls, or brittle CSS class names.

### Accessibility-First Query Priority
Always query through `screen` in this order:

| Priority | Query | Use For |
| :---: | :--- | :--- |
| 1 | `getByRole(role, { name })` | Buttons, links, headings, inputs, checkboxes, dialogs, alerts, status regions |
| 2 | `getByLabelText(label)` | Form controls explicitly linked to `<label>` |
| 3 | `getByText(text)` | Non-interactive readable content (paragraphs, labels, empty messages) |
| 4 | `getByPlaceholderText` / `getByAltText` | Fallback when no role name or label exists |
| 5 | `getByTestId(id)` | Last resort when no semantic identifier applies |

### Common RTL Mistakes to Avoid
| Mistake (`❌`) | Preferred Pattern (`✅`) | Why |
| :--- | :--- | :--- |
| Destructuring `{ getByText } = render(...)` | Use `screen.getByText(...)` | Cleaner diffs, stays valid across rerenders |
| `queryByText("Save")` for presence | `getByRole("button", { name: /save/i })` | `getBy*` fails immediately with clearer diagnostics |
| `getByText("Error")` for absence | `expect(screen.queryByText("Error")).not.toBeInTheDocument()` | `queryBy*` returns `null` instead of throwing |
| `await waitFor(() => expect(screen.getByText("Done")).toBeInTheDocument())` | `expect(await screen.findByText("Done")).toBeInTheDocument()` | `findBy*` wraps `waitFor` cleanly with proper retries |
| Manual `act(() => { ... })` around clicks | Let RTL / `userEvent` / `findBy*` manage `act()` | Extra `act()` masks real async timing bugs |
| Raw `fireEvent` when `user-event` is installed | Prefer `userEvent.setup()` when installed; otherwise `fireEvent` | `userEvent` simulates focus, typing, and keyboard flow |
| Reading live `input.value` inside `waitFor` after submit | Capture `const expected = input.value` **before** clicking submit | Successful `onSubmit` handlers often reset inputs to `""` before `waitFor` asserts |

> **Repo tooling note:** Check `apps/web/package.json` before importing extra test libraries. If `@testing-library/user-event` or `msw` is not installed, use `fireEvent` and `vi.stubGlobal("fetch", ...)` returning `new Response(...)` without adding unapproved dependencies.

## 2. Hook Testing
- **Pure logic first:** Extract complex filtering, formatting, sorting, and validation into `src/lib/*.ts` and run plain Vitest unit tests without rendering React trees.
- **Custom hooks with React/Query lifecycle:** Use `renderHook` from `@testing-library/react` wrapped in a fresh, non-retrying `QueryClientProvider` (`retry: false`) so tests stay isolated and fail fast.

```tsx
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

import { useResources } from "@/hooks/useResources";

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

describe("useResources", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("transitions from loading to ready with data", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ items: [{ id: "1", title: "Item A" }], total: 1 }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    const { result } = renderHook(() => useResources(), { wrapper: createWrapper() });
    expect(result.current.status).toBe("loading");

    await waitFor(() => expect(result.current.status).toBe("ready"));
    if (result.current.status === "ready") {
      expect(result.current.items).toHaveLength(1);
    }
  });
});
```

Also test error transitions, retry/refetch actions, and cleanup behavior (e.g., clearing timers or aborting requests on unmount).

## 3. Form Testing
Cover every meaningful user journey for interactive forms:
1. **Accessibility & labeling:** Locate fields using `getByLabelText` / `getByRole("textbox", { name: ... })`.
2. **Client-side validation:** Submit empty/invalid values and assert inline alerts (`role="alert"`) appear while **zero** network requests fire.
3. **Valid submission payload:** Fill inputs, submit, and assert the API request URL, HTTP method, and serialized JSON body match the contract.
4. **Pending / disabled state:** Hold a deferred Promise open to assert the submit button is disabled and shows pending state while in flight (also guards against double-submit).
5. **Server error & recovery:** Return `400`/`422`/`500` and verify the server message renders without discarding the user's input; verify retry succeeds.
6. **Reset on success:** Assert inputs reset (or modal/callback fires) after a successful mutation.

```tsx
// Pattern: deferred promise lets you assert pending/disabled state deterministically
let resolveRequest!: (res: Response) => void;
const pending = new Promise<Response>((resolve) => {
  resolveRequest = resolve;
});
const fetchMock = vi.fn().mockReturnValueOnce(pending);
vi.stubGlobal("fetch", fetchMock);

// trigger submit -> assert button disabled -> resolve -> assert settled UI
fireEvent.click(screen.getByRole("button", { name: /create/i }));
expect(screen.getByRole("button", { name: /saving/i })).toBeDisabled();

resolveRequest(
  new Response(JSON.stringify({ id: "2", title: "New" }), {
    status: 201,
    headers: { "Content-Type": "application/json" },
  }),
);
expect(await screen.findByRole("button", { name: /create/i })).toBeEnabled();
```

## 4. API Mocking
Mock at the **network boundary**, not inside internal React Query hooks or child components, so API gateway URL encoding, error unwrapping, headers, and `AbortSignal` forwarding stay tested end-to-end.

- **Boundary options:** Use `vi.stubGlobal("fetch", fetchMock)` returning `new Response(...)` (compatible with Axios `adapter: "fetch"` and `apps/web/tests/setup.ts`), or MSW if installed in the project.
- **Verify request contracts:** Inspect `fetchMock.mock.calls[0]` to assert URL (including `encodeURIComponent` params), HTTP method, `credentials`, request body, and `signal` when relevant.
- **Response Matrix:** Cover the realistic HTTP outcomes for each endpoint:

| Scenario | Status / Rejection | What to Verify |
| :--- | :--- | :--- |
| Standard success | `200` / `201` JSON | Rendered items/data and cache invalidation |
| Empty success | `204 No Content` | Graceful handling without JSON parse errors |
| Validation / conflict | `400` / `409` / `422` | Unwrapped error message shown clearly to user |
| Auth failure | `401` / `403` | Safe unauthorized state / cache clear / redirect handling |
| Server failure | `500` | Alert shown + Retry button recovers cleanly |
| Network / timeout | `Promise.reject(new TypeError("Failed to fetch"))` | Graceful fallback error state (no unhandled rejection) |

### Isolation & Cleanup
Always reset global test state in `afterEach`:
```ts
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
```
Wrap query-powered UI with the shared test helper (e.g., `renderWithQueryClient` in `apps/web/tests/test-utils.tsx`) so tests never leak cached data across cases.

## Self-Check Checklist
- [ ] Tests verify user-visible behavior and network outcomes, not internal state or implementation details.
- [ ] Queries use `screen` and follow accessibility priority (`getByRole` → `getByLabelText` → `getByText` → `getByTestId` last).
- [ ] `findBy*` is used for async appearance; `queryBy*` is used only for absence assertions; no redundant manual `act()`.
- [ ] Pure logic in `src/lib/*.ts` has fast unit tests without rendering React trees.
- [ ] Custom hooks are tested with `renderHook` + fresh non-retrying `QueryClientProvider`.
- [ ] Form tests cover validation errors (no fetch), exact request payload, pending disabled state, server error retention, and success reset.
- [ ] API mocking happens at the network boundary (`fetch` / MSW), asserts request contracts, and covers success, empty/`204`, `4xx`/`5xx`, and network failure.
- [ ] `afterEach` runs `cleanup()`, restores timers, and unstubs globals/mocks; only installed test dependencies are imported.
