# React & Next.js Performance

> Grounded in: React Official Docs (Performance & React Compiler mental model), Next.js Optimizing Guide, and Web Vitals (`web.dev`).

## 1. Component Optimization

### Localize Re-renders via State Colocation
Moving rapidly changing state into the smallest component that consumes it is the cheapest and most reliable render optimization:

```tsx
// ❌ Bad: typing in search input re-renders the entire heavy list
export function Directory({ items }: { items: Item[] }) {
  const [draft, setDraft] = useState("");
  return (
    <>
      <input value={draft} onChange={(e) => setDraft(e.target.value)} />
      <ExpensiveList items={items} />
    </>
  );
}

// ✅ Good: isolate ephemeral input state inside its own leaf component
export function Directory({ items }: { items: Item[] }) {
  return (
    <>
      <SearchField />
      <ExpensiveList items={items} />
    </>
  );
}
```

### Derive During Render & Respect the React Compiler
- Never copy props/state via `useEffect` + `setState`; that triggers an extra render pass on every update. Compute derived values inline during render.
- Keep components and hooks pure (Rules of React) so the **React Compiler** can memoize safely and automatically.
- **Disciplined manual memoization:** Do not wrap every function or value in `useCallback`, `useMemo`, or `React.memo` by habit. Reach for them only when:
  - Profiling reveals a measurable computation or re-render bottleneck.
  - A callback/object requires referential stability for an external effect dependency or a verified heavy memoized child.

### Large Lists & Keys
- Always use a stable, unique entity ID for `key` — never array index for dynamic, sortable, or filterable lists (index keys break state retention and cause unnecessary DOM remounts).
- Paginate, infinitely scroll, or virtualize collections beyond a few hundred visible DOM nodes.

## 2. Image Optimization
Use `next/image` instead of raw `<img>` tags for application imagery to enable responsive sizing, format negotiation (AVIF/WebP), and CLS prevention:

```tsx
// ✅ Good: explicit dimensions prevent Cumulative Layout Shift (CLS)
import Image from "next/image";

export function MediaThumbnail({ src, alt, isHero }: { src: string; alt: string; isHero?: boolean }) {
  return (
    <div className="relative aspect-video w-full overflow-hidden">
      <Image
        src={src}
        alt={alt}
        fill
        sizes="(max-width: 768px) 100vw, 50vw"
        priority={isHero}
        className="object-cover"
      />
    </div>
  );
}
```

- Always set explicit `width`/`height` **or** `fill` inside a sized container with an accurate `sizes` attribute.
- Set `priority` (or eager loading) **only** for the above-the-fold Largest Contentful Paint (LCP) image; let below-the-fold images lazy-load by default.
- Restrict external image hosts explicitly via `images.remotePatterns` in `next.config.*` (never allow arbitrary wildcard origins).
- Inline small static SVG icons as components rather than fetching them as network images.

## 3. Bundle Optimization
- **Server-first shipping:** Keep heavy formatting, parsing, and static rendering in Server Components so their dependencies ship zero bytes to the browser.
- **Lazy-load heavy client widgets:** Use `next/dynamic` for rich editors, charts, maps, or modals that are not needed for initial paint:

```tsx
import dynamic from "next/dynamic";

const RichEditor = dynamic(() => import("@/components/RichEditor"), {
  ssr: false,
  loading: () => <div className="h-48 animate-pulse rounded" aria-busy="true" />,
});
```

- **Tree-shakeable imports:** Prefer named imports from modular libraries; avoid importing entire utility libraries or re-exporting huge directories via barrel `index.ts` files.
- **Audit dependencies:** Before adding a client package, check its gzipped bundle footprint and whether native Web APIs or existing dependencies already solve the problem.

## 4. State Performance
- **Split Context by update frequency:** Never combine frequently changing UI state (e.g., pointer coordinates, typing drafts) and rarely changing app state (e.g., theme, user profile) in a single Context provider; every update re-renders all consumers.
- **Fine-grained subscriptions:** Use selector APIs where available — for example, TanStack Query's `select` option — so components only re-render when the derived slice they display actually changes.
- **Avoid duplicate state copies:** Store normalized source data once and derive counts, totals, or filtered projections during render.

## 5. Form Performance
- **Isolate form state:** Keep draft input values inside the form component so keystrokes never re-render parent layouts, sidebars, or list views.
- **Uncontrolled vs. controlled:** For large forms with many fields that only matter on submit, prefer uncontrolled inputs (`FormData` / `defaultValue` / refs) or field-level isolated controlled components. Reserve parent-level controlled state for fields requiring live cross-field interaction.
- **Debounce & cancel live queries:** Debounce live search and remote validation inputs (~250 ms), and always forward `AbortSignal` into API requests so superseded requests cancel in flight and never overwrite newer results.

```tsx
// ✅ Good: debounce input value and let React Query abort superseded fetches
const debouncedQuery = useDebounce(searchInput, 250);
const query = useQuery({
  queryKey: resourceKeys.list({ q: debouncedQuery }),
  queryFn: ({ signal }) => api.listResources({ q: debouncedQuery }, { signal }),
});
```

## 6. Monitoring Performance

### Core Web Vitals Targets
| Metric | Measures | Good Target | Common Frontend Causes |
| :--- | :--- | :--- | :--- |
| **LCP** (Largest Contentful Paint) | Loading speed of primary content | ≤ 2.5 s | Unoptimized hero image, slow TTFB, client-side fetch waterfall |
| **INP** (Interaction to Next Paint) | Responsiveness to user input | ≤ 200 ms | Heavy synchronous render loops, un-colocated typing state, large DOM trees |
| **CLS** (Cumulative Layout Shift) | Visual stability | ≤ 0.1 | Missing image/skeleton dimensions, dynamically injected banners |

### Measure-Before-Optimizing Workflow
1. **Reproduce with realistic throttling:** Profile with a production build (`next build && next start`), not only dev mode (StrictMode double-renders and unminified dev bundles skew numbers).
2. **React DevTools Profiler:** Capture flamegraphs / ranked views to identify components with long render duration or unnecessary re-renders.
3. **Chrome DevTools:** Use Performance traces for long tasks (>50 ms), Network waterfall inspection for sequential API calls, and Lighthouse for LCP/CLS regressions.
4. **Build output inspection:** Watch route JS sizes printed by `next build` when adding dependencies or `"use client"` boundaries.
5. **Re-measure after changing:** Keep an optimization only if it measurably improves the target metric without needlessly complicating code.

## Self-Check Checklist
- [ ] Frequently changing state is colocated close to its consumers and does not re-render unrelated lists or layouts.
- [ ] Derived values are computed during render (no `useEffect` + `setState` copies).
- [ ] Manual `useMemo`/`useCallback`/`React.memo` are justified by measurement or strict referential stability needs.
- [ ] List keys use stable unique entity IDs (never array index); long lists are paginated or virtualized.
- [ ] Images use `next/image` with explicit dimensions/`fill` + `sizes`, `priority` only on the LCP image, and scoped `remotePatterns`.
- [ ] Heavy client-only widgets are lazy-loaded via `next/dynamic`; imports remain tree-shakeable.
- [ ] High-frequency and low-frequency Context states are split; query consumers subscribe narrowly (`select` when useful).
- [ ] Large forms avoid full-tree keystroke re-renders; live search/filter inputs debounce (~250 ms) and forward `AbortSignal`.
- [ ] Performance claims are verified against a production build / profiler rather than guesswork.
