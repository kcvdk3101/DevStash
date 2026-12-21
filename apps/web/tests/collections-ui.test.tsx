import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import HomePage from "@/app/page";
import { CreateSnippetModal } from "@/components/CreateSnippetModal";
import { SnippetPreview } from "@/components/SnippetPreview";
import { SnippetSidebar } from "@/components/SnippetSidebar";
import type { Collection, Snippet, User } from "@/lib/api";
import { renderWithQueryClient } from "./test-utils";

const mockUser: User = {
  id: "user_1",
  email: "dev@devstash.local",
  name: "Dev User",
  createdAt: "2026-12-20T00:00:00.000Z",
};

const colDocker: Collection = {
  id: "col_docker",
  name: "Docker",
  snippetCount: 2,
  createdAt: "2026-12-20T00:00:00.000Z",
  updatedAt: "2026-12-20T00:00:00.000Z",
};

const colSql: Collection = {
  id: "col_sql",
  name: "SQL",
  snippetCount: 0,
  createdAt: "2026-12-20T00:00:00.000Z",
  updatedAt: "2026-12-20T00:00:00.000Z",
};

const sampleSnippet: Snippet = {
  id: "snip_1",
  title: "Docker Prune",
  language: "bash",
  content: "docker system prune -af",
  notes: "",
  tags: ["docker"],
  isPublic: false,
  isPinned: false,
  shareId: null,
  collectionId: "col_docker",
  createdAt: "2026-12-20T00:00:00.000Z",
  updatedAt: "2026-12-20T00:00:00.000Z",
};

function baseSidebarProps() {
  return {
    user: mockUser,
    langFilter: "",
    tagFilter: "",
    allTags: [],
    loggingOut: false,
    logoutError: null,
    onNewSnippet: vi.fn(),
    onSelectLang: vi.fn(),
    onToggleTag: vi.fn(),
    onLogout: vi.fn(),
    onSelectCollection: vi.fn(),
    onRetryCollections: vi.fn(),
    onClearCollectionActionError: vi.fn(),
    onCreateCollection: vi.fn(async () => colDocker),
    onRenameCollection: vi.fn(async () => ({ ...colDocker, name: "Containers" })),
    onDeleteCollection: vi.fn(async () => true),
  };
}

describe("Collections UI (AC-4, AC-5)", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("renders loading, error+retry, and empty states for collections in SnippetSidebar", () => {
    const props = baseSidebarProps();
    const { rerender } = render(
      <SnippetSidebar {...props} collections={[]} collectionsLoading={true} />
    );

    expect(screen.getByRole("status")).toBeTruthy();

    rerender(
      <SnippetSidebar
        {...props}
        collections={[]}
        collectionsError="Failed to load collections"
      />
    );
    expect(screen.getByRole("alert").textContent).toContain("Failed to load collections");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(props.onRetryCollections).toHaveBeenCalledTimes(1);

    rerender(<SnippetSidebar {...props} collections={[]} />);
    expect(screen.getByText("No collections yet.")).toBeTruthy();
  });

  it("supports inline create, rename, delete, action error, and pending double-submit guards", async () => {
    const props = baseSidebarProps();
    const { rerender } = render(
      <SnippetSidebar {...props} collections={[colDocker, colSql]} />
    );

    expect(screen.getByText("Docker")).toBeTruthy();
    expect(screen.getByText("2")).toBeTruthy();

    // Create collection
    fireEvent.click(screen.getByRole("button", { name: "New collection" }));
    const nameInput = screen.getByRole("textbox", { name: "New collection name" });
    fireEvent.change(nameInput, { target: { value: "Incident" } });
    fireEvent.click(screen.getByRole("button", { name: "Save collection" }));

    await waitFor(() => {
      expect(props.onCreateCollection).toHaveBeenCalledWith("Incident");
    });

    // Rename collection
    fireEvent.click(screen.getByRole("button", { name: "Rename Docker" }));
    const renameInput = screen.getByRole("textbox", { name: "Rename Docker input" });
    fireEvent.change(renameInput, { target: { value: "Containers" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Docker" }));

    await waitFor(() => {
      expect(props.onRenameCollection).toHaveBeenCalledWith("col_docker", "Containers");
    });

    // Delete collection
    fireEvent.click(screen.getByRole("button", { name: "Delete SQL" }));
    await waitFor(() => {
      expect(props.onDeleteCollection).toHaveBeenCalledWith("col_sql");
    });

    // Pending guards disable rename/delete buttons and actionError renders cleanly
    rerender(
      <SnippetSidebar
        {...props}
        collections={[colDocker]}
        deletingCollectionId="col_docker"
        collectionActionError="Collection name already exists"
      />
    );
    expect(screen.getByRole("alert").textContent).toContain("Collection name already exists");
    expect((screen.getByRole("button", { name: "Rename Docker" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Delete Docker" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("lets CreateSnippetModal pick a collection and defaults from active folder filter", async () => {
    const onCreate = vi.fn(async () => sampleSnippet);
    const onClose = vi.fn();

    render(
      <CreateSnippetModal
        open={true}
        saving={false}
        collections={[colDocker, colSql]}
        defaultCollectionId="col_docker"
        onClose={onClose}
        onCreate={onCreate}
      />
    );

    const select = screen.getByRole("combobox", { name: "Collection" }) as HTMLSelectElement;
    expect(select.value).toBe("col_docker");

    fireEvent.change(select, { target: { value: "col_sql" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Title" }), {
      target: { value: "Index Query" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Snippet content" }), {
      target: { value: "SELECT 1;" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save Snippet" }));

    await waitFor(() => {
      expect(onCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Index Query",
          collectionId: "col_sql",
        })
      );
    });
  });

  it("lets SnippetPreview move a snippet between collections and disables while moving", () => {
    const onChangeCollection = vi.fn();
    const { rerender } = render(
      <SnippetPreview
        snippet={sampleSnippet}
        pinningId={null}
        sharingId={null}
        deletingId={null}
        actionError={null}
        onTogglePin={vi.fn()}
        onToggleShare={vi.fn()}
        onDelete={vi.fn()}
        collections={[colDocker, colSql]}
        onChangeCollection={onChangeCollection}
      />
    );

    const select = screen.getByRole("combobox", {
      name: "Snippet collection",
    }) as HTMLSelectElement;
    expect(select.value).toBe("col_docker");

    fireEvent.change(select, { target: { value: "" } });
    expect(onChangeCollection).toHaveBeenCalledWith(sampleSnippet, null);

    fireEvent.change(select, { target: { value: "col_sql" } });
    expect(onChangeCollection).toHaveBeenCalledWith(sampleSnippet, "col_sql");

    rerender(
      <SnippetPreview
        snippet={sampleSnippet}
        pinningId={null}
        sharingId={null}
        deletingId={null}
        actionError={null}
        onTogglePin={vi.fn()}
        onToggleShare={vi.fn()}
        onDelete={vi.fn()}
        collections={[colDocker, colSql]}
        movingCollectionId={sampleSnippet.id}
        onChangeCollection={onChangeCollection}
      />
    );
    expect(
      (screen.getByRole("combobox", { name: "Snippet collection" }) as HTMLSelectElement).disabled
    ).toBe(true);
  });

  it("syncs HomePage filtering, active collection deletion reset, and snippet count refresh", async () => {
    const snippetUrls: string[] = [];
    let collectionsState: Collection[] = [{ ...colDocker, snippetCount: 1 }, { ...colSql, snippetCount: 0 }];
    let currentSnippet: Snippet = { ...sampleSnippet };

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? "GET";

        if (url.includes("/api/auth/me")) {
          return new Response(JSON.stringify({ user: mockUser }), { status: 200 });
        }
        if (url.includes("/api/collections") && method === "GET") {
          return new Response(JSON.stringify({ items: collectionsState }), { status: 200 });
        }
        if (url.includes("/api/collections/col_docker") && method === "DELETE") {
          collectionsState = collectionsState.filter((c) => c.id !== "col_docker");
          currentSnippet = { ...currentSnippet, collectionId: null };
          return new Response(null, { status: 204 });
        }
        if (url.includes("/api/snippets/snip_1") && method === "PATCH") {
          const body = JSON.parse(String(init?.body ?? "{}")) as { collectionId?: string | null };
          currentSnippet = { ...currentSnippet, collectionId: body.collectionId ?? null };
          collectionsState = [
            { ...colDocker, snippetCount: 0 },
            { ...colSql, snippetCount: 1 },
          ];
          return new Response(JSON.stringify({ snippet: currentSnippet }), { status: 200 });
        }
        if (url.includes("/api/snippets") && method === "GET") {
          snippetUrls.push(url);
          return new Response(
            JSON.stringify({ items: [currentSnippet], total: 1, hasMore: false, nextCursor: null }),
            { status: 200 }
          );
        }
        return new Response(null, { status: 404 });
      })
    );

    renderWithQueryClient(<HomePage />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Docker 1/ })).toBeTruthy();
    });

    // Select Docker collection filter
    fireEvent.click(screen.getByRole("button", { name: /Docker 1/ }));
    await waitFor(() => {
      expect(snippetUrls.some((u) => u.includes("collectionId=col_docker"))).toBe(true);
    });

    // Move snippet to SQL -> updates collection counts from API refetch
    fireEvent.change(screen.getByRole("combobox", { name: "Snippet collection" }), {
      target: { value: "col_sql" },
    });
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /SQL 1/ })).toBeTruthy();
    });

    // Delete active Docker collection -> resets filter back to All (no collectionId param)
    const countBeforeDelete = snippetUrls.length;
    fireEvent.click(screen.getByRole("button", { name: "Delete Docker" }));
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: "Delete Docker" })).toBeNull();
      const afterUrls = snippetUrls.slice(countBeforeDelete);
      expect(afterUrls.some((u) => !u.includes("collectionId="))).toBe(true);
    });
  });

  it("clears stale selectedOverride.collectionId when deleting a collection for a Cmd+K-selected snippet", async () => {
    const outOfListSnippet: Snippet = {
      ...sampleSnippet,
      id: "snip_palette",
      title: "Palette Docker Runbook",
      collectionId: "col_docker",
    };
    const listSnippet: Snippet = {
      ...sampleSnippet,
      id: "snip_other",
      title: "Other Loose Note",
      collectionId: null,
    };
    let collectionsState: Collection[] = [{ ...colDocker, snippetCount: 1 }];

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? "GET";

        if (url.includes("/api/auth/me")) {
          return new Response(JSON.stringify({ user: mockUser }), { status: 200 });
        }
        if (url.includes("/api/collections") && method === "GET") {
          return new Response(JSON.stringify({ items: collectionsState }), { status: 200 });
        }
        if (url.includes("/api/collections/col_docker") && method === "DELETE") {
          collectionsState = [];
          return new Response(null, { status: 204 });
        }
        if (url.includes("/api/snippets") && method === "GET") {
          if (url.includes("limit=12")) {
            return new Response(
              JSON.stringify({ items: [outOfListSnippet], total: 1 }),
              { status: 200 }
            );
          }
          return new Response(
            JSON.stringify({ items: [listSnippet], total: 1, hasMore: false, nextCursor: null }),
            { status: 200 }
          );
        }
        return new Response(null, { status: 404 });
      })
    );

    renderWithQueryClient(<HomePage />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Delete Docker" })).toBeTruthy();
    });

    // Select out-of-list snippet via Cmd+K (stored in selectedOverride)
    fireEvent.keyDown(window, { key: "k", metaKey: true });
    await waitFor(() => {
      expect(screen.getByRole("option", { name: /Palette Docker Runbook/ })).toBeTruthy();
    });
    const paletteDialog = screen.getByRole("dialog", { name: "Command palette" });
    fireEvent.keyDown(within(paletteDialog).getByRole("textbox", { name: "Search snippets" }), {
      key: "Enter",
    });

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Palette Docker Runbook" })).toBeTruthy();
      expect(
        (screen.getByRole("combobox", { name: "Snippet collection" }) as HTMLSelectElement).value
      ).toBe("col_docker");
    });

    // Delete Docker collection -> selectedOverride.collectionId resets cleanly to ""
    fireEvent.click(screen.getByRole("button", { name: "Delete Docker" }));
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: "Delete Docker" })).toBeNull();
      expect(
        (screen.getByRole("combobox", { name: "Snippet collection" }) as HTMLSelectElement).value
      ).toBe("");
    });
  });

  it("disables rename/delete controls across all rows while any collection mutation is pending and clears actionError on dismiss", () => {
    const props = baseSidebarProps();
    render(
      <SnippetSidebar
        {...props}
        collections={[colDocker, colSql]}
        deletingCollectionId="col_docker"
        collectionActionError="Collection name already exists"
      />
    );

    expect((screen.getByRole("button", { name: "Rename SQL" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Delete SQL" }) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "New collection" }));
    expect(props.onClearCollectionActionError).toHaveBeenCalledTimes(1);
  });
});
