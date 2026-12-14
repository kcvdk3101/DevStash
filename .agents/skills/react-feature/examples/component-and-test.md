# Example: hook + focused component + test

Illustrative feature: a snippet list with Loading / Empty / Error+Retry. Names are examples.

## 1. API helper (`apps/web/src/lib/api.ts`)
Reuse Axios `request<T>()` and forward `signal?: AbortSignal` on `GET` helpers; add to the `api` object only:
```ts
listSnippets: (params?: { q?: string }, options?: RequestOptions) => {
  const sp = new URLSearchParams();
  if (params?.q) sp.set("q", params.q);
  const qs = sp.toString();
  return request<{ items: Snippet[]; total: number }>({
    url: `/api/snippets${qs ? `?${qs}` : ""}`,
    method: "GET",
    signal: options?.signal,
  });
},
```

## 2. Hook: TanStack Query server state (`apps/web/src/hooks/useSnippets.ts`)
```ts
"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import { snippetKeys } from "../lib/queryKeys";

export function useSnippets() {
  const query = useQuery({
    queryKey: snippetKeys.list({}),
    queryFn: ({ signal }) => api.listSnippets(undefined, { signal }),
  });

  const status = query.isPending || query.isFetching
    ? "loading"
    : query.isError
      ? "error"
      : "ready";

  return {
    items: query.data?.items ?? [],
    status,
    error: query.error instanceof Error ? query.error.message : "",
    retry: () => void query.refetch(),
  };
}
```

## 3. Presentational component (`apps/web/src/components/SnippetList.tsx`)
```tsx
import type { Snippet } from "../lib/api";

interface Props {
  items: Snippet[];
  status: "loading" | "ready" | "error";
  error: string;
  onRetry: () => void;
}

export function SnippetList({ items, status, error, onRetry }: Props) {
  if (status === "loading") return <p role="status">Loading snippets…</p>;
  if (status === "error")
    return (
      <div role="alert">
        <p>{error}</p>
        <button onClick={onRetry}>Retry</button>
      </div>
    );
  if (items.length === 0) return <p>No snippets yet. Create your first one.</p>;
  return (
    <ul>
      {items.map((s) => (
        <li key={s.id}>{s.title}</li>
      ))}
    </ul>
  );
}
```

## 4. Client leaf + thin Server Component page
Push `"use client"` down to the interactive section (`apps/web/src/components/SnippetsSection.tsx`):
```tsx
"use client";
import { SnippetList } from "./SnippetList";
import { useSnippets } from "../hooks/useSnippets";

export function SnippetsSection() {
  const { items, status, error, retry } = useSnippets();
  return <SnippetList items={items} status={status} error={error} onRetry={retry} />;
}
```

Keep the route page (`apps/web/src/app/snippets/page.tsx`) a thin Server Component:
```tsx
import { SnippetsSection } from "../../components/SnippetsSection";

export default function Page() {
  return (
    <main>
      <SnippetsSection />
    </main>
  );
}
```

## 5. Test (`apps/web/tests/snippet-list.test.tsx`)
```tsx
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Page from "../src/app/snippets/page";
import { renderWithQueryClient } from "./test-utils";

describe("Snippets page", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("shows error then recovers on Retry", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: { message: "Boom" } }), { status: 500 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ items: [snippet], total: 1 }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    renderWithQueryClient(<Page />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Boom");
    fireEvent.click(screen.getByText("Retry"));
    expect(await screen.findByText(snippet.title)).toBeInTheDocument();
  });
});
```
