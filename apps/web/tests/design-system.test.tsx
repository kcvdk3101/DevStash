import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthForm } from "@/components/AuthForm";
import { CreateSnippetModal } from "@/components/CreateSnippetModal";
import { PublicShareView } from "@/components/PublicShareView";
import { SnippetDetailView } from "@/components/SnippetDetailView";
import { SnippetList } from "@/components/SnippetList";
import { SnippetPreview } from "@/components/SnippetPreview";
import {
  CARD_SURFACE_CLASS,
  ERROR_ALERT_CLASS,
  EYEBROW_MONO_CLASS,
  INPUT_SURFACE_CLASS,
  PILL_BUTTON_VARIANTS,
  pillButtonClass,
  type PillButtonVariant,
} from "@/components/ui/primitives";
import type { Snippet } from "@/lib/api";

const baseSnippet: Snippet = {
  id: "snip_ds_1",
  title: "Zero-downtime Postgres Migration",
  language: "sql",
  content: "CREATE INDEX CONCURRENTLY idx_users_email ON users(email);",
  notes: "Run outside transaction block.",
  tags: ["postgres", "ops"],
  isPublic: true,
  isPinned: false,
  shareId: "share_ds_1",
  authorName: "Alice",
  createdAt: "2026-12-17T00:00:00.000Z",
  updatedAt: "2026-12-17T00:00:00.000Z",
};

describe("Design System Refresh (AC-1..AC-6)", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("exposes standardized pill variants and flat hairline surface constants", () => {
    const variants: PillButtonVariant[] = [
      "primary",
      "outline",
      "outlineSm",
      "outlineSmActive",
      "outlineMuted",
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

  it("renders SnippetPreview with non-conflicting active pills and Sunset Orange accent when pinned", () => {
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

    const unpinnedButton = screen.getByRole("button", { name: "Pin" });
    expect(unpinnedButton.className).toContain("rounded-full");
    expect(unpinnedButton.className).not.toContain("text-accent-sunset");

    const publicButton = screen.getByRole("button", { name: "Public" });
    const publicButtonClasses = publicButton.className.split(/\s+/);
    expect(publicButtonClasses).toContain("border-ink/60");
    expect(publicButtonClasses).toContain("bg-canvas-soft");
    expect(publicButtonClasses).not.toContain("border-pill-border");
    expect(publicButtonClasses).not.toContain("bg-transparent");

    const deleteButton = screen.getByRole("button", { name: "Delete snippet" });
    expect(deleteButton.className).toContain("rounded-full");
    expect(screen.getByRole("link", { name: "Open snippet detail" }).className).toContain(
      "rounded-full"
    );

    rerender(
      <SnippetPreview
        snippet={{ ...baseSnippet, isPinned: true }}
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
    expect(pinnedButton.className).toContain("rounded-full");
    expect(pinnedButton.className).toContain("text-accent-sunset");
    expect(container.innerHTML).not.toContain("shadow-");
    expect(container.innerHTML).not.toContain("indigo-");
  });

  it("renders PublicShareView with primary Copy Code pill, mono metadata, and error retry pills", () => {
    const { rerender, container } = render(
      <PublicShareView
        snippet={baseSnippet}
        loading={false}
        error={null}
        onRetry={vi.fn()}
      />
    );

    const copyButton = screen.getByRole("button", { name: "Copy Code" });
    expect(copyButton.className).toContain("rounded-full");
    expect(copyButton.className).toContain("bg-primary");
    expect(copyButton.className).toContain("md:min-h-0");
    expect(container.innerHTML).not.toContain("shadow-");
    expect(container.innerHTML).not.toContain("indigo-");

    rerender(
      <PublicShareView
        snippet={null}
        loading={false}
        error="Shared snippet not found"
        onRetry={vi.fn()}
      />
    );

    expect(screen.getByRole("alert").textContent).toContain("Shared snippet not found");
    expect(screen.getByRole("button", { name: "Retry" }).className).toContain("rounded-full");
    expect(screen.getByRole("link", { name: "Back to Home" }).className).toContain("rounded-full");
  });

  it("renders SnippetDetailView with Copy as Markdown pill and mobile tap targets", () => {
    const { container } = render(
      <SnippetDetailView
        snippet={baseSnippet}
        loading={false}
        error={null}
        onRetry={vi.fn()}
      />
    );

    const copyMarkdownButton = screen.getByRole("button", { name: "Copy as Markdown" });
    expect(copyMarkdownButton.className).toContain("rounded-full");
    expect(copyMarkdownButton.className).toContain("bg-primary");
    expect(copyMarkdownButton.className).toContain("min-h-11");
    expect(copyMarkdownButton.className).toContain("md:min-h-0");

    const backLink = screen.getByRole("link", { name: "← Back to Snippets" });
    expect(backLink.className).toContain("min-h-11");
    expect(backLink.className).toContain("md:min-h-0");

    expect(container.innerHTML).not.toContain("shadow-");
    expect(container.innerHTML).not.toContain("indigo-");
  });

  it("renders SnippetList with Sunset Orange pin icon, mono counter, and clean Load more pill", () => {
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

    const loadMoreButton = screen.getByRole("button", { name: "Load more" });
    const loadMoreClasses = loadMoreButton.className.split(/\s+/);
    expect(loadMoreClasses).toContain("rounded-full");
    expect(loadMoreClasses).toContain("py-2");
    expect(loadMoreClasses).not.toContain("py-1.5");
    expect(container.innerHTML).not.toContain("shadow-");
    expect(container.innerHTML).not.toContain("indigo-");
  });

  it("renders CreateSnippetModal with hairline card surface and pill action buttons", () => {
    const { container } = render(
      <CreateSnippetModal
        open={true}
        saving={false}
        onClose={vi.fn()}
        onCreate={vi.fn(async () => baseSnippet)}
      />
    );

    const dialog = screen.getByRole("dialog");
    expect(dialog.innerHTML).toContain("bg-canvas-card");
    expect(screen.getByRole("button", { name: "Save Snippet" }).className).toContain("bg-primary");
    expect(screen.getByRole("button", { name: "Cancel" }).className).toContain("rounded-full");
    expect(container.innerHTML).not.toContain("shadow-");
    expect(container.innerHTML).not.toContain("indigo-");
  });
});
