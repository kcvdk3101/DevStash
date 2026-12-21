import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import HomePage from "../src/app/page";
import type { Snippet } from "../src/lib/api";
import { renderWithQueryClient } from "./test-utils";

const mockUser = {
  id: "user_1",
  email: "dev@devstash.local",
  name: "Dev User",
  createdAt: "2026-12-05T00:00:00.000Z",
};

const pinnedSnippet: Snippet = {
  id: "snip_pinned",
  title: "Pinned Runbook",
  language: "bash",
  content: "docker ps",
  notes: "",
  tags: ["ops"],
  isPublic: false,
  isPinned: true,
  shareId: null,
  createdAt: "2026-12-05T00:00:00.000Z",
  updatedAt: "2026-12-05T00:00:00.000Z",
};

const unpinnedSnippet: Snippet = {
  id: "snip_unpinned",
  title: "Unpinned Helper",
  language: "typescript",
  content: "export const ok = true;",
  notes: "",
  tags: ["ts"],
  isPublic: false,
  isPinned: false,
  shareId: null,
  createdAt: "2026-12-05T01:00:00.000Z",
  updatedAt: "2026-12-05T01:00:00.000Z",
};

function stubDashboardFetch(
  initialSnippets: Snippet[],
  onPatch?: (url: string, init?: RequestInit) => Response | Promise<Response>
) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input.toString();

    if (url.endsWith("/api/auth/me")) {
      return new Response(JSON.stringify({ user: mockUser }), { status: 200 });
    }
    if (url.includes("/api/collections")) {
      return new Response(JSON.stringify({ items: [] }), { status: 200 });
    }

    if (url.includes("/api/snippets?") || url.endsWith("/api/snippets")) {
      if (!init?.method || init.method === "GET") {
        return new Response(
          JSON.stringify({ items: initialSnippets, total: initialSnippets.length }),
          { status: 200 }
        );
      }
    }

    if (init?.method === "PATCH" && onPatch) {
      return onPatch(url, init);
    }

    return new Response(JSON.stringify({ error: { code: "NOT_FOUND", message: "Not found" } }), {
      status: 404,
    });
  });

  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("HomePage pin snippets (AC-5, AC-6)", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("displays a pin indicator in the sidebar for pinned snippets only (AC-5)", async () => {
    stubDashboardFetch([pinnedSnippet, unpinnedSnippet]);

    renderWithQueryClient(<HomePage />);

    await waitFor(() => {
      expect(screen.getAllByText("Pinned Runbook").length).toBeGreaterThan(0);
    });

    const pinIndicators = screen.getAllByLabelText("Pinned");
    expect(pinIndicators).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Pinned" })).toBeTruthy();
  });

  it("pins an unpinned snippet, sends PATCH, and moves it to the top of the list (AC-6)", async () => {
    const updatedSnippet: Snippet = { ...unpinnedSnippet, isPinned: true };
    const fetchMock = stubDashboardFetch([pinnedSnippet, unpinnedSnippet], () =>
      new Response(JSON.stringify({ snippet: updatedSnippet }), { status: 200 })
    );

    renderWithQueryClient(<HomePage />);

    await waitFor(() => {
      expect(screen.getByText("Unpinned Helper")).toBeTruthy();
    });

    // Select the unpinned snippet
    fireEvent.click(screen.getByRole("button", { name: /Unpinned Helper/i }));
    fireEvent.click(screen.getByRole("button", { name: "Pin" }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Pinned" })).toBeTruthy();
      expect(screen.getAllByLabelText("Pinned")).toHaveLength(2);
    });

    const patchCall = fetchMock.mock.calls.find(
      ([url, init]) =>
        typeof url === "string" &&
        url.endsWith(`/api/snippets/${unpinnedSnippet.id}`) &&
        init?.method === "PATCH"
    );
    expect(patchCall).toBeTruthy();
    expect(JSON.parse(String(patchCall?.[1]?.body))).toEqual({ isPinned: true });

    // Confirm Unpinned Helper (updatedAt 01:00) moved above Pinned Runbook (updatedAt 00:00)
    const snippetButtons = screen
      .getAllByRole("button")
      .filter((btn) =>
        btn.textContent?.includes("Pinned Runbook") || btn.textContent?.includes("Unpinned Helper")
      );
    expect(snippetButtons[0].textContent).toContain("Unpinned Helper");
    expect(snippetButtons[1].textContent).toContain("Pinned Runbook");
  });

  it("unpins a pinned snippet and sends isPinned: false (AC-6)", async () => {
    const unpinnedResult: Snippet = { ...pinnedSnippet, isPinned: false };
    const fetchMock = stubDashboardFetch([pinnedSnippet], () =>
      new Response(JSON.stringify({ snippet: unpinnedResult }), { status: 200 })
    );

    renderWithQueryClient(<HomePage />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Pinned" })).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "Pinned" }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Pin" })).toBeTruthy();
      expect(screen.queryByLabelText("Pinned")).toBeNull();
    });

    const patchCall = fetchMock.mock.calls.find(
      ([, init]) => init?.method === "PATCH"
    );
    expect(JSON.parse(String(patchCall?.[1]?.body))).toEqual({ isPinned: false });
  });

  it("shows an error alert and preserves state when PATCH fails", async () => {
    stubDashboardFetch([unpinnedSnippet], () =>
      new Response(
        JSON.stringify({ error: { code: "INTERNAL_ERROR", message: "Failed to update pin" } }),
        { status: 500 }
      )
    );

    renderWithQueryClient(<HomePage />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Pin" })).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "Pin" }));

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe("Failed to update pin");
    });
    expect(screen.getByRole("button", { name: "Pin" })).toBeTruthy();
  });
});
