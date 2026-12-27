import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import HomePage from "@/app/page";
import type { Snippet, User } from "@/lib/api";
import { renderWithQueryClient } from "./test-utils";

const mockUser: User = {
  id: "user_1",
  email: "dev@devstash.local",
  name: "Dev User",
  createdAt: "2026-12-05T00:00:00.000Z",
};

const sampleSnippet: Snippet = {
  id: "snip_1",
  title: "Docker Cleanup",
  language: "bash",
  content: "docker system prune -f",
  notes: "Use cautiously",
  tags: ["docker", "ops"],
  isPublic: false,
  isPinned: false,
  shareId: null,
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

describe("HomePage refactored flows (AC-1..AC-7)", () => {
  afterEach(() => {
    vi.useRealTimers();
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("shows error state on list failure and recovers when clicking Retry (AC-4)", async () => {
    let listAttempts = 0;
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
        if (url.includes("/api/snippets")) {
          listAttempts += 1;
          if (listAttempts === 1) {
            return new Response(
              JSON.stringify({ error: { code: "INTERNAL_ERROR", message: "Database unavailable" } }),
              { status: 500 }
            );
          }
          return new Response(JSON.stringify({ items: [sampleSnippet], total: 1 }), {
            status: 200,
          });
        }
        return new Response(null, { status: 404 });
      })
    );

    renderWithQueryClient(<HomePage />);

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain("Database unavailable");
    });

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    await waitFor(() => {
      expect(screen.getAllByText("Docker Cleanup").length).toBeGreaterThan(0);
    });
    expect(listAttempts).toBe(2);
  });

  it("renders empty CTA and disables Save Snippet while create request is pending (AC-4, AC-5)", async () => {
    const deferredCreate = createDeferred<Response>();
    let snippetsOnServer: Snippet[] = [];
    let postCalls = 0;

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
        if (url.includes("/api/snippets") && (!init?.method || init.method === "GET")) {
          return new Response(
            JSON.stringify({ items: snippetsOnServer, total: snippetsOnServer.length }),
            { status: 200 }
          );
        }
        if (url.endsWith("/api/snippets") && init?.method === "POST") {
          postCalls += 1;
          return deferredCreate.promise;
        }
        return new Response(null, { status: 404 });
      })
    );

    renderWithQueryClient(<HomePage />);

    await waitFor(() => {
      expect(screen.getByText("No snippets found. Create your first one!")).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "Create Snippet" }));

    fireEvent.change(screen.getByPlaceholderText("Title"), {
      target: { value: "Docker Cleanup" },
    });
    fireEvent.change(screen.getByPlaceholderText("Paste code or command..."), {
      target: { value: "docker system prune -f" },
    });

    const saveBtn = screen.getByRole("button", { name: "Save Snippet" });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      const savingBtn = screen.getByRole("button", { name: "Saving..." }) as HTMLButtonElement;
      expect(savingBtn.disabled).toBe(true);
    });

    // Attempting a second submit while pending must not trigger another POST
    fireEvent.submit(saveBtn.closest("form")!);
    expect(postCalls).toBe(1);

    snippetsOnServer = [sampleSnippet];
    deferredCreate.resolve(
      new Response(JSON.stringify({ snippet: sampleSnippet }), { status: 201 })
    );

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(screen.getAllByText("Docker Cleanup").length).toBeGreaterThan(0);
    });
  });

  it("debounces search input by 250ms and ignores stale out-of-order responses (AC-3)", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const firstQueryDeferred = createDeferred<Response>();
    const listUrls: string[] = [];

    const freshResult: Snippet = {
      ...sampleSnippet,
      id: "snip_fresh",
      title: "Fresh Match",
    };
    const staleResult: Snippet = {
      ...sampleSnippet,
      id: "snip_stale",
      title: "Stale Match",
    };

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
        if (url.includes("/api/snippets")) {
          listUrls.push(url);
          if (url.includes("q=first")) {
            return firstQueryDeferred.promise;
          }
          if (url.includes("q=second")) {
            return new Response(JSON.stringify({ items: [freshResult], total: 1 }), { status: 200 });
          }
          return new Response(JSON.stringify({ items: [sampleSnippet], total: 1 }), {
            status: 200,
          });
        }
        return new Response(null, { status: 404 });
      })
    );

    renderWithQueryClient(<HomePage />);

    await waitFor(() => {
      expect(screen.getAllByText("Docker Cleanup").length).toBeGreaterThan(0);
    });
    expect(listUrls).toHaveLength(1);

    const searchInput = screen.getByPlaceholderText("Search snippets...");
    fireEvent.change(searchInput, { target: { value: "fi" } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });
    fireEvent.change(searchInput, { target: { value: "first" } });

    // Before 250ms passes, no extra request is sent
    expect(listUrls).toHaveLength(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(260);
    });
    expect(listUrls).toEqual(["/api/snippets", "/api/snippets?q=first"]);

    // Now type a newer query before the first search resolves
    fireEvent.change(searchInput, { target: { value: "second" } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(260);
    });

    await waitFor(() => {
      expect(screen.getAllByText("Fresh Match").length).toBeGreaterThan(0);
    });

    // Resolving the older `first` request later must NOT overwrite `Fresh Match`
    await act(async () => {
      firstQueryDeferred.resolve(
        new Response(JSON.stringify({ items: [staleResult], total: 1 }), { status: 200 })
      );
      await Promise.resolve();
    });

    expect(screen.getAllByText("Fresh Match").length).toBeGreaterThan(0);
    expect(screen.queryByText("Stale Match")).toBeNull();
  });

  it("prevents double-submit on share toggle and surfaces delete errors (AC-4, AC-5)", async () => {
    const shareDeferred = createDeferred<Response>();
    let patchCalls = 0;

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
        if (url.includes("/api/snippets") && (!init?.method || init.method === "GET")) {
          return new Response(JSON.stringify({ items: [sampleSnippet], total: 1 }), {
            status: 200,
          });
        }
        if (init?.method === "PATCH") {
          patchCalls += 1;
          return shareDeferred.promise;
        }
        if (init?.method === "DELETE") {
          return new Response(
            JSON.stringify({ error: { code: "INTERNAL_ERROR", message: "Delete failed" } }),
            { status: 500 }
          );
        }
        return new Response(null, { status: 404 });
      })
    );

    renderWithQueryClient(<HomePage />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Private" })).toBeTruthy();
    });

    const shareButton = screen.getByRole("button", { name: "Private" }) as HTMLButtonElement;
    fireEvent.click(shareButton);
    expect(shareButton.disabled).toBe(true);
    fireEvent.click(shareButton);
    await waitFor(() => {
      expect(patchCalls).toBe(1);
    });

    shareDeferred.resolve(
      new Response(
        JSON.stringify({ snippet: { ...sampleSnippet, isPublic: true, shareId: "pub123" } }),
        { status: 200 }
      )
    );

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Public" })).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "Delete snippet" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm delete" }));

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe("Delete failed");
    });
  });

  it("disables AuthForm while pending, shows login error, and clears error on mode toggle", async () => {
    const deferredLogin = createDeferred<Response>();
    let loginCalls = 0;

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === "string" ? input : input.toString();
        if (url.endsWith("/api/auth/me")) {
          return new Response(JSON.stringify({ error: { code: "UNAUTHORIZED" } }), {
            status: 401,
          });
        }
        if (url.endsWith("/api/auth/login") && init?.method === "POST") {
          loginCalls += 1;
          return deferredLogin.promise;
        }
        return new Response(null, { status: 404 });
      })
    );

    renderWithQueryClient(<HomePage />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Sign In" })).toBeTruthy();
    });

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "dev@devstash.local" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "wrong-password" },
    });

    const signInBtn = screen.getByRole("button", { name: "Sign In" });
    fireEvent.click(signInBtn);

    await waitFor(() => {
      const pendingBtn = screen.getByRole("button", { name: "Signing in..." }) as HTMLButtonElement;
      expect(pendingBtn.disabled).toBe(true);
    });

    fireEvent.submit(signInBtn.closest("form")!);
    expect(loginCalls).toBe(1);

    deferredLogin.resolve(
      new Response(JSON.stringify({ error: { code: "INVALID_CREDENTIALS", message: "Invalid email or password" } }), {
        status: 401,
      })
    );

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe("Invalid email or password");
    });

    fireEvent.click(screen.getByRole("button", { name: "Need an account? Register" }));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByLabelText("Name")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Create Account" })).toBeTruthy();
  });

  it("preserves SnippetFormModal inputs on error, closes on Escape, and clears active filters", async () => {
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
        if (url.includes("/api/snippets") && (!init?.method || init.method === "GET")) {
          if (url.includes("lang=python")) {
            return new Response(JSON.stringify({ items: [], total: 0 }), { status: 200 });
          }
          return new Response(JSON.stringify({ items: [sampleSnippet], total: 1 }), {
            status: 200,
          });
        }
        if (url.endsWith("/api/snippets") && init?.method === "POST") {
          return new Response(
            JSON.stringify({ error: { code: "VALIDATION_ERROR", message: "Title is invalid" } }),
            { status: 400 }
          );
        }
        return new Response(null, { status: 404 });
      })
    );

    renderWithQueryClient(<HomePage />);

    await waitFor(() => {
      expect(screen.getAllByText("Docker Cleanup").length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getByRole("button", { name: "New Snippet" }));
    const titleInput = screen.getByLabelText("Title") as HTMLInputElement;
    fireEvent.change(titleInput, { target: { value: "My Draft" } });
    fireEvent.change(screen.getByLabelText("Snippet content"), {
      target: { value: "echo hi" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save Snippet" }));

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe("Title is invalid");
    });
    expect(titleInput.value).toBe("My Draft");

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "python" }));
    await waitFor(() => {
      expect(screen.getByText("No snippets match the current filters.")).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    await waitFor(() => {
      expect(screen.getAllByText("Docker Cleanup").length).toBeGreaterThan(0);
    });
  });

  it("clears actionError on snippet switch and surfaces clipboard and logout errors", async () => {
    const secondSnippet: Snippet = {
      ...sampleSnippet,
      id: "snip_2",
      title: "Second Snippet",
    };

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
        if (url.includes("/api/snippets") && (!init?.method || init.method === "GET")) {
          return new Response(
            JSON.stringify({ items: [sampleSnippet, secondSnippet], total: 2 }),
            { status: 200 }
          );
        }
        if (init?.method === "PATCH") {
          return new Response(
            JSON.stringify({ error: { code: "INTERNAL_ERROR", message: "Pin update failed" } }),
            { status: 500 }
          );
        }
        if (url.endsWith("/api/auth/logout") && init?.method === "POST") {
          return new Response(
            JSON.stringify({ error: { code: "INTERNAL_ERROR", message: "Logout unavailable" } }),
            { status: 500 }
          );
        }
        return new Response(null, { status: 404 });
      })
    );

    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: undefined,
    });

    renderWithQueryClient(<HomePage />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Pin" })).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "Pin" }));
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe("Pin update failed");
    });

    fireEvent.click(screen.getByRole("button", { name: /Second Snippet/i }));
    expect(screen.queryByRole("alert")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Copy code block" }));
    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe(
        "Clipboard is unavailable in this browser context."
      );
    });

    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe("Logout unavailable");
    });
  });
});
