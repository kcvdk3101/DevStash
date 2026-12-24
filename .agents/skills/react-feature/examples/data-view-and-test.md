# Example: Data View Slice (Read + Hook + Component + Tests)

Feature-agnostic full vertical slice demonstrating Server/Client separation, typed API helper with `AbortSignal`, query key factory, discriminated-union hook state, accessible presentational UI, component test, and `renderHook` test.

> Only uses packages installed in `apps/web/package.json` (`react`, `@tanstack/react-query`, `@testing-library/react`, `vitest`). Adapt entity and path names to the actual feature spec.

## 1. Shared Types & API Helper (`src/lib/api.ts`)
Reuse the centralized `request<T>()` helper, encode dynamic path params with `encodeURIComponent`, and forward `signal?: AbortSignal` on `GET` requests:

```ts
export interface Resource {
  id: string;
  title: string;
  url?: string;
}

export interface ResourceListResponse {
  items: Resource[];
  total: number;
}

export interface RequestOptions {
  signal?: AbortSignal;
}

/**
 * Fetches a filtered list of resources from the API gateway.
 *
 * Forwards `signal` so superseded queries abort in flight instead of racing
 * against newer responses.
 */
export function listResources(
  params?: { q?: string },
  options?: RequestOptions,
): Promise<ResourceListResponse> {
  const search = new URLSearchParams();
  if (params?.q) {
    search.set("q", params.q);
  }
  const queryString = search.toString();
  return request<ResourceListResponse>({
    url: `/api/resources${queryString ? `?${queryString}` : ""}`,
    method: "GET",
    signal: options?.signal,
  });
}

export function getResourceById(id: string, options?: RequestOptions): Promise<Resource> {
  return request<Resource>({
    url: `/api/resources/${encodeURIComponent(id)}`,
    method: "GET",
    signal: options?.signal,
  });
}
```

## 2. Typed Query Key Factory (`src/lib/queryKeys.ts`)
```ts
export const resourceKeys = {
  all: ["resources"] as const,
  lists: () => [...resourceKeys.all, "list"] as const,
  list: (filters: { q?: string }) => [...resourceKeys.lists(), filters] as const,
  detail: (id: string) => [...resourceKeys.all, "detail", id] as const,
};
```

## 3. Custom Server-State Hook (`src/hooks/useResources.ts`)
Returns a discriminated union so callers cannot render contradictory states (e.g., showing empty state while loading):

```ts
"use client";

import { useQuery } from "@tanstack/react-query";

import { listResources } from "@/lib/api";
import { resourceKeys } from "@/lib/queryKeys";

import type { Resource } from "@/lib/api";

export type ResourcesViewState =
  | { status: "loading"; retry: () => void }
  | { status: "error"; message: string; retry: () => void }
  | { status: "empty"; retry: () => void }
  | { status: "ready"; items: Resource[]; retry: () => void };

/**
 * Loads the resource collection via TanStack Query and projects query flags
 * into an exhaustive view state discriminated union.
 */
export function useResources(queryText = ""): ResourcesViewState {
  const normalizedQuery = queryText.trim();
  const query = useQuery({
    queryKey: resourceKeys.list({ q: normalizedQuery || undefined }),
    queryFn: ({ signal }) =>
      listResources(normalizedQuery ? { q: normalizedQuery } : undefined, { signal }),
  });

  const retry = (): void => {
    void query.refetch();
  };

  if (query.isPending) {
    return { status: "loading", retry };
  }

  if (query.isError) {
    const message =
      query.error instanceof Error && query.error.message
        ? query.error.message
        : "Could not load resources. Please try again.";
    return { status: "error", message, retry };
  }

  const items = query.data.items;
  if (items.length === 0) {
    return { status: "empty", retry };
  }

  return { status: "ready", items, retry };
}
```

## 4. Presentational Component (`src/components/ResourceList.tsx`)
Consumes the discriminated union with exhaustiveness checking and explicit Loading / Empty / Error+Retry states:

```tsx
import type { ResourcesViewState } from "@/hooks/useResources";

function assertNever(value: never): never {
  throw new Error(`Unhandled resource view state: ${String(value)}`);
}

interface ResourceListProps {
  state: ResourcesViewState;
  onCreateClick?: () => void;
}

export function ResourceList({ state, onCreateClick }: ResourceListProps) {
  switch (state.status) {
    case "loading":
      return (
        <p role="status" aria-live="polite">
          Loading resources...
        </p>
      );

    case "error":
      return (
        <div role="alert">
          <p>{state.message}</p>
          <button type="button" onClick={state.retry}>
            Retry
          </button>
        </div>
      );

    case "empty":
      return (
        <div>
          <p>No resources yet.</p>
          {onCreateClick ? (
            <button type="button" onClick={onCreateClick}>
              Create your first resource
            </button>
          ) : null}
        </div>
      );

    case "ready":
      return (
        <ul>
          {state.items.map((resource) => (
            <li key={resource.id}>{resource.title}</li>
          ))}
        </ul>
      );

    default:
      return assertNever(state);
  }
}
```

## 5. Client Leaf & Thin Server Component Route
```tsx
// src/components/ResourcesSection.tsx
"use client";

import { useResources } from "@/hooks/useResources";

import { ResourceList } from "./ResourceList";

export function ResourcesSection() {
  const state = useResources();
  return <ResourceList state={state} />;
}
```

```tsx
// src/app/resources/page.tsx (Server Component — layout & composition only)
import { ResourcesSection } from "@/components/ResourcesSection";

export default function ResourcesPage() {
  return (
    <main>
      <h1>Resources</h1>
      <ResourcesSection />
    </main>
  );
}
```

## 6. Component Test (`tests/resource-list.test.tsx`)
Uses `screen`, accessibility-first queries (`getByRole`), explicit fixtures, network-boundary mocking, and `afterEach` cleanup:

```tsx
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import ResourcesPage from "@/app/resources/page";

import { renderWithQueryClient } from "./test-utils";

import type { Resource } from "@/lib/api";

const sampleResource: Resource = {
  id: "res-1",
  title: "Architecture Handbook",
};

describe("ResourcesPage", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("renders empty state when the API returns no items", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ items: [], total: 0 }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    renderWithQueryClient(<ResourcesPage />);
    expect(await screen.findByText(/no resources yet/i)).toBeInTheDocument();
  });

  it("shows an error alert and recovers after clicking Retry", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { message: "Service unavailable" } }), {
          status: 500,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ items: [sampleResource], total: 1 }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    renderWithQueryClient(<ResourcesPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Service unavailable");
    fireEvent.click(screen.getByRole("button", { name: /retry/i }));
    expect(await screen.findByText(sampleResource.title)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
```

## 7. Hook Test (`tests/useResources.test.ts`)
Tests `useResources` directly with `renderHook` and an isolated, non-retrying `QueryClient`:

```tsx
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

import { useResources } from "@/hooks/useResources";

function createTestWrapper() {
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
    vi.restoreAllMocks();
  });

  it("transitions from loading to ready and forwards query param", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify({ items: [{ id: "res-1", title: "Guide" }], total: 1 }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useResources("guide"), {
      wrapper: createTestWrapper(),
    });

    expect(result.current.status).toBe("loading");
    await waitFor(() => expect(result.current.status).toBe("ready"));

    if (result.current.status === "ready") {
      expect(result.current.items).toEqual([{ id: "res-1", title: "Guide" }]);
    }

    const [requestedUrl] = fetchMock.mock.calls[0] as [string];
    expect(requestedUrl).toContain("/api/resources?q=guide");
  });

  it("transitions to error state on server failure", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { message: "Boom" } }), {
          status: 500,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    const { result } = renderHook(() => useResources(), {
      wrapper: createTestWrapper(),
    });

    await waitFor(() => expect(result.current.status).toBe("error"));
    if (result.current.status === "error") {
      expect(result.current.message).toBe("Boom");
    }
  });
});
```
