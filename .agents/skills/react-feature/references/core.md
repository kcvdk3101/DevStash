# React Core, State Management & Error Boundaries

> Grounded in: React 19 Official Docs (*Thinking in React*, *You Might Not Need an Effect*, *Rules of React*) & TanStack Query best practices.

## 1. Component Standards

### Internal Component Structure
Keep components predictable by following a consistent top-to-bottom layout:
1. Exported / local prop `interface` (and component-specific discriminated union types).
2. Hooks & state (context, router, query/mutation hooks, local `useState`/`useReducer`, refs).
3. Derived values computed directly during render (no state copies).
4. Effects (`useEffect`) — only when synchronizing with external systems.
5. Event handlers (`handle*`).
6. Early returns for Loading, Error, and Empty states.
7. Main JSX return.

### Props & TypeScript Conventions
- Define an explicit `interface <Component>Props` and destructure props with clear defaults.
- Prefer **discriminated unions** over combinations of loose booleans (`isLoading` + `isError` + `data`) so impossible states cannot be represented.
- Avoid blindly spreading untrusted `...rest` objects onto DOM elements (prevents invalid DOM attributes and accidental prop leaks).

### Hook Usage Rules
- **Top-level only:** Call hooks unconditionally at the top level of React components or custom hooks — never inside loops, conditions, or callbacks.
- **Single-responsibility custom hooks:** Name custom hooks `use<Purpose>`, return explicit objects/tuples with clear contracts, and keep side effects localized.
- **Honest dependency arrays:** Never suppress exhaustive-deps warnings by omitting reactive dependencies; extract stable logic or move event-specific code into handlers instead.
- **You Might Not Need an Effect:** Restrict `useEffect` strictly to synchronizing with external systems (subscriptions, DOM APIs, timers, non-React widgets). Always return a cleanup function.

```tsx
// ❌ Bad: syncing derived state and user reactions via useEffect
const [filtered, setFiltered] = useState<Item[]>([]);
useEffect(() => {
  setFiltered(items.filter((item) => item.active));
}, [items]);

// ✅ Good: compute derived values directly during render
const filtered = items.filter((item) => item.active);
```

## 2. State Management Patterns

### Decision Matrix
Choose the lowest-scope state mechanism that satisfies the requirement:

| State Category | Recommended Tool | Typical Use Cases |
| :--- | :--- | :--- |
| **Local UI state** | `useState` / `useReducer` | Modal open/close, draft inputs, accordion toggles, inline confirmation |
| **Shareable / URL state** | Search params / router state | Active filter, sort order, search query, pagination page |
| **Server / remote state** | TanStack Query (`useQuery` / `useMutation`) | Fetched records, pagination cursors, mutation lifecycle, caching & invalidation |
| **Cross-cutting client state** | Scoped React Context (+ `useReducer` if complex) | Theme, sidebar collapsed state, toast queue, authenticated session shell |

### Local State Guidelines
- **Colocate state** with the component that owns it; lift only to the nearest common ancestor that must share it.
- Use **lazy initializers** (`useState(() => readExpensiveInitialValue())`) when initial state computation is non-trivial.
- Prefer **`useReducer`** when multiple fields always transition together or depend on the previous state snapshot.
- **Reset local state via `key`:** Pass `key={entityId}` to forms or detail panels when switching records instead of resetting fields inside `useEffect`.

### Global State Guidelines
- **Never mirror server state in a global store:** Let TanStack Query own remote data, staleness, deduplication, and invalidation.
- **Prefer URL state for navigation-affecting UI** so reload, back/forward, and link sharing work naturally.
- Keep global client state minimal — do not put transient input drafts or page-specific flags into root providers.

### Context Pattern
When React Context is genuinely appropriate, keep it typed, scoped tightly, memoized, and guarded by a custom consumer hook:

```tsx
"use client";

import { createContext, useContext, useMemo, useState } from "react";
import type { ReactNode } from "react";

interface SidebarContextValue {
  isOpen: boolean;
  toggle: () => void;
  close: () => void;
}

const SidebarContext = createContext<SidebarContextValue | null>(null);

export function SidebarProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);

  const value = useMemo<SidebarContextValue>(
    () => ({
      isOpen,
      toggle: () => setIsOpen((prev) => !prev),
      close: () => setIsOpen(false),
    }),
    [isOpen],
  );

  return <SidebarContext.Provider value={value}>{children}</SidebarContext.Provider>;
}

export function useSidebar(): SidebarContextValue {
  const ctx = useContext(SidebarContext);
  if (!ctx) {
    throw new Error("useSidebar must be used within a SidebarProvider");
  }
  return ctx;
}
```

## 3. Component Composition
Prefer composition over monolithic components controlled by dozens of boolean flags:
- **Children / slot props:** Expose `header`, `actions`, `footer`, or `children` slots so callers compose layout cleanly.
- **Compound components:** For tightly coupled controls (tabs, menus, dialogs), share state via a narrow parent Context and export cooperating subcomponents.
- **Headless hook + presentational view:** Extract async/interaction logic into `use<Feature>.ts` and keep UI components focused purely on rendering props.

```tsx
// ❌ Bad: rigid config-prop monolith that grows with every new requirement
<Card title="Item" showEdit showDelete showBadge badgeColor="blue" footerText="Saved" />

// ✅ Good: composable slots stay flexible and easy to read
<Card>
  <CardHeader title="Item" badge={<StatusBadge variant="info">Active</StatusBadge>} />
  <CardActions>
    <EditButton onClick={handleEdit} />
    <DeleteButton onClick={handleDelete} />
  </CardActions>
</Card>
```

## 4. Event Handling
- **Naming convention:** Prefix internal handlers with `handle` (`handleSubmit`, `handleRetry`) and callback props with `on` (`onSubmit`, `onRetry`).
- **Act inside handlers, not effects:** Fire mutations, analytics, navigation, and toast notifications directly in the event handler where user intent happens.
- **Intentional event control:** Call `event.preventDefault()` on handled `<form onSubmit>` events; use `event.stopPropagation()` only when nested interactive controls genuinely require it.
- **Keyboard & semantic accessibility:** Use native `<button type="button">` (or `type="submit"` inside forms) instead of `<div onClick>`. Ensure dialogs/popovers support `Escape` dismissal and visible focus states.

## 5. Async UI Lifecycle & Error Boundaries

### Required Async States
Every data view and mutation must handle its full lifecycle explicitly:
- **Loading:** Skeleton or status indicator (`role="status"`) matching final layout dimensions.
- **Empty:** Distinguish "no records yet" from "no filter matches" with a clear call to action.
- **Error:** Actionable message (`role="alert"`) plus a **Retry** trigger (`refetch()`).
- **Pending / Idempotent Mutation:** Disable action triggers and show pending status while in flight; invalidate affected query keys on success.

### Error Boundaries
Error Boundaries catch **synchronous render, lifecycle, and constructor errors** in their subtree so one broken widget does not crash the entire app.

| Error Source | Caught by Error Boundary? | How to Handle |
| :--- | :--- | :--- |
| Render / JSX runtime throw | Yes | Route `error.tsx` or local `<ErrorBoundary>` |
| Event handler throw | **No** | Handle in `try/catch` inside the handler |
| Async API / query rejection | **No** | Handle via query/mutation error state (`isError`) |
| Root layout crash | Route `error.tsx` misses it | `src/app/global-error.tsx` |

```tsx
// ✅ Good: Next.js App Router route-level Error Boundary (src/app/<segment>/error.tsx)
"use client";

interface RouteErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function RouteError({ error, reset }: RouteErrorProps) {
  return (
    <section role="alert" aria-live="assertive">
      <h2>Something went wrong</h2>
      <p>We could not load this view. Please try again.</p>
      <button type="button" onClick={reset}>
        Try again
      </button>
    </section>
  );
}
```

Do not expose raw stack traces or sensitive internal error details in production fallback UI; log technical details safely (or report `error.digest` to telemetry).

## Self-Check Checklist
- [ ] Components follow consistent internal ordering (props → hooks/state → derived → effects → handlers → early returns → JSX).
- [ ] Render functions are pure with no side effects; derived values are computed during render (no `useEffect` sync loops).
- [ ] `useEffect` is used only for external systems and always cleans up subscriptions, listeners, and timers.
- [ ] State uses the lowest appropriate scope (Local vs. URL vs. Server Query vs. scoped Context); server data is not duplicated in global stores.
- [ ] Context providers are narrowly scoped, memoized, and expose a guarded `use<Name>()` hook.
- [ ] Complex UI uses slot/children or headless-hook composition instead of monolithic boolean-flag props.
- [ ] Event handlers follow `handle*` / `on*` naming, use native interactive elements, and support keyboard access.
- [ ] Every async view implements Loading, Empty (+ CTA), Error (+ Retry), and disabled pending mutation controls.
- [ ] Route-level `error.tsx` handles unexpected render errors without leaking internal stack traces.
