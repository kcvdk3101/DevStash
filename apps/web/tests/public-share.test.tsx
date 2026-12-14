import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import PublicSharePage from "@/app/s/[shareId]/page";
import type { Snippet } from "@/lib/api";
import { renderWithQueryClient } from "./test-utils";

let activeShareId = "share/with?special";

vi.mock("next/navigation", () => ({
  useParams: () => ({ shareId: activeShareId }),
}));

const sharedSnippet: Snippet = {
  id: "snip_pub",
  title: "Shared Postgres Index",
  language: "sql",
  content: "CREATE INDEX CONCURRENTLY idx ON t(c);",
  notes: "Run outside transaction",
  tags: ["postgres"],
  isPublic: true,
  isPinned: false,
  shareId: "share/with?special",
  authorName: "Alice",
  createdAt: "2026-12-05T00:00:00.000Z",
  updatedAt: "2026-12-05T00:00:00.000Z",
};

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe("PublicSharePage (AC-3..AC-7)", () => {
  afterEach(() => {
    activeShareId = "share/with?special";
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("renders loading, error with Retry, and copies code after successful reload", async () => {
    let attempts = 0;
    const fetchMock = vi.fn(async (_input: RequestInfo | URL) => {
      attempts += 1;
      if (attempts === 1) {
        return new Response(
          JSON.stringify({ error: { code: "NOT_FOUND", message: "Shared snippet not found" } }),
          { status: 404 }
        );
      }
      return new Response(JSON.stringify({ snippet: sharedSnippet }), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    renderWithQueryClient(<PublicSharePage />);

    expect(screen.getByRole("status").textContent).toContain("Loading shared snippet...");

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain("Shared snippet not found");
    });
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      `/api/public/${encodeURIComponent("share/with?special")}`
    );

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    await waitFor(() => {
      expect(screen.getByText("Shared Postgres Index")).toBeTruthy();
      expect(screen.getByText(/Shared by Alice/)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "Copy Code" }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Copied" })).toBeTruthy();
    });
    expect(writeText).toHaveBeenCalledWith(sharedSnippet.content);
  });

  it("shows clipboard fallback error when writeText rejects", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ snippet: sharedSnippet }), { status: 200 }))
    );

    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error("Denied")) },
    });

    renderWithQueryClient(<PublicSharePage />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Copy Code" })).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "Copy Code" }));

    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe("Failed to copy snippet to clipboard.");
    });
  });

  it("ignores stale responses when shareId changes mid-flight", async () => {
    const firstDeferred = createDeferred<Response>();
    const secondSnippet: Snippet = {
      ...sharedSnippet,
      id: "snip_second",
      title: "Fresh Shared Snippet",
      shareId: "fresh-share",
    };

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = typeof input === "string" ? input : input.toString();
        if (url.includes("fresh-share")) {
          return new Response(JSON.stringify({ snippet: secondSnippet }), { status: 200 });
        }
        return firstDeferred.promise;
      })
    );

    const { rerender } = renderWithQueryClient(<PublicSharePage />);

    activeShareId = "fresh-share";
    rerender(<PublicSharePage />);

    await waitFor(() => {
      expect(screen.getByText("Fresh Shared Snippet")).toBeTruthy();
    });

    await act(async () => {
      firstDeferred.resolve(
        new Response(JSON.stringify({ snippet: sharedSnippet }), { status: 200 })
      );
      await Promise.resolve();
    });

    expect(screen.getByText("Fresh Shared Snippet")).toBeTruthy();
    expect(screen.queryByText("Shared Postgres Index")).toBeNull();
  });
});
