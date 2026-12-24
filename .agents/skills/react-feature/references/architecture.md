# React & Next.js App Router Architecture

> Grounded in: Next.js App Router Official Docs, React Server Components model (`react.dev`, `nextjs.org`), and layered frontend architecture principles.

## 1. Server-First Component Model & Composition
Every component inside `src/app/` is a **Server Component (RSC)** by default. Render static structure, access server-only modules, and fetch initial data on the server so the browser downloads minimal JavaScript.

- **Push `"use client"` to the leaves:** Only add `"use client"` when a component needs React state (`useState`, `useReducer`), effects (`useEffect`), event handlers (`onClick`, `onChange`), client-only hooks (`useQuery`, `useMutation`), or browser APIs.
- **Children / slot composition:** Client Components **cannot** import Server Components directly. Compose them inside a Server Component and pass the Server Component as `children` or a named prop.

```tsx
// ❌ Bad: forces an entire page and static subtree into the client bundle
"use client";
import { StaticOverview } from "@/components/StaticOverview";
import { FilterInput } from "@/components/FilterInput";

export default function ResourcesPage() {
  return (
    <main>
      <StaticOverview />
      <FilterInput />
    </main>
  );
}
```

```tsx
// ✅ Good: Server Component page passes server markup into a small client shell
import { InteractiveShell } from "@/components/InteractiveShell";
import { StaticOverview } from "@/components/StaticOverview";

export default function ResourcesPage() {
  return (
    <main>
      <InteractiveShell>
        <StaticOverview />
      </InteractiveShell>
    </main>
  );
}
```

## 2. Layered Separation of Concerns & Split Criteria
Organize code by responsibility rather than placing transport, state, business logic, and markup in a single file:

| Responsibility | Location | Guidelines |
| :--- | :--- | :--- |
| Route composition & layout | `src/app/**/page.tsx` | Thin (~150 lines max); layout, metadata, `<Suspense>`, and composition only |
| API gateway & transport | `src/lib/api.ts` | Single HTTP boundary (shared client, error unwrapping, `AbortSignal`, URL encoding) |
| Query key factories | `src/lib/queryKeys.ts` | Centralized, typed keys for caching and targeted invalidation |
| Server-state workflows | `src/hooks/use*.ts` | Custom hooks wrapping `useQuery` / `useMutation` and coordinating side effects |
| Pure domain helpers | `src/lib/*.ts` | Filtering, sorting, formatting, validation (unit-testable without React) |
| Presentational UI | `src/components/*.tsx` | Focused single-purpose components (props in, JSX out) |
| Reusable primitives | `src/components/ui/` | Design-system controls shared across multiple features |

### When to Split a Component
Extract focused hooks, helpers, or child components when a file exhibits any of these smells:
- Mixes network calls, multiple state workflows, event handlers, and large JSX trees.
- Exceeds ~200 lines or manages more than ~5 independent `useState` calls.
- Couples unrelated UI sections that change for different reasons or re-render at different rates.

Refactor in small vertical slices and keep tests passing after each extraction.

## 3. File Naming Conventions
Consistent names make files predictable, searchable, and safe across case-sensitive CI filesystems (Linux vs. macOS).

| File Category | Convention | Good (`✅`) | Avoid (`❌`) |
| :--- | :--- | :--- | :--- |
| React Components | `PascalCase.tsx` | `ResourceCard.tsx`, `FilterBar.tsx` | `resourceCard.tsx`, `filter-bar.tsx` |
| Custom Hooks | `useCamelCase.ts` | `useResources.ts`, `useDebounce.ts` | `UseResources.ts`, `resourcesHook.ts` |
| Pure Utils / Helpers | `camelCase.ts` | `formatDate.ts`, `queryKeys.ts` | `FormatDate.ts`, `helpers.ts` (dumping ground) |
| API / Services | `camelCase.ts` | `api.ts`, `httpClient.ts` | `APIService.ts`, `Api-Client.ts` |
| Shared Types | `types.ts` or `<domain>.types.ts` | `types.ts`, `resource.types.ts` | scattering unrelated global types in one file |
| Next.js Route Files | lowercase framework names | `page.tsx`, `layout.tsx`, `loading.tsx`, `error.tsx`, `not-found.tsx` | placing large UI trees directly inside `page.tsx` |
| Test Files | `<subject>.test.ts(x)` | `ResourceForm.test.tsx`, `formatDate.test.ts` | `test1.spec.ts`, `misc.test.tsx` |

- **Colocation vs. shared:** Keep helpers and types used by a single feature close to that feature. Promote to `src/components/ui/` or `src/lib/` once reused in 2+ places.
- **Avoid broad barrel files (`index.ts`):** Re-exporting entire directories through a single `index.ts` increases circular dependency risk and weakens tree-shaking in client bundles. Restrict barrels to small, leaf-only groups (e.g., an icon set).

## 4. Import Organization
Group imports in a fixed 6-block order separated by a single blank line, sorting logically within each group:

```tsx
// 1. Framework / runtime (React, Next.js)
import { Suspense } from "react";
import Link from "next/link";

// 2. Third-party packages
import { useQuery } from "@tanstack/react-query";

// 3. Internal shared modules (API gateway, query keys, hooks, UI primitives)
import { api } from "@/lib/api";
import { resourceKeys } from "@/lib/queryKeys";
import { useDebounce } from "@/hooks/useDebounce";

// 4. Relative sibling / child modules
import { ResourceCard } from "./ResourceCard";

// 5. Type-only imports (stripped completely at compile time)
import type { Resource } from "@/lib/api";

// 6. Styles / static assets (when applicable)
import "./resource-list.css";
```

- Always use `import type` for type-only references so bundlers never emit dead runtime imports.
- Prefer configured path aliases (e.g., `@/`) over deep relative chains like `../../../../lib/api` when crossing feature boundaries.
- Never introduce circular imports between hooks, components, and helpers; extract shared contracts into a leaf module.

## 5. Routing Architecture

### Route Organization (App Router)
- **Route groups:** Wrap logical sections in parenthesized folders such as `(auth)` or `(workspace)` to share layouts and guards without altering the URL structure.
- **Dynamic segments:** Use descriptive bracket names (`[id]`, `[slug]`) and always validate/encode dynamic parameters before forwarding them to API calls (`encodeURIComponent(id)`).
- **Special route boundaries:** Provide route-level `loading.tsx` (streaming skeleton), `error.tsx` (recoverable Error Boundary), and `not-found.tsx` for dynamic detail segments.
- **Prevent request waterfalls:** Kick off independent requests concurrently with `Promise.all` and wrap independent async UI sections in granular `<Suspense>` boundaries so slow data does not block the entire page shell.

```tsx
// ✅ Good: granular Suspense boundaries avoid blocking fast sections
import { Suspense } from "react";

import { SummaryPanel } from "@/components/SummaryPanel";
import { ResourceListSection } from "@/components/ResourceListSection";
import { PanelSkeleton, ListSkeleton } from "@/components/Skeletons";

export default function WorkspacePage() {
  return (
    <main>
      <Suspense fallback={<PanelSkeleton />}>
        <SummaryPanel />
      </Suspense>
      <Suspense fallback={<ListSkeleton />}>
        <ResourceListSection />
      </Suspense>
    </main>
  );
}
```

### Protected Routes Pattern (Defense-in-Depth)
Never rely on a single UI check or client redirect to protect authenticated routes. Apply three coordinated layers:

1. **Layer 1 — Optimistic Proxy / Middleware Guard (UX fast-fail):** Check only for session cookie presence and redirect unauthenticated visitors early to `/login?next=<encodedPath>`. *Treat this as UX routing only, never as authoritative security.*
2. **Layer 2 — Server Component / Data Access Layer / API (Source of truth):** Verify the real session and authorization on every protected data fetch or mutation. Return `401`/`403` (or `redirect("/login")` on server routes) when invalid.
3. **Layer 3 — Client Auth State Recovery:** When an in-session API call returns `401`, clear cached user data (`queryClient.clear()`) and navigate to `/login` once without creating redirect loops.

```tsx
// ✅ Good: safe return-path helper for protected route redirects
export function getSafeReturnPath(nextParam: string | null): string {
  if (!nextParam || !nextParam.startsWith("/") || nextParam.startsWith("//")) {
    return "/";
  }
  return nextParam;
}

// Server route protection example
import { redirect } from "next/navigation";

export async function requireServerSession(returnPath: string) {
  const session = await getVerifiedSession(); // verifies signature/session on server
  if (!session) {
    redirect(`/login?next=${encodeURIComponent(getSafeReturnPath(returnPath))}`);
  }
  return session;
}
```

```tsx
// ❌ Bad: client-only guard after flashing protected UI or trusting raw redirect param
"use client";
useEffect(() => {
  if (!user) router.replace(searchParams.get("next") ?? "/login");
}, [user, router, searchParams]);
```

## Self-Check Checklist
- [ ] `page.tsx` is a thin Server Component (~150 lines max) dedicated to layout and composition.
- [ ] `"use client"` is pushed to the smallest interactive leaf components; no Server Component is imported inside a Client Component.
- [ ] Concerns are cleanly separated across `src/app/`, `src/lib/api.ts`, `src/lib/queryKeys.ts`, `src/hooks/use*.ts`, `src/lib/*.ts`, and `src/components/*.tsx`.
- [ ] No direct `fetch` or `axios` calls exist outside `src/lib/api.ts`.
- [ ] File names follow conventions (`PascalCase.tsx`, `useCamelCase.ts`, `camelCase.ts`, `types.ts`/`*.types.ts`, `*.test.ts(x)`); no reckless barrel files.
- [ ] Imports follow the 6-group order with `import type` for type-only imports and no circular dependencies.
- [ ] Route segments include appropriate `loading.tsx` / `error.tsx` / `not-found.tsx` boundaries and avoid request waterfalls (`Promise.all` / granular `<Suspense>`).
- [ ] Protected routes enforce server/API verification (not UI-only hiding), sanitize `next` redirect paths, and clear client caches on `401`/logout.
