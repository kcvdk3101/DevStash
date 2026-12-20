import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import axios from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import HomePage from "@/app/page";
import SnippetDetailPage from "@/app/snippets/[id]/page";
import { ApiError, api, type Snippet, type User } from "@/lib/api";
import { authKeys, snippetKeys } from "@/lib/queryKeys";
import { createTestQueryClient, renderWithQueryClient } from "./test-utils";

let activeSnippetId = "snip_1";
const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useParams: () => ({ id: activeSnippetId }),
  useRouter: () => ({ push: pushMock }),
}));

const mockUser: User = {
  id: "user_1",
  email: "dev@devstash.local",
  name: "Dev User",
  createdAt: "2026-12-14T00:00:00.000Z",
};

const sampleSnippet: Snippet = {
  id: "snip_1",
  title: "Query Cache Guard",
  language: "typescript",
  content: "export const cached = true;",
  notes: "",
  tags: ["react-query"],
  isPublic: false,
  isPinned: false,
  shareId: null,
  createdAt: "2026-12-14T00:00:00.000Z",
  updatedAt: "2026-12-14T00:00:00.000Z",
};

describe("Axios gateway & TanStack React Query integration (AC-2..AC-8)", () => {
  afterEach(() => {
    activeSnippetId = "snip_1";
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("unwraps { error: { code, message } } into ApiError across 400, 401, 403, and 404 responses", async () => {
    const errorCases = [
      { status: 400, code: "VALIDATION_ERROR", message: "title: Required" },
      { status: 401, code: "UNAUTHORIZED", message: "Authentication required" },
      { status: 403, code: "FORBIDDEN", message: "You do not own this snippet" },
      { status: 404, code: "NOT_FOUND", message: "Snippet not found" },
    ];

    for (const testCase of errorCases) {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () =>
          new Response(
            JSON.stringify({
              error: { code: testCase.code, message: testCase.message },
            }),
            { status: testCase.status }
          )
        )
      );

      let caught: unknown;
      try {
        await api.getSnippet("snip_other");
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ApiError);
      expect(caught).toMatchObject({
        name: "ApiError",
        status: testCase.status,
        code: testCase.code,
        message: testCase.message,
      });
    }
  });

  it("returns undefined for 204 No Content responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 204 }))
    );

    const result = await api.deleteSnippet("snip_1");
    expect(result).toBeUndefined();
  });

  it("forwards AbortSignal on GET endpoints and preserves cancellation errors", async () => {
    const receivedSignals: Array<AbortSignal | null | undefined> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
        receivedSignals.push(init?.signal);
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("Aborted", "AbortError"));
          });
        });
      })
    );

    const listController = new AbortController();
    const listPromise = api.listSnippets({ q: "hooks" }, { signal: listController.signal });
    listController.abort();
    await expect(listPromise).rejects.toSatisfy((err: unknown) => axios.isCancel(err));

    const detailController = new AbortController();
    const detailPromise = api.getSnippet("snip_1", { signal: detailController.signal });
    detailController.abort();
    await expect(detailPromise).rejects.toSatisfy((err: unknown) => axios.isCancel(err));

    const publicController = new AbortController();
    const publicPromise = api.getPublicSnippet("share_1", { signal: publicController.signal });
    publicController.abort();
    await expect(publicPromise).rejects.toSatisfy((err: unknown) => axios.isCancel(err));

    expect(receivedSignals).toHaveLength(3);
    expect(receivedSignals.every((sig) => sig != null)).toBe(true);
  });

  it("clears cached snippet queries on logout without leaking previous user data or refetching /me", async () => {
    const queryClient = createTestQueryClient();
    let meCalls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === "string" ? input : input.toString();
        if (url.endsWith("/api/auth/me")) {
          meCalls += 1;
          return new Response(JSON.stringify({ user: mockUser }), { status: 200 });
        }
        if (url.includes("/api/snippets")) {
          return new Response(JSON.stringify({ items: [sampleSnippet], total: 1 }), {
            status: 200,
          });
        }
        if (url.endsWith("/api/auth/logout") && init?.method === "POST") {
          return new Response(JSON.stringify({ ok: true }), { status: 200 });
        }
        return new Response(null, { status: 404 });
      })
    );

    renderWithQueryClient(<HomePage />, { queryClient });

    await waitFor(() => {
      expect(screen.getAllByText("Query Cache Guard").length).toBeGreaterThan(0);
    });
    expect(queryClient.getQueriesData({ queryKey: snippetKeys.all }).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Sign In" })).toBeTruthy();
    });

    const cachedSnippets = queryClient.getQueriesData({ queryKey: snippetKeys.all });
    expect(cachedSnippets.every(([, data]) => data === undefined)).toBe(true);
    expect(queryClient.getQueryData(authKeys.me())).toBeNull();
    expect(meCalls).toBe(1);
  });

  it("loads SnippetDetailPage via React Query, supports Retry on failure, and handles missing id", async () => {
    let attempts = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        attempts += 1;
        if (attempts === 1) {
          return new Response(
            JSON.stringify({ error: { code: "INTERNAL_ERROR", message: "Load failed" } }),
            { status: 500 }
          );
        }
        return new Response(JSON.stringify({ snippet: sampleSnippet }), { status: 200 });
      })
    );

    const { rerender } = renderWithQueryClient(<SnippetDetailPage />);

    expect(screen.getByRole("status").textContent).toContain("Loading snippet...");

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain("Load failed");
    });

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    await waitFor(() => {
      expect(screen.getByText("Query Cache Guard")).toBeTruthy();
    });
    expect(attempts).toBe(2);

    activeSnippetId = "";
    rerender(<SnippetDetailPage />);
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain("Missing snippet id.");
    });
  });

  it("navigates via router.push when selecting a snippet from Cmd+K on SnippetDetailPage", async () => {
    activeSnippetId = "snip_1";
    pushMock.mockReset();
    const secondSnippet: Snippet = {
      ...sampleSnippet,
      id: "snip_2",
      title: "Second Snippet",
    };

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/api/snippets/snip_1")) {
          return new Response(JSON.stringify({ snippet: sampleSnippet }), { status: 200 });
        }
        if (url.includes("/api/snippets")) {
          return new Response(JSON.stringify({ items: [secondSnippet], total: 1 }), {
            status: 200,
          });
        }
        return new Response(null, { status: 404 });
      })
    );

    renderWithQueryClient(<SnippetDetailPage />);

    await waitFor(() => {
      expect(screen.getByText("Query Cache Guard")).toBeTruthy();
    });

    fireEvent.keyDown(window, { key: "k", metaKey: true });

    await waitFor(() => {
      expect(screen.getByRole("option")).toBeTruthy();
    });

    const input = screen.getByRole("textbox", { name: "Search snippets" });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(pushMock).toHaveBeenCalledWith("/snippets/snip_2");
  });
});
