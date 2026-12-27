import { act, cleanup, fireEvent, renderHook, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import HomePage from "@/app/page";
import { CommandPalette } from "@/components/CommandPalette";
import { SnippetFormModal } from "@/components/SnippetFormModal";
import { PublicShareView } from "@/components/PublicShareView";
import { SnippetPreview } from "@/components/SnippetPreview";
import { SnippetSidebar } from "@/components/SnippetSidebar";
import { useDashboardLayout } from "@/hooks/useDashboardLayout";
import type { Collection, Snippet, User } from "@/lib/api";
import { renderWithQueryClient } from "./test-utils";

const mockUser: User = {
  id: "user_1",
  email: "dev@devstash.local",
  name: "Dev User",
  createdAt: "2026-12-05T00:00:00.000Z",
};

const mockCollection: Collection = {
  id: "col_1",
  name: "DevOps",
  snippetCount: 1,
  createdAt: "2026-12-05T00:00:00.000Z",
  updatedAt: "2026-12-05T00:00:00.000Z",
};

const snippetA: Snippet = {
  id: "snip_1",
  title: "Docker Cleanup",
  language: "bash",
  content: "docker system prune -f",
  notes: "Use cautiously",
  tags: ["docker"],
  isPublic: false,
  isPinned: false,
  shareId: null,
  collectionId: "col_1",
  createdAt: "2026-12-05T00:00:00.000Z",
  updatedAt: "2026-12-05T00:00:00.000Z",
};

const snippetB: Snippet = {
  id: "snip_2",
  title: "Postgres Vacuum",
  language: "sql",
  content: "VACUUM ANALYZE;",
  notes: "Reclaim space",
  tags: ["postgres"],
  isPublic: false,
  isPinned: false,
  shareId: null,
  collectionId: null,
  createdAt: "2026-12-06T00:00:00.000Z",
  updatedAt: "2026-12-06T00:00:00.000Z",
};

function stubDashboardFetch(initialSnippets: Snippet[] = [snippetA, snippetB]) {
  let serverSnippets = [...initialSnippets];

  return vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.endsWith("/api/auth/me")) {
        return new Response(JSON.stringify({ user: mockUser }), { status: 200 });
      }
      if (url.includes("/api/collections")) {
        return new Response(JSON.stringify({ items: [mockCollection] }), { status: 200 });
      }
      if (url.includes("/api/snippets/") && init?.method === "DELETE") {
        const id = decodeURIComponent(url.split("/api/snippets/")[1] ?? "");
        serverSnippets = serverSnippets.filter((s) => s.id !== id);
        return new Response(null, { status: 204 });
      }
      if (url.includes("/api/snippets")) {
        return new Response(
          JSON.stringify({ items: serverSnippets, total: serverSnippets.length }),
          { status: 200 }
        );
      }
      return new Response(null, { status: 404 });
    })
  );
}

describe("Responsive dashboard shell (Slice 1: AC-1..AC-4, AC-8)", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("opens and closes the sidebar drawer via backdrop, Escape, close button, and filters (AC-2)", async () => {
    stubDashboardFetch();
    renderWithQueryClient(<HomePage />);

    const menuButton = await screen.findByRole("button", { name: "Open navigation menu" });
    const sidebar = screen.getByRole("complementary", { name: "Workspace navigation" });

    expect(menuButton.getAttribute("aria-expanded")).toBe("false");
    expect(sidebar.className).toContain("-translate-x-full");
    expect(screen.queryByTestId("sidebar-backdrop")).toBeNull();

    // Open and close via backdrop click
    fireEvent.click(menuButton);
    expect(menuButton.getAttribute("aria-expanded")).toBe("true");
    expect(sidebar.className).toContain("translate-x-0");
    fireEvent.click(screen.getByTestId("sidebar-backdrop"));
    expect(sidebar.className).toContain("-translate-x-full");
    expect(screen.queryByTestId("sidebar-backdrop")).toBeNull();

    // Open and close via Escape key
    fireEvent.click(menuButton);
    expect(screen.getByTestId("sidebar-backdrop")).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(sidebar.className).toContain("-translate-x-full");
    expect(screen.queryByTestId("sidebar-backdrop")).toBeNull();

    // Open and close via close button
    fireEvent.click(menuButton);
    fireEvent.click(screen.getByRole("button", { name: "Close navigation menu" }));
    expect(sidebar.className).toContain("-translate-x-full");

    // Open and close by selecting a language filter
    fireEvent.click(menuButton);
    fireEvent.click(within(sidebar).getByRole("button", { name: "bash" }));
    expect(sidebar.className).toContain("-translate-x-full");

    // Open and close by selecting a collection filter
    fireEvent.click(menuButton);
    fireEvent.click(within(sidebar).getByRole("button", { name: /^DevOps\b/ }));
    expect(sidebar.className).toContain("-translate-x-full");

    // Open and close by selecting a tag filter
    await waitFor(() => {
      expect(within(sidebar).getByRole("button", { name: "#docker" })).toBeTruthy();
    });
    fireEvent.click(menuButton);
    fireEvent.click(within(sidebar).getByRole("button", { name: "#docker" }));
    expect(sidebar.className).toContain("-translate-x-full");
  });

  it("switches between full-width list and preview with Back button on mobile (AC-1, AC-3, AC-4, AC-8)", async () => {
    stubDashboardFetch();
    const { container } = renderWithQueryClient(<HomePage />);

    const listPane = await screen.findByRole("region", { name: "Snippet list" });
    const previewPane = screen.getByRole("main");
    const rootShell = container.firstElementChild as HTMLElement;

    expect(rootShell.className).toContain("h-dvh");
    expect(listPane.className).toContain("w-full");
    expect(listPane.className).toContain("md:w-72");
    expect(listPane.className).toContain("lg:w-80");
    expect(previewPane.className).toContain("hidden md:block");

    await waitFor(() => {
      expect(within(listPane).getByRole("button", { name: /Docker Cleanup/ })).toBeTruthy();
    });

    fireEvent.click(within(listPane).getByRole("button", { name: /Docker Cleanup/ }));
    const activePreview = screen.getByRole("main");
    expect(listPane.className).toContain("hidden md:flex");
    expect(activePreview.className).toContain("block");
    expect(activePreview.className).not.toContain("hidden md:block");

    const backButton = screen.getByRole("button", { name: "Back to list" });
    fireEvent.click(backButton);
    expect(listPane.className).toContain("w-full");
    expect(screen.getByRole("main").className).toContain("hidden md:block");
  });

  it("returns to list after deleting active snippet and opens preview from CommandPalette and modal from top bar", async () => {
    stubDashboardFetch();
    renderWithQueryClient(<HomePage />);

    const listPane = await screen.findByRole("region", { name: "Snippet list" });

    await waitFor(() => {
      expect(within(listPane).getByRole("button", { name: /Docker Cleanup/ })).toBeTruthy();
    });

    // Open SnippetFormModal via MobileTopBar quick-create button
    fireEvent.click(screen.getByRole("button", { name: "Create new snippet" }));
    expect(screen.getByRole("dialog", { name: "New Snippet" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog", { name: "New Snippet" })).toBeNull();

    // Selecting a snippet from CommandPalette switches mobile view to preview
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const dialog = await screen.findByRole("dialog", { name: "Command palette" });
    await waitFor(() => {
      expect(within(dialog).getByRole("option", { name: /Postgres Vacuum/ })).toBeTruthy();
    });
    fireEvent.click(within(dialog).getByRole("option", { name: /Postgres Vacuum/ }));
    const activePreview = screen.getByRole("main");
    expect(activePreview.className).toContain("block");
    expect(activePreview.className).not.toContain("hidden md:block");

    // Deleting the active snippet requires inline confirmation and returns mobile view to list
    fireEvent.click(within(activePreview).getByRole("button", { name: "Delete snippet" }));
    fireEvent.click(within(activePreview).getByRole("button", { name: "Confirm delete" }));
    await waitFor(() => {
      expect(listPane.className).toContain("w-full");
      expect(screen.getByRole("main").className).toContain("hidden md:block");
    });
  });
});

describe("Responsive components (Slice 2: AC-5..AC-7)", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("stacks header, wraps actions, breaks long titles and share URLs while keeping pending guards (AC-5)", () => {
    const publicSnippet: Snippet = {
      ...snippetA,
      title: "SuperLongSnippetTitleWithoutSpacesForNarrowScreens",
      isPublic: true,
      shareId: "share_very_long_identifier_1234567890",
    };

    renderWithQueryClient(
      <SnippetPreview
        snippet={publicSnippet}
        pinningId={publicSnippet.id}
        sharingId={null}
        deletingId={null}
        actionError={null}
        onTogglePin={vi.fn()}
        onToggleShare={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    const heading = screen.getByRole("heading", { name: publicSnippet.title });
    expect(heading.className).toContain("break-words");

    const headerRow = heading.parentElement?.parentElement;
    expect(headerRow?.className).toContain("flex-col");
    expect(headerRow?.className).toContain("@[42rem]:flex-row");
    expect(headerRow?.className).not.toContain("sm:flex-row");
    expect(headerRow?.parentElement?.className).toContain("@container");

    expect(screen.queryByRole("link", { name: /detail/i })).toBeNull();
    expect(screen.queryByRole("button", { name: "Copy" })).toBeNull();
    expect(screen.getByRole("button", { name: "Copy code block" })).toBeTruthy();

    const pinButton = screen.getByRole("button", { name: "Pin" }) as HTMLButtonElement;
    expect(pinButton.disabled).toBe(true);
    expect(pinButton.parentElement?.className).toContain("flex-wrap");

    const shareBanner = screen.getByText(/Public link:/).closest("div");
    expect(shareBanner?.className).toContain("break-all");
  });

  it("constrains SnippetFormModal height and stacks metadata inputs on mobile (AC-6)", async () => {
    const onClose = vi.fn();
    const onCreate = vi.fn(async () => snippetA);

    renderWithQueryClient(
      <SnippetFormModal
        open={true}
        saving={false}
        collections={[mockCollection]}
        onClose={onClose}
        onCreate={onCreate}
      />
    );

    const dialog = screen.getByRole("dialog", { name: "New Snippet" });
    const modalCard = dialog.firstElementChild as HTMLElement;
    expect(modalCard.className).toContain("max-h-[90dvh]");
    expect(modalCard.className).toContain("overflow-y-auto");
    expect(modalCard.firstElementChild?.className).toContain("sticky");
    expect(modalCard.firstElementChild?.className).toContain("top-0");
    const submitFooter = screen.getByRole("button", { name: "Save Snippet" }).parentElement;
    expect(submitFooter?.className).toContain("sticky");
    expect(submitFooter?.className).toContain("bottom-0");

    const languageSelect = screen.getByLabelText("Language");
    expect(languageSelect.parentElement?.parentElement?.className).toContain("grid-cols-1");
    expect(languageSelect.parentElement?.parentElement?.className).toContain("sm:grid-cols-2");

    fireEvent.change(screen.getByPlaceholderText("Title"), { target: { value: "Quick Note" } });
    fireEvent.change(screen.getByPlaceholderText("Paste code or command..."), {
      target: { value: "echo hi" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save Snippet" }));

    await waitFor(() => {
      expect(onCreate).toHaveBeenCalledTimes(1);
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  it("applies mobile spacing, wrapping, and viewport-constrained height to CommandPalette and detail views (AC-7)", async () => {
    stubDashboardFetch();
    renderWithQueryClient(<CommandPalette enabled={true} onSelectSnippet={vi.fn()} />);

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const paletteDialog = await screen.findByRole("dialog", { name: "Command palette" });
    const listbox = await within(paletteDialog).findByRole("listbox", {
      name: "Matching snippets",
    });
    expect(listbox.parentElement?.className).toContain("max-h-[60dvh]");
    cleanup();

    renderWithQueryClient(
      <PublicShareView snippet={snippetB} loading={false} error={null} onRetry={vi.fn()} />
    );
    const shareMain = screen.getByRole("main");
    expect(shareMain.className).toContain("py-6");
    expect(shareMain.className).toContain("sm:py-12");
    expect(screen.getByRole("heading", { name: snippetB.title }).className).toContain(
      "break-words"
    );
  });

  it("resets sidebar, modal, and mobileView when session becomes disabled", () => {
    const { result, rerender } = renderHook(
      ({ enabled }: { enabled: boolean }) => useDashboardLayout(enabled),
      { initialProps: { enabled: true } }
    );

    act(() => {
      result.current.openSidebar();
      result.current.showPreview();
      result.current.openNewSnippet();
    });

    expect(result.current.modalOpen).toBe(true);
    expect(result.current.mobileView).toBe("preview");

    act(() => {
      result.current.openSidebar();
    });
    expect(result.current.sidebarOpen).toBe(true);

    rerender({ enabled: false });

    expect(result.current.sidebarOpen).toBe(false);
    expect(result.current.modalOpen).toBe(false);
    expect(result.current.mobileView).toBe("list");
  });

  it("requires inline confirmation before deleting and provides mobile-sized touch targets", () => {
    const onDelete = vi.fn();
    renderWithQueryClient(
      <SnippetPreview
        snippet={snippetB}
        pinningId={null}
        sharingId={null}
        deletingId={null}
        actionError={null}
        onEdit={vi.fn()}
        onDuplicate={vi.fn()}
        onTogglePin={vi.fn()}
        onToggleShare={vi.fn()}
        onDelete={onDelete}
      />
    );

    const editBtn = screen.getByRole("button", { name: "Edit" });
    const duplicateBtn = screen.getByRole("button", { name: "Duplicate" });
    const pinBtn = screen.getByRole("button", { name: "Pin" });
    const visibilityBtn = screen.getByRole("button", { name: "Private" });
    const deleteBtn = screen.getByRole("button", { name: "Delete snippet" });
    const copyCodeBtn = screen.getByRole("button", { name: "Copy code block" });

    for (const btn of [editBtn, duplicateBtn, pinBtn, visibilityBtn, deleteBtn, copyCodeBtn]) {
      expect(btn.className).toContain("min-h-10");
      expect(btn.className).toContain("sm:min-h-0");
    }

    // First click reveals inline confirmation without deleting
    fireEvent.click(deleteBtn);
    expect(onDelete).not.toHaveBeenCalled();
    expect(screen.getByRole("group", { name: "Confirm delete snippet" })).toBeTruthy();

    // Cancel dismisses without deleting
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onDelete).not.toHaveBeenCalled();
    expect(screen.queryByRole("group", { name: "Confirm delete snippet" })).toBeNull();

    // Escape dismisses without deleting
    fireEvent.click(screen.getByRole("button", { name: "Delete snippet" }));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onDelete).not.toHaveBeenCalled();
    expect(screen.queryByRole("group", { name: "Confirm delete snippet" })).toBeNull();

    // Confirm delete invokes onDelete exactly once
    fireEvent.click(screen.getByRole("button", { name: "Delete snippet" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm delete" }));
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(onDelete).toHaveBeenCalledWith(snippetB.id);

    cleanup();
    renderWithQueryClient(
      <SnippetSidebar
        user={mockUser}
        langFilter=""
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
    const showAllLangsBtn = screen.getByRole("button", { name: "Show all (18)" });
    expect(showAllLangsBtn.className).toContain("min-h-10");
    expect(showAllLangsBtn.className).toContain("sm:min-h-0");
  });
});
