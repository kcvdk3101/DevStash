import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthForm } from "@/components/AuthForm";
import { CreateSnippetModal } from "@/components/CreateSnippetModal";
import { PublicShareView } from "@/components/PublicShareView";
import { SnippetList } from "@/components/SnippetList";
import { SnippetPreview } from "@/components/SnippetPreview";
import { SnippetSidebar } from "@/components/SnippetSidebar";
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockFooter,
  CodeBlockHeader,
  CodeBlockTitle,
} from "@/components/ui/CodeBlock";
import {
  CARD_SURFACE_CLASS,
  ERROR_ALERT_CLASS,
  EYEBROW_MONO_CLASS,
  INPUT_SURFACE_CLASS,
  PILL_BUTTON_VARIANTS,
  pillButtonClass,
  type PillButtonVariant,
} from "@/components/ui/primitives";
import type { Snippet, User } from "@/lib/api";
import { getTechColor } from "@/lib/techColors";

const baseSnippet: Snippet = {
  id: "snip_ds_1",
  title: "Zero-downtime Postgres Migration",
  language: "sql",
  content: "CREATE INDEX CONCURRENTLY idx_users_email ON users(email);\nSELECT 1;",
  notes: "Run outside transaction block.",
  tags: ["postgres", "ops"],
  isPublic: true,
  isPinned: false,
  shareId: "share_ds_1",
  authorName: "Alice",
  createdAt: "2026-12-17T00:00:00.000Z",
  updatedAt: "2026-12-17T00:00:00.000Z",
};

const demoUser: User = {
  id: "user_ds_1",
  name: "Alice",
  email: "alice@example.com",
  createdAt: "2026-12-17T00:00:00.000Z",
};

describe("Design System Refresh & CodeBlock (AC-1..AC-11)", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("exposes standardized pill variants and flat hairline surface constants", () => {
    const variants: PillButtonVariant[] = [
      "primary",
      "outline",
      "outlineSm",
      "outlineSmActive",
      "outlineMuted",
      "copy",
      "copySuccess",
      "copyIcon",
      "copyIconSuccess",
      "privatePill",
      "publicPill",
      "pinIdle",
      "sunsetActive",
      "dangerOutline",
      "iconOutline",
      "iconGhost",
      "dangerIcon",
    ];

    for (const variant of variants) {
      const classes = pillButtonClass(variant);
      expect(classes).toContain("rounded-full");
      expect(classes).not.toContain("shadow-");
      expect(classes).not.toContain("indigo-");
      expect(PILL_BUTTON_VARIANTS[variant]).toBe(classes);
    }

    expect(pillButtonClass("primary", "w-full")).toContain("bg-primary");
    expect(pillButtonClass("primary", "w-full")).toContain("w-full");
    expect(CARD_SURFACE_CLASS).toContain("rounded-lg");
    expect(CARD_SURFACE_CLASS).toContain("border-hairline");
    expect(CARD_SURFACE_CLASS).toContain("bg-canvas-card");
    expect(INPUT_SURFACE_CLASS).toContain("rounded-lg");
    expect(INPUT_SURFACE_CLASS).toContain("bg-canvas-soft");
    expect(EYEBROW_MONO_CLASS).toContain("font-mono");
    expect(EYEBROW_MONO_CLASS).toContain("uppercase");
    expect(ERROR_ALERT_CLASS).toContain("border-rose-500/40");
  });

  it("maps tech palette colors for known languages, tags, and custom fallback tags", () => {
    expect(getTechColor("typescript").badge).toContain("text-sky-300");
    expect(getTechColor("python").badge).toContain("text-blue-300");
    expect(getTechColor("bash").badge).toContain("text-green-300");
    expect(getTechColor("sql").badge).toContain("text-violet-300");
    expect(getTechColor("json").badge).toContain("text-amber-300");
    expect(getTechColor("docker").badge).toContain("text-cyan-300");
    expect(getTechColor("postgres").badge).toContain("text-violet-300");
    expect(getTechColor("react").badge).toContain("text-sky-300");

    expect(getTechColor("  #TypeScript ")).toEqual(getTechColor("typescript"));

    const customFirst = getTechColor("custom-workflow-tag");
    const customSecond = getTechColor("custom-workflow-tag");
    expect(customFirst).toEqual(customSecond);
    expect(customFirst.badge.length).toBeGreaterThan(0);
    expect(customFirst.dot).toContain("bg-tech-");
  });

  it("renders composable CodeBlock with non-selectable line numbers, copy state, and XSS safety", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    const sampleCode = "const a = 1;\n<script>alert(1)</script>\nreturn a;";
    const { container } = render(
      <CodeBlock>
        <CodeBlockHeader>
          <CodeBlockTitle language="typescript">sample.ts</CodeBlockTitle>
          <CodeBlockActions>
            <CodeBlockCopyButton value={sampleCode} />
          </CodeBlockActions>
        </CodeBlockHeader>
        <CodeBlockContent code={sampleCode} />
        <CodeBlockFooter>3 lines · UTF-8</CodeBlockFooter>
      </CodeBlock>
    );

    expect(screen.getByText("sample.ts")).toBeTruthy();
    expect(screen.getByText("3 lines · UTF-8")).toBeTruthy();
    expect(container.querySelector("script")).toBeNull();
    expect(screen.getByText("<script>alert(1)</script>")).toBeTruthy();

    const gutter = container.querySelector('[aria-hidden="true"].select-none');
    expect(gutter?.textContent).toBe("123");

    const copyBlockBtn = screen.getByRole("button", { name: "Copy code block" });
    const initialTokens = copyBlockBtn.className.split(/\s+/);
    expect(initialTokens).toContain("border-sky-400/45");
    expect(initialTokens).toContain("p-1.5");
    expect(initialTokens).not.toContain("px-3");

    await act(async () => {
      fireEvent.click(copyBlockBtn);
    });

    expect(writeText).toHaveBeenCalledWith(sampleCode);
    const copiedBlockBtn = screen.getByRole("button", { name: "Copied code block" });
    expect(copiedBlockBtn.className).toContain("border-emerald-400/60");
    expect(copiedBlockBtn.className).toContain("text-emerald-300");
  });

  it("renders AuthForm with flat hairline card, pill CTAs, and preserved alert role", () => {
    const { container } = render(
      <AuthForm
        submitting={false}
        error="Invalid credentials"
        onSubmit={vi.fn(async () => true)}
        onClearError={vi.fn()}
      />
    );

    const submitButton = screen.getByRole("button", { name: "Sign In" });
    const toggleButton = screen.getByRole("button", { name: "Need an account? Register" });
    expect(submitButton.className).toContain("rounded-full");
    expect(submitButton.className).toContain("bg-primary");
    expect(submitButton.className).toContain("min-h-11");
    expect(submitButton.className).toContain("md:min-h-0");
    expect(toggleButton.className).toContain("rounded-full");
    expect(toggleButton.className).toContain("text-body-muted");
    expect(toggleButton.className.split(/\s+/)).not.toContain("text-ink");
    expect(screen.getByRole("alert").textContent).toBe("Invalid credentials");
    expect(container.innerHTML).not.toContain("shadow-");
    expect(container.innerHTML).not.toContain("indigo-");
  });

  it("renders SnippetPreview with Copy (Sky->Emerald), Visibility (Violet/Emerald), Pin (Sunset), and CodeBlock", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    const { rerender, container } = render(
      <SnippetPreview
        snippet={baseSnippet}
        pinningId={null}
        sharingId={null}
        deletingId={null}
        actionError={null}
        onTogglePin={vi.fn()}
        onToggleShare={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    const copyButton = screen.getByRole("button", { name: "Copy code block" });
    expect(copyButton.className).toContain("border-sky-400/45");
    expect(copyButton.className).toContain("text-sky-300");

    const publicButton = screen.getByRole("button", { name: "Public" });
    const publicClasses = publicButton.className.split(/\s+/);
    expect(publicClasses).toContain("border-emerald-400/60");
    expect(publicClasses).toContain("text-emerald-300");
    expect(publicClasses).not.toContain("border-violet-400/45");

    expect(screen.getByText("#postgres").className).toContain("text-violet-300");
    expect(screen.getByText("#ops").className).toContain("text-cyan-300");

    await act(async () => {
      fireEvent.click(copyButton);
    });
    const copiedButton = screen.getByRole("button", { name: "Copied code block" });
    expect(copiedButton.className).toContain("border-emerald-400/60");
    expect(copiedButton.className).toContain("text-emerald-300");

    rerender(
      <SnippetPreview
        snippet={{ ...baseSnippet, isPinned: true, isPublic: false }}
        pinningId={null}
        sharingId={null}
        deletingId={null}
        actionError={null}
        onTogglePin={vi.fn()}
        onToggleShare={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    const pinnedButton = screen.getByRole("button", { name: "Pinned" });
    expect(pinnedButton.className).toContain("text-accent-sunset");

    const privateButton = screen.getByRole("button", { name: "Private" });
    expect(privateButton.className).toContain("border-violet-400/45");
    expect(privateButton.className).toContain("text-violet-300");

    expect(screen.getByRole("button", { name: "Delete snippet" }).className).toContain(
      "rounded-full"
    );
    expect(container.innerHTML).not.toContain("shadow-");
    expect(container.innerHTML).not.toContain("indigo-");
  });

  it("renders PublicShareView with Sky Copy pill, CodeBlock, and mobile targets", () => {
    const { container: shareContainer } = render(
      <PublicShareView snippet={baseSnippet} loading={false} error={null} onRetry={vi.fn()} />
    );

    const copyCodeButton = screen.getByRole("button", { name: "Copy Code" });
    expect(copyCodeButton.className).toContain("rounded-full");
    expect(copyCodeButton.className).toContain("border-sky-400/45");
    expect(copyCodeButton.className).toContain("min-h-11");
    expect(copyCodeButton.className).toContain("md:min-h-0");
    expect(shareContainer.querySelector('[aria-hidden="true"].select-none')?.textContent).toBe(
      "12"
    );
    expect(shareContainer.innerHTML).not.toContain("shadow-");
    expect(shareContainer.innerHTML).not.toContain("indigo-");
  });

  it("renders SnippetSidebar and SnippetList with tech colors, Sunset pin, mono counter, and clean pills", () => {
    render(
      <SnippetSidebar
        user={demoUser}
        langFilter="typescript"
        tagFilter="docker"
        allTags={["docker", "postgres"]}
        loggingOut={false}
        logoutError={null}
        onNewSnippet={vi.fn()}
        onSelectLang={vi.fn()}
        onToggleTag={vi.fn()}
        onLogout={vi.fn()}
      />
    );

    expect(screen.getByRole("button", { name: "typescript" }).className).toContain(
      "border-sky-400/80"
    );
    expect(screen.getByRole("button", { name: "#docker" }).className).toContain("border-cyan-400/80");
    const unselectedTag = screen.getByRole("button", { name: "#postgres" });
    expect(unselectedTag.className).toContain("border-hairline");
    expect(unselectedTag.className).toContain("text-body-muted");

    const { container } = render(
      <SnippetList
        snippets={[{ ...baseSnippet, isPinned: true }]}
        total={2}
        selectedId={baseSnippet.id}
        query=""
        loading={false}
        error={null}
        hasActiveFilters={false}
        hasMore={true}
        onQueryChange={vi.fn()}
        onSelect={vi.fn()}
        onRetry={vi.fn()}
        onLoadMore={vi.fn()}
        onClearFilters={vi.fn()}
        onNewSnippet={vi.fn()}
      />
    );

    expect(screen.getByLabelText("Pinned").className).toContain("text-accent-sunset");
    const counter = screen.getByText("Showing 1 of 2");
    expect(counter.className).toContain("font-mono");

    const selectedCard = screen.getByText(baseSnippet.title).closest("button");
    expect(selectedCard?.className).toContain("border-l-tech-sql");

    const loadMoreButton = screen.getByRole("button", { name: "Load more" });
    const loadMoreClasses = loadMoreButton.className.split(/\s+/);
    expect(loadMoreClasses).toContain("rounded-full");
    expect(loadMoreClasses).toContain("py-2");
    expect(loadMoreClasses).not.toContain("py-1.5");
    expect(container.innerHTML).not.toContain("shadow-");
    expect(container.innerHTML).not.toContain("indigo-");
  });

  it("renders CreateSnippetModal with hairline card surface, animations, labels, close button, and pill action buttons", () => {
    const onClose = vi.fn();
    const { container } = render(
      <CreateSnippetModal
        open={true}
        saving={false}
        onClose={onClose}
        onCreate={vi.fn(async () => baseSnippet)}
      />
    );

    const dialog = screen.getByRole("dialog");
    expect(dialog.className).toContain("animate-ds-fade-in");
    expect(dialog.innerHTML).toContain("bg-canvas-card");
    expect(dialog.innerHTML).toContain("max-w-2xl");
    expect(dialog.innerHTML).toContain("animate-ds-scale-in");
    expect(screen.getByText("Title")).toBeTruthy();
    expect(screen.getByText("Language")).toBeTruthy();
    expect(screen.getByText("Tags")).toBeTruthy();
    expect(screen.getByText("Snippet content")).toBeTruthy();
    expect(screen.getByText("Runbook Notes")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save Snippet" }).className).toContain("bg-primary");
    expect(screen.getByRole("button", { name: "Cancel" }).className).toContain("rounded-full");
    fireEvent.click(screen.getByRole("button", { name: "Close modal" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(container.innerHTML).not.toContain("shadow-");
    expect(container.innerHTML).not.toContain("indigo-");
  });

  it("renders SnippetPreview copy-link action, max-w-4xl container, and empty state guidance", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    const { rerender, container } = render(
      <SnippetPreview
        snippet={baseSnippet}
        pinningId={null}
        sharingId={null}
        deletingId={null}
        actionError={null}
        onTogglePin={vi.fn()}
        onToggleShare={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    expect(container.innerHTML).toContain("max-w-4xl");
    const copyLinkBtn = screen.getByRole("button", { name: "Copy link" });
    await act(async () => {
      fireEvent.click(copyLinkBtn);
    });
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/s/${baseSnippet.shareId}`);
    expect(screen.getByRole("button", { name: "Copied link" })).toBeTruthy();

    writeText.mockRejectedValueOnce(new Error("Clipboard denied"));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copied link" }));
    });
    expect(screen.getByRole("status").textContent).toContain("Failed to copy share link.");

    rerender(
      <SnippetPreview
        snippet={null}
        pinningId={null}
        sharingId={null}
        deletingId={null}
        actionError={null}
        onTogglePin={vi.fn()}
        onToggleShare={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    expect(screen.getByText("Select a snippet or create a new one to get started.")).toBeTruthy();
    expect(screen.getByText("Press ⌘K / Ctrl+K to search")).toBeTruthy();
  });

  it("collapses SnippetSidebar tags past 10, keeps active tag visible, and expands on click", () => {
    const manyTags = Array.from({ length: 12 }, (_, idx) => `tag-${idx + 1}`);
    render(
      <SnippetSidebar
        user={demoUser}
        langFilter=""
        tagFilter="tag-12"
        allTags={manyTags}
        loggingOut={false}
        logoutError={null}
        onNewSnippet={vi.fn()}
        onSelectLang={vi.fn()}
        onToggleTag={vi.fn()}
        onLogout={vi.fn()}
      />
    );

    expect(screen.getByRole("button", { name: "#tag-1" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "#tag-10" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "#tag-11" })).toBeNull();
    expect(screen.getByRole("button", { name: "#tag-12" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Show all (12)" }));
    expect(screen.getByRole("button", { name: "#tag-11" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Show less" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Show less" }));
    expect(screen.queryByRole("button", { name: "#tag-11" })).toBeNull();
  });

  it("caps SnippetList card tags at 3, shows ⌘K hint when empty, and clears search query", () => {
    const onQueryChange = vi.fn();
    const { rerender } = render(
      <SnippetList
        snippets={[{ ...baseSnippet, tags: ["one", "two", "three", "four", "five"] }]}
        total={1}
        selectedId={null}
        query=""
        loading={false}
        error={null}
        hasActiveFilters={false}
        onQueryChange={onQueryChange}
        onSelect={vi.fn()}
        onRetry={vi.fn()}
        onClearFilters={vi.fn()}
        onNewSnippet={vi.fn()}
      />
    );

    expect(screen.queryByText("sql")).toBeNull();
    expect(screen.getByText("#one")).toBeTruthy();
    expect(screen.getByText("#three")).toBeTruthy();
    expect(screen.queryByText("#four")).toBeNull();
    expect(screen.getByText("+2")).toBeTruthy();
    expect(screen.getByText("⌘K")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Clear search" })).toBeNull();

    rerender(
      <SnippetList
        snippets={[{ ...baseSnippet, tags: ["one", "two", "three", "four", "five"] }]}
        total={1}
        selectedId={null}
        query="postgres"
        loading={false}
        error={null}
        hasActiveFilters={true}
        onQueryChange={onQueryChange}
        onSelect={vi.fn()}
        onRetry={vi.fn()}
        onClearFilters={vi.fn()}
        onNewSnippet={vi.fn()}
      />
    );

    expect(screen.queryByText("⌘K")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(onQueryChange).toHaveBeenCalledWith("");

    rerender(
      <SnippetList
        snippets={[{ ...baseSnippet, id: "snip_no_tags", title: "Untagged Note", tags: [] }]}
        total={1}
        selectedId={null}
        query=""
        loading={false}
        error={null}
        hasActiveFilters={false}
        onQueryChange={onQueryChange}
        onSelect={vi.fn()}
        onRetry={vi.fn()}
        onClearFilters={vi.fn()}
        onNewSnippet={vi.fn()}
      />
    );

    expect(screen.getByText("Untagged Note")).toBeTruthy();
    expect(screen.queryByText(/^#/)).toBeNull();
    expect(screen.queryByText(/^\+\d+$/)).toBeNull();
  });
});
