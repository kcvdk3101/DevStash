import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import HomePage from "@/app/page";
import { SnippetFormModal } from "@/components/SnippetFormModal";
import { SnippetPreview } from "@/components/SnippetPreview";
import { SnippetSidebar } from "@/components/SnippetSidebar";
import type { Collection, Snippet, User } from "@/lib/api";
import { LANGUAGES } from "@/lib/snippets";
import { getTechColor } from "@/lib/techColors";
import { renderWithQueryClient } from "./test-utils";

const mockUser: User = {
  id: "u_1",
  email: "dev@devstash.local",
  name: "Dev User",
  createdAt: "2026-12-01T00:00:00.000Z",
};

const colInfra: Collection = {
  id: "col_infra",
  name: "Infra",
  snippetCount: 1,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
};

const colBackend: Collection = {
  id: "col_backend",
  name: "Backend",
  snippetCount: 0,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
};

const sampleSnippet: Snippet = {
  id: "snip_1",
  title: "Multi-Stage Dockerfile",
  language: "dockerfile",
  content: "FROM node:22-alpine\nWORKDIR /app",
  notes: "Keep images lean.",
  tags: ["docker", "ops"],
  isPublic: true,
  isPinned: true,
  shareId: "share-docker-1",
  collectionId: "col_infra",
  createdAt: "2026-12-10T00:00:00.000Z",
  updatedAt: "2026-12-10T00:00:00.000Z",
};

describe("Edit & Duplicate Snippet UI and 18 Languages (Spec 014)", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("renders SnippetFormModal in edit mode, preserves legacy custom language, and surfaces errors without losing input (AC-2, AC-3, AC-5)", async () => {
    const legacySnippet: Snippet = {
      ...sampleSnippet,
      id: "snip_legacy",
      title: "Perl Log Parser",
      language: "perl",
      content: "perl -ne 'print if /ERROR/' app.log",
      notes: "Legacy parser",
      tags: ["logs", "perl"],
      collectionId: "col_infra",
    };

    const onUpdate = vi
      .fn()
      .mockRejectedValueOnce(new Error("Title is too short"))
      .mockResolvedValueOnce({ ...legacySnippet, title: "Updated Perl Parser" });
    const onClose = vi.fn();

    render(
      <SnippetFormModal
        open={true}
        mode="edit"
        initialSnippet={legacySnippet}
        saving={false}
        collections={[colInfra, colBackend]}
        onClose={onClose}
        onUpdate={onUpdate}
      />
    );

    expect(screen.getByRole("dialog", { name: "Edit Snippet" })).toBeTruthy();
    const titleInput = screen.getByLabelText("Title") as HTMLInputElement;
    const languageSelect = screen.getByLabelText("Language") as HTMLSelectElement;
    const collectionSelect = screen.getByLabelText("Collection") as HTMLSelectElement;
    const tagsInput = screen.getByLabelText("Tags") as HTMLInputElement;

    expect(titleInput.value).toBe("Perl Log Parser");
    expect(languageSelect.value).toBe("perl");
    expect(collectionSelect.value).toBe("col_infra");
    expect(tagsInput.value).toBe("logs, perl");

    // Switching away from legacy language and back keeps legacy option available (AC-3)
    fireEvent.change(languageSelect, { target: { value: "python" } });
    expect(languageSelect.value).toBe("python");
    fireEvent.change(languageSelect, { target: { value: "perl" } });
    expect(languageSelect.value).toBe("perl");

    fireEvent.change(titleInput, { target: { value: "Updated Perl Parser" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe("Title is too short");
    });
    expect(titleInput.value).toBe("Updated Perl Parser");
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() => {
      expect(onUpdate).toHaveBeenLastCalledWith("snip_legacy", {
        title: "Updated Perl Parser",
        language: "perl",
        content: legacySnippet.content,
        notes: legacySnippet.notes,
        tags: ["logs", "perl"],
        collectionId: "col_infra",
      });
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  it("pre-fills SnippetFormModal in duplicate mode with clamped title, preserves legacy language, and resets isPublic/isPinned (AC-3, AC-4)", async () => {
    const longTitle = "Long Snippet Title ".repeat(12).trim();
    const sourceSnippet: Snippet = {
      ...sampleSnippet,
      title: longTitle,
      language: "toml",
      isPublic: true,
      isPinned: true,
    };

    const onCreate = vi.fn(async () => ({ ...sourceSnippet, id: "snip_copy" }));
    const onClose = vi.fn();

    render(
      <SnippetFormModal
        open={true}
        mode="duplicate"
        initialSnippet={sourceSnippet}
        saving={false}
        collections={[colInfra, colBackend]}
        onClose={onClose}
        onCreate={onCreate}
      />
    );

    expect(screen.getByRole("dialog", { name: "Duplicate Snippet" })).toBeTruthy();
    const titleInput = screen.getByLabelText("Title") as HTMLInputElement;
    const languageSelect = screen.getByLabelText("Language") as HTMLSelectElement;

    const expectedTitle = titleInput.value;
    expect(expectedTitle.endsWith(" (Copy)")).toBe(true);
    expect(expectedTitle.length).toBeLessThanOrEqual(160);
    expect(languageSelect.value).toBe("toml");

    fireEvent.click(screen.getByRole("button", { name: "Save Copy" }));

    await waitFor(() => {
      expect(onCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          title: expectedTitle,
          language: "toml",
          content: sourceSnippet.content,
          notes: sourceSnippet.notes,
          tags: sourceSnippet.tags,
          collectionId: "col_infra",
          isPublic: false,
          isPinned: false,
        })
      );
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  it("disables modal and preview controls during pending saves to prevent double-submit (AC-5)", () => {
    const onClose = vi.fn();
    render(
      <SnippetFormModal
        open={true}
        mode="edit"
        initialSnippet={sampleSnippet}
        saving={true}
        collections={[colInfra]}
        onClose={onClose}
        onUpdate={vi.fn(async () => sampleSnippet)}
      />
    );

    expect((screen.getByRole("button", { name: "Saving..." }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Cancel" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Close modal" }) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();

    // Backdrop click is also blocked while saving (AC-5)
    fireEvent.click(screen.getByRole("dialog", { name: "Edit Snippet" }));
    expect(onClose).not.toHaveBeenCalled();

    cleanup();

    // Guard: mode="edit" without initialSnippet never falls through to onCreate
    const onCreateGuard = vi.fn(async () => sampleSnippet);
    render(
      <SnippetFormModal
        open={true}
        mode="edit"
        initialSnippet={null}
        saving={false}
        onClose={vi.fn()}
        onCreate={onCreateGuard}
      />
    );
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Orphan Edit" } });
    fireEvent.change(screen.getByLabelText("Snippet content"), { target: { value: "x" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    expect(screen.getByRole("alert").textContent).toContain("missing target snippet");
    expect(onCreateGuard).not.toHaveBeenCalled();

    cleanup();

    const { rerender } = render(
      <SnippetPreview
        snippet={sampleSnippet}
        pinningId={null}
        sharingId={null}
        deletingId={null}
        updatingId={sampleSnippet.id}
        actionError={null}
        onEdit={vi.fn()}
        onDuplicate={vi.fn()}
        onTogglePin={vi.fn()}
        onToggleShare={vi.fn()}
        onDelete={vi.fn()}
        collections={[colInfra]}
        onChangeCollection={vi.fn()}
      />
    );

    expect((screen.getByRole("button", { name: "Edit" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Duplicate" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Pinned" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Public" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Delete snippet" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("combobox", { name: "Snippet collection" }) as HTMLSelectElement).disabled).toBe(
      true
    );

    rerender(
      <SnippetPreview
        snippet={sampleSnippet}
        pinningId={null}
        sharingId={null}
        deletingId={sampleSnippet.id}
        updatingId={null}
        actionError={null}
        onEdit={vi.fn()}
        onDuplicate={vi.fn()}
        onTogglePin={vi.fn()}
        onToggleShare={vi.fn()}
        onDelete={vi.fn()}
        collections={[colInfra]}
        onChangeCollection={vi.fn()}
      />
    );
    expect((screen.getByRole("button", { name: "Edit" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Duplicate" }) as HTMLButtonElement).disabled).toBe(true);

    rerender(
      <SnippetPreview
        snippet={sampleSnippet}
        pinningId={null}
        sharingId={null}
        deletingId={null}
        updatingId={null}
        duplicating={true}
        actionError={null}
        onEdit={vi.fn()}
        onDuplicate={vi.fn()}
        onTogglePin={vi.fn()}
        onToggleShare={vi.fn()}
        onDelete={vi.fn()}
        collections={[colInfra]}
        onChangeCollection={vi.fn()}
      />
    );
    expect((screen.getByRole("button", { name: "Edit" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Duplicate" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("runs full dashboard Edit and Duplicate workflows end-to-end with XSS-safe rendering (AC-2, AC-4, AC-9)", async () => {
    let store: Snippet[] = [sampleSnippet];
    const patchBodies: Array<Record<string, unknown>> = [];
    const postBodies: Array<Record<string, unknown>> = [];

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === "string" ? input : input.toString();
        const method = init?.method ?? "GET";

        if (url.endsWith("/api/auth/me")) {
          return new Response(JSON.stringify({ user: mockUser }), { status: 200 });
        }
        if (url.includes("/api/collections") && method === "GET") {
          return new Response(JSON.stringify({ items: [colInfra, colBackend] }), { status: 200 });
        }
        if (url.includes("/api/snippets") && method === "GET") {
          return new Response(
            JSON.stringify({ items: store, total: store.length, hasMore: false, nextCursor: null }),
            { status: 200 }
          );
        }
        if (url.endsWith(`/api/snippets/${sampleSnippet.id}`) && method === "PATCH") {
          const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
          patchBodies.push(body);
          const updated: Snippet = {
            ...store[0],
            title: String(body.title ?? store[0].title),
            language: String(body.language ?? store[0].language),
            content: String(body.content ?? store[0].content),
            notes: String(body.notes ?? store[0].notes),
            tags: Array.isArray(body.tags) ? (body.tags as string[]) : store[0].tags,
            collectionId:
              body.collectionId !== undefined
                ? (body.collectionId as string | null)
                : store[0].collectionId,
            updatedAt: "2026-12-26T10:00:00.000Z",
          };
          store = [updated];
          return new Response(JSON.stringify({ snippet: updated }), { status: 200 });
        }
        if (url.endsWith("/api/snippets") && method === "POST") {
          const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
          postBodies.push(body);
          const created: Snippet = {
            id: "snip_copy_2",
            title: String(body.title ?? ""),
            language: String(body.language ?? "typescript"),
            content: String(body.content ?? ""),
            notes: String(body.notes ?? ""),
            tags: Array.isArray(body.tags) ? (body.tags as string[]) : [],
            isPublic: Boolean(body.isPublic),
            isPinned: Boolean(body.isPinned),
            shareId: null,
            collectionId: (body.collectionId as string | null | undefined) ?? null,
            createdAt: "2026-12-26T10:05:00.000Z",
            updatedAt: "2026-12-26T10:05:00.000Z",
          };
          store = [store[0], created];
          return new Response(JSON.stringify({ snippet: created }), { status: 201 });
        }

        return new Response(null, { status: 404 });
      })
    );

    const { container } = renderWithQueryClient(<HomePage />);

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Multi-Stage Dockerfile" })).toBeTruthy();
    });

    // 1. Edit flow
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    const editDialog = screen.getByRole("dialog", { name: "Edit Snippet" });
    fireEvent.change(within(editDialog).getByLabelText("Title"), {
      target: { value: '<img src=x onerror=alert(1)> Rust Server' },
    });
    fireEvent.change(within(editDialog).getByLabelText("Language"), {
      target: { value: "rust" },
    });
    fireEvent.change(within(editDialog).getByLabelText("Collection"), {
      target: { value: "col_backend" },
    });
    fireEvent.click(within(editDialog).getByRole("button", { name: "Save Changes" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(
        screen.getByRole("heading", { name: "<img src=x onerror=alert(1)> Rust Server" })
      ).toBeTruthy();
    });

    expect(container.querySelector("img")).toBeNull();
    expect(patchBodies).toHaveLength(1);
    expect(patchBodies[0]).toEqual(
      expect.objectContaining({
        title: "<img src=x onerror=alert(1)> Rust Server",
        language: "rust",
        collectionId: "col_backend",
      })
    );
    expect(patchBodies[0]).not.toHaveProperty("isPublic");
    expect(patchBodies[0]).not.toHaveProperty("isPinned");
    // Original public & pinned badges preserved in SnippetPreview
    expect(screen.getByRole("button", { name: "Pinned" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Public" })).toBeTruthy();

    // 2. Duplicate flow
    fireEvent.click(screen.getByRole("button", { name: "Duplicate" }));
    const dupDialog = screen.getByRole("dialog", { name: "Duplicate Snippet" });
    const dupTitleInput = within(dupDialog).getByLabelText("Title") as HTMLInputElement;
    expect(dupTitleInput.value).toBe("<img src=x onerror=alert(1)> Rust Server (Copy)");

    fireEvent.change(dupTitleInput, { target: { value: "Rust Server Copy" } });
    fireEvent.click(within(dupDialog).getByRole("button", { name: "Save Copy" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(screen.getByRole("heading", { name: "Rust Server Copy" })).toBeTruthy();
    });

    expect(postBodies).toHaveLength(1);
    expect(postBodies[0]).toEqual(
      expect.objectContaining({
        title: "Rust Server Copy",
        language: "rust",
        collectionId: "col_backend",
        isPublic: false,
        isPinned: false,
      })
    );
    // Newly duplicated snippet defaults to unpinned & private
    expect(screen.getByRole("button", { name: "Pin" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Private" })).toBeTruthy();
  });

  it("collapses 18 languages to 8 in SnippetSidebar, keeps active language visible, and maps curated tech colors (AC-6, AC-7)", () => {
    for (const lang of LANGUAGES) {
      const style = getTechColor(lang);
      expect(style.badge).toBeTruthy();
      expect(style.activeBadge).toBeTruthy();
      expect(style.dot).toBeTruthy();
      expect(style.accentBorder).toBeTruthy();
    }

    render(
      <SnippetSidebar
        user={mockUser}
        langFilter="rust"
        tagFilter=""
        allTags={[]}
        loggingOut={false}
        logoutError={null}
        onNewSnippet={vi.fn()}
        onSelectLang={vi.fn()}
        onToggleTag={vi.fn()}
        onLogout={vi.fn()}
      />
    );

    // First 8 languages visible
    expect(screen.getByRole("button", { name: "typescript" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "dockerfile" })).toBeTruthy();
    // Active language outside top 8 stays visible when collapsed
    expect(screen.getByRole("button", { name: "rust" })).toBeTruthy();
    // Other languages beyond top 8 stay hidden until expanded
    expect(screen.queryByRole("button", { name: "markdown" })).toBeNull();
    expect(screen.queryByRole("button", { name: "java" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Show all (18)" }));
    expect(screen.getByRole("button", { name: "markdown" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "java" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "csharp" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Show less" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Show less" }));
    expect(screen.queryByRole("button", { name: "markdown" })).toBeNull();
    expect(screen.getByRole("button", { name: "rust" })).toBeTruthy();
  });

  it("re-sorts list on Edit, resets cancelled create draft on backdrop close, and keeps duplicated snippet selected outside active filter (AC-1, AC-2, AC-4)", async () => {
    const newerSnippet: Snippet = {
      ...sampleSnippet,
      id: "snip_newer",
      title: "Newer Dockerfile",
      isPinned: false,
      isPublic: false,
      shareId: null,
      updatedAt: "2026-12-20T00:00:00.000Z",
    };
    const olderSnippet: Snippet = {
      ...sampleSnippet,
      id: "snip_older",
      title: "Older Dockerfile",
      isPinned: false,
      isPublic: false,
      shareId: null,
      updatedAt: "2026-12-10T00:00:00.000Z",
    };

    let store: Snippet[] = [newerSnippet, olderSnippet];
    let collectionGetCount = 0;

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === "string" ? input : input.toString();
        const method = init?.method ?? "GET";

        if (url.endsWith("/api/auth/me")) {
          return new Response(JSON.stringify({ user: mockUser }), { status: 200 });
        }
        if (url.includes("/api/collections") && method === "GET") {
          collectionGetCount += 1;
          return new Response(JSON.stringify({ items: [colInfra, colBackend] }), { status: 200 });
        }
        if (url.includes("/api/snippets") && method === "GET") {
          const parsedUrl = new URL(url, "http://localhost");
          const langParam = parsedUrl.searchParams.get("lang");
          const filtered = langParam ? store.filter((s) => s.language === langParam) : store;
          return new Response(
            JSON.stringify({ items: filtered, total: filtered.length, hasMore: false, nextCursor: null }),
            { status: 200 }
          );
        }
        if (url.endsWith("/api/snippets/snip_older") && method === "PATCH") {
          const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
          const updated: Snippet = {
            ...olderSnippet,
            title: String(body.title ?? olderSnippet.title),
            updatedAt: "2026-12-26T12:00:00.000Z",
          };
          store = [updated, newerSnippet];
          return new Response(JSON.stringify({ snippet: updated }), { status: 200 });
        }
        if (url.endsWith("/api/snippets") && method === "POST") {
          const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
          const created: Snippet = {
            id: "snip_rust_copy",
            title: String(body.title ?? ""),
            language: String(body.language ?? "rust"),
            content: String(body.content ?? ""),
            notes: String(body.notes ?? ""),
            tags: Array.isArray(body.tags) ? (body.tags as string[]) : [],
            isPublic: Boolean(body.isPublic),
            isPinned: Boolean(body.isPinned),
            shareId: null,
            collectionId: (body.collectionId as string | null | undefined) ?? null,
            createdAt: "2026-12-26T12:05:00.000Z",
            updatedAt: "2026-12-26T12:05:00.000Z",
          };
          store = [created, ...store];
          return new Response(JSON.stringify({ snippet: created }), { status: 201 });
        }

        return new Response(null, { status: 404 });
      })
    );

    renderWithQueryClient(<HomePage />);

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Newer Dockerfile" })).toBeTruthy();
    });

    // 1. Cancelled create draft resets cleanly after backdrop close
    fireEvent.click(screen.getByRole("button", { name: "New Snippet" }));
    const draftDialog = screen.getByRole("dialog", { name: "New Snippet" });
    fireEvent.change(within(draftDialog).getByLabelText("Title"), {
      target: { value: "Abandoned Draft" },
    });
    fireEvent.click(draftDialog); // click backdrop
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "New Snippet" }));
    const freshDialog = screen.getByRole("dialog", { name: "New Snippet" });
    expect((within(freshDialog).getByLabelText("Title") as HTMLInputElement).value).toBe("");
    fireEvent.click(within(freshDialog).getByRole("button", { name: "Cancel" }));

    // 2. Edit older snippet -> re-sorts above newerSnippet & invalidates collections
    const initialCollectionFetches = collectionGetCount;
    fireEvent.click(screen.getByText("Older Dockerfile"));
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Older Dockerfile" })).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    const editDialog = screen.getByRole("dialog", { name: "Edit Snippet" });
    fireEvent.change(within(editDialog).getByLabelText("Title"), {
      target: { value: "Promoted Dockerfile" },
    });
    fireEvent.click(within(editDialog).getByRole("button", { name: "Save Changes" }));

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Promoted Dockerfile" })).toBeTruthy();
      expect(collectionGetCount).toBeGreaterThan(initialCollectionFetches);
    });

    // 3. Filter to "dockerfile", then duplicate and switch copy language to "rust":
    //    newly created copy must remain selected in SnippetPreview despite active filter
    fireEvent.click(screen.getByRole("button", { name: "dockerfile" }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Promoted Dockerfile" })).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "Duplicate" }));
    const dupDialog = screen.getByRole("dialog", { name: "Duplicate Snippet" });
    fireEvent.change(within(dupDialog).getByLabelText("Title"), {
      target: { value: "Rust Off-Filter Copy" },
    });
    fireEvent.change(within(dupDialog).getByLabelText("Language"), {
      target: { value: "rust" },
    });
    fireEvent.click(within(dupDialog).getByRole("button", { name: "Save Copy" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(screen.getByRole("heading", { name: "Rust Off-Filter Copy" })).toBeTruthy();
    });
  });
});
