import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import HomePage from "@/app/page";
import type { Snippet, User } from "@/lib/api";
import { renderWithQueryClient } from "./test-utils";

const mockUser: User = {
  id: "user_1",
  email: "dev@devstash.local",
  name: "Dev User",
  createdAt: "2026-12-15T00:00:00.000Z",
};

function makeSnippet(id: string, title: string, overrides?: Partial<Snippet>): Snippet {
  return {
    id,
    title,
    language: "typescript",
    content: `export const ${id} = true;`,
    notes: "",
    tags: ["ts"],
    isPublic: false,
    isPinned: false,
    shareId: null,
    createdAt: "2026-12-15T00:00:00.000Z",
    updatedAt: "2026-12-15T00:00:00.000Z",
    ...overrides,
  };
}

const s1 = makeSnippet("s1", "First Snippet", {
  isPinned: true,
  updatedAt: "2026-12-15T03:00:00.000Z",
});
const s2 = makeSnippet("s2", "Second Snippet", {
  updatedAt: "2026-12-15T02:00:00.000Z",
});
const s3 = makeSnippet("s3", "Third Snippet", {
  updatedAt: "2026-12-15T04:00:00.000Z",
});

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe("Infinite pagination, smooth live search & IntersectionObserver (AC-3..AC-8)", () => {
  afterEach(() => {
    vi.useRealTimers();
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("loads next page via Load more, disables button while loading, updates Showing X of Y, and hides button when hasMore is false", async () => {
    const requestedUrls: string[] = [];
    const page2Deferred = createDeferred<Response>();

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = typeof input === "string" ? input : input.toString();
        requestedUrls.push(url);
        if (url.endsWith("/api/auth/me")) {
          return new Response(JSON.stringify({ user: mockUser }), { status: 200 });
        }
        if (url.includes("/api/collections")) {
          return new Response(JSON.stringify({ items: [] }), { status: 200 });
        }
        if (url.includes("cursor=s2")) {
          return page2Deferred.promise;
        }
        if (url.includes("/api/snippets")) {
          return new Response(
            JSON.stringify({ items: [s1, s2], total: 3, nextCursor: "s2", hasMore: true }),
            { status: 200 }
          );
        }
        return new Response(null, { status: 404 });
      })
    );

    renderWithQueryClient(<HomePage />);

    await waitFor(() => {
      expect(screen.getByText("Showing 2 of 3")).toBeTruthy();
    });
    expect(screen.getAllByText("First Snippet").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Second Snippet").length).toBeGreaterThan(0);
    expect(screen.queryByText("Third Snippet")).toBeNull();

    const loadMoreBtn = screen.getByRole("button", { name: "Load more" });
    fireEvent.click(loadMoreBtn);

    await waitFor(() => {
      const loadingBtn = screen.getByRole("button", { name: "Loading more..." }) as HTMLButtonElement;
      expect(loadingBtn.disabled).toBe(true);
    });

    await act(async () => {
      page2Deferred.resolve(
        new Response(
          JSON.stringify({ items: [s3], total: 3, nextCursor: null, hasMore: false }),
          { status: 200 }
        )
      );
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(screen.getByText("Showing 3 of 3")).toBeTruthy();
      expect(screen.getAllByText("Third Snippet").length).toBeGreaterThan(0);
    });
    expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
    expect(requestedUrls).toContain("/api/snippets?cursor=s2");
  });

  it("keeps previous items visible with Updating indicator during live search (keepPreviousData)", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const searchDeferred = createDeferred<Response>();

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = typeof input === "string" ? input : input.toString();
        if (url.endsWith("/api/auth/me")) {
          return new Response(JSON.stringify({ user: mockUser }), { status: 200 });
        }
        if (url.includes("/api/collections")) {
          return new Response(JSON.stringify({ items: [] }), { status: 200 });
        }
        if (url.includes("q=third")) {
          return searchDeferred.promise;
        }
        if (url.includes("/api/snippets")) {
          return new Response(
            JSON.stringify({ items: [s1, s2], total: 2, nextCursor: null, hasMore: false }),
            { status: 200 }
          );
        }
        return new Response(null, { status: 404 });
      })
    );

    renderWithQueryClient(<HomePage />);

    await waitFor(() => {
      expect(screen.getAllByText("First Snippet").length).toBeGreaterThan(0);
    });

    fireEvent.change(screen.getByPlaceholderText("Search snippets..."), {
      target: { value: "third" },
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(260);
    });

    await waitFor(() => {
      expect(screen.getByText("Updating...")).toBeTruthy();
    });
    // Previous items stay visible without flashing Loading skeleton
    expect(screen.getAllByText("First Snippet").length).toBeGreaterThan(0);
    expect(screen.queryByText("Loading snippets...")).toBeNull();

    await act(async () => {
      searchDeferred.resolve(
        new Response(
          JSON.stringify({ items: [s3], total: 1, nextCursor: null, hasMore: false }),
          { status: 200 }
        )
      );
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(screen.getAllByText("Third Snippet").length).toBeGreaterThan(0);
      expect(screen.queryByText("Updating...")).toBeNull();
    });
  });

  it("preserves loaded items on loadMoreError and recovers on Retry", async () => {
    let page2Attempts = 0;

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = typeof input === "string" ? input : input.toString();
        if (url.endsWith("/api/auth/me")) {
          return new Response(JSON.stringify({ user: mockUser }), { status: 200 });
        }
        if (url.includes("/api/collections")) {
          return new Response(JSON.stringify({ items: [] }), { status: 200 });
        }
        if (url.includes("cursor=s2")) {
          page2Attempts += 1;
          if (page2Attempts === 1) {
            return new Response(
              JSON.stringify({ error: { code: "INTERNAL_ERROR", message: "Page 2 failed" } }),
              { status: 500 }
            );
          }
          return new Response(
            JSON.stringify({ items: [s3], total: 3, nextCursor: null, hasMore: false }),
            { status: 200 }
          );
        }
        if (url.includes("/api/snippets")) {
          return new Response(
            JSON.stringify({ items: [s1, s2], total: 3, nextCursor: "s2", hasMore: true }),
            { status: 200 }
          );
        }
        return new Response(null, { status: 404 });
      })
    );

    renderWithQueryClient(<HomePage />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Load more" })).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "Load more" }));

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain("Page 2 failed");
    });
    // Page 1 snippets remain visible alongside the inline Retry banner
    expect(screen.getAllByText("First Snippet").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Second Snippet").length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    await waitFor(() => {
      expect(screen.getAllByText("Third Snippet").length).toBeGreaterThan(0);
    });
    expect(page2Attempts).toBe(2);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("re-sorts pinned items across multi-page InfiniteData cache without refetching list", async () => {
    let listGetCalls = 0;

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === "string" ? input : input.toString();
        if (url.endsWith("/api/auth/me")) {
          return new Response(JSON.stringify({ user: mockUser }), { status: 200 });
        }
        if (url.includes("/api/collections")) {
          return new Response(JSON.stringify({ items: [] }), { status: 200 });
        }
        if (url.includes("cursor=s2") && (!init?.method || init.method === "GET")) {
          listGetCalls += 1;
          return new Response(
            JSON.stringify({ items: [s3], total: 3, nextCursor: null, hasMore: false }),
            { status: 200 }
          );
        }
        if (url.includes("/api/snippets") && (!init?.method || init.method === "GET")) {
          listGetCalls += 1;
          return new Response(
            JSON.stringify({ items: [s1, s2], total: 3, nextCursor: "s2", hasMore: true }),
            { status: 200 }
          );
        }
        if (url.endsWith("/api/snippets/s3") && init?.method === "PATCH") {
          return new Response(JSON.stringify({ snippet: { ...s3, isPinned: true } }), {
            status: 200,
          });
        }
        return new Response(null, { status: 404 });
      })
    );

    renderWithQueryClient(<HomePage />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Load more" })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole("button", { name: "Load more" }));

    await waitFor(() => {
      expect(screen.getAllByText("Third Snippet").length).toBeGreaterThan(0);
    });
    const listCallsBeforePin = listGetCalls;

    fireEvent.click(screen.getByRole("button", { name: /Third Snippet/i }));
    fireEvent.click(screen.getByRole("button", { name: "Pin" }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Pinned" })).toBeTruthy();
      expect(screen.getAllByLabelText("Pinned")).toHaveLength(2);
    });

    const snippetButtons = screen
      .getAllByRole("button")
      .filter((btn) =>
        btn.textContent?.includes("First Snippet") ||
        btn.textContent?.includes("Second Snippet") ||
        btn.textContent?.includes("Third Snippet")
      );
    expect(snippetButtons[0].textContent).toContain("Third Snippet");
    expect(snippetButtons[1].textContent).toContain("First Snippet");
    expect(listGetCalls).toBe(listCallsBeforePin);
  });

  it("triggers Load more automatically when IntersectionObserver sentinel intersects", async () => {
    let observerCallback: IntersectionObserverCallback | null = null;
    const disconnectSpy = vi.fn();
    const observeSpy = vi.fn();

    class MockIntersectionObserver implements IntersectionObserver {
      readonly root = null;
      readonly rootMargin = "";
      readonly scrollMargin = "";
      readonly thresholds: readonly number[] = [];

      constructor(cb: IntersectionObserverCallback) {
        observerCallback = cb;
      }

      observe = observeSpy;
      unobserve = vi.fn();
      disconnect = disconnectSpy;
      takeRecords = () => [];
    }

    vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = typeof input === "string" ? input : input.toString();
        if (url.endsWith("/api/auth/me")) {
          return new Response(JSON.stringify({ user: mockUser }), { status: 200 });
        }
        if (url.includes("/api/collections")) {
          return new Response(JSON.stringify({ items: [] }), { status: 200 });
        }
        if (url.includes("cursor=s2")) {
          return new Response(
            JSON.stringify({ items: [s3], total: 3, nextCursor: null, hasMore: false }),
            { status: 200 }
          );
        }
        if (url.includes("/api/snippets")) {
          return new Response(
            JSON.stringify({ items: [s1, s2], total: 3, nextCursor: "s2", hasMore: true }),
            { status: 200 }
          );
        }
        return new Response(null, { status: 404 });
      })
    );

    renderWithQueryClient(<HomePage />);

    await waitFor(() => {
      expect(observeSpy).toHaveBeenCalledTimes(1);
    });

    await act(async () => {
      observerCallback?.(
        [{ isIntersecting: true } as IntersectionObserverEntry],
        {} as IntersectionObserver
      );
    });

    await waitFor(() => {
      expect(screen.getAllByText("Third Snippet").length).toBeGreaterThan(0);
      expect(screen.getByText("Showing 3 of 3")).toBeTruthy();
    });
    expect(disconnectSpy).toHaveBeenCalled();
  });

  it("recomputes nextCursor when pinning the page boundary item before clicking Load more", async () => {
    const unpinnedS1 = makeSnippet("s1", "First Unpinned", {
      isPinned: false,
      updatedAt: "2026-12-15T03:00:00.000Z",
    });
    const unpinnedS2 = makeSnippet("s2", "Second Unpinned", {
      isPinned: false,
      updatedAt: "2026-12-15T02:00:00.000Z",
    });
    const requestedUrls: string[] = [];

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === "string" ? input : input.toString();
        if (!init?.method || init.method === "GET") {
          requestedUrls.push(url);
        }
        if (url.endsWith("/api/auth/me")) {
          return new Response(JSON.stringify({ user: mockUser }), { status: 200 });
        }
        if (url.includes("/api/collections")) {
          return new Response(JSON.stringify({ items: [] }), { status: 200 });
        }
        if (url.includes("cursor=s1")) {
          return new Response(
            JSON.stringify({ items: [s3], total: 3, nextCursor: null, hasMore: false }),
            { status: 200 }
          );
        }
        if (url.includes("/api/snippets") && (!init?.method || init.method === "GET")) {
          return new Response(
            JSON.stringify({
              items: [unpinnedS1, unpinnedS2],
              total: 3,
              nextCursor: "s2",
              hasMore: true,
            }),
            { status: 200 }
          );
        }
        if (url.endsWith("/api/snippets/s2") && init?.method === "PATCH") {
          return new Response(JSON.stringify({ snippet: { ...unpinnedS2, isPinned: true } }), {
            status: 200,
          });
        }
        return new Response(null, { status: 404 });
      })
    );

    renderWithQueryClient(<HomePage />);

    await waitFor(() => {
      expect(screen.getAllByText("Second Unpinned").length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getByRole("button", { name: /Second Unpinned/i }));
    fireEvent.click(screen.getByRole("button", { name: "Pin" }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Pinned" })).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "Load more" }));

    await waitFor(() => {
      expect(screen.getAllByText("Third Snippet").length).toBeGreaterThan(0);
    });
    expect(requestedUrls).toContain("/api/snippets?cursor=s1");
    expect(requestedUrls).not.toContain("/api/snippets?cursor=s2");
  });

  it("updates share status across multi-page InfiniteData cache without refetching list", async () => {
    let listGetCalls = 0;

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === "string" ? input : input.toString();
        if (url.endsWith("/api/auth/me")) {
          return new Response(JSON.stringify({ user: mockUser }), { status: 200 });
        }
        if (url.includes("/api/collections")) {
          return new Response(JSON.stringify({ items: [] }), { status: 200 });
        }
        if (url.includes("cursor=s2") && (!init?.method || init.method === "GET")) {
          listGetCalls += 1;
          return new Response(
            JSON.stringify({ items: [s3], total: 3, nextCursor: null, hasMore: false }),
            { status: 200 }
          );
        }
        if (url.includes("/api/snippets") && (!init?.method || init.method === "GET")) {
          listGetCalls += 1;
          return new Response(
            JSON.stringify({ items: [s1, s2], total: 3, nextCursor: "s2", hasMore: true }),
            { status: 200 }
          );
        }
        if (url.endsWith("/api/snippets/s3") && init?.method === "PATCH") {
          return new Response(
            JSON.stringify({ snippet: { ...s3, isPublic: true, shareId: "pub_s3" } }),
            { status: 200 }
          );
        }
        return new Response(null, { status: 404 });
      })
    );

    renderWithQueryClient(<HomePage />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Load more" })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole("button", { name: "Load more" }));

    await waitFor(() => {
      expect(screen.getAllByText("Third Snippet").length).toBeGreaterThan(0);
    });
    const listCallsBeforeShare = listGetCalls;

    fireEvent.click(screen.getByRole("button", { name: /Third Snippet/i }));
    fireEvent.click(screen.getByRole("button", { name: "Private" }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Public" })).toBeTruthy();
    });
    expect(listGetCalls).toBe(listCallsBeforeShare);
  });
});
