import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SnippetDetailView } from "@/components/SnippetDetailView";
import type { Snippet } from "@/lib/api";

const sampleSnippet: Snippet = {
  id: "snip_123",
  title: "Typed Fetch Helper",
  language: "typescript",
  content: "const answer = 42;",
  notes: "Use for strict API calls.",
  tags: ["ts", "http"],
  isPublic: false,
  isPinned: false,
  shareId: null,
  createdAt: "2026-12-03T00:00:00.000Z",
  updatedAt: "2026-12-03T00:00:00.000Z",
};

describe("SnippetDetailView", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders loading state", () => {
    render(
      <SnippetDetailView
        snippet={null}
        loading={true}
        error={null}
        onRetry={vi.fn()}
      />
    );

    expect(screen.getByRole("status")).toBeTruthy();
    expect(screen.getByText("Loading snippet...")).toBeTruthy();
  });

  it("renders empty state with back link when snippet is null", () => {
    render(
      <SnippetDetailView
        snippet={null}
        loading={false}
        error={null}
        onRetry={vi.fn()}
      />
    );

    expect(screen.getByText("Snippet not found.")).toBeTruthy();
    const backLink = screen.getByRole("link", { name: "Back to Home" });
    expect(backLink.getAttribute("href")).toBe("/");
  });

  it("renders error banner and invokes onRetry when Retry is clicked", () => {
    const onRetry = vi.fn();
    render(
      <SnippetDetailView
        snippet={null}
        loading={false}
        error="Snippet not found"
        onRetry={onRetry}
      />
    );

    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.getByText("Snippet not found")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("renders snippet details including tags, code, and notes", () => {
    const { container } = render(
      <SnippetDetailView
        snippet={sampleSnippet}
        loading={false}
        error={null}
        onRetry={vi.fn()}
      />
    );

    expect(screen.getByText("Typed Fetch Helper")).toBeTruthy();
    expect(screen.getByText("typescript")).toBeTruthy();
    expect(screen.getByText("#ts")).toBeTruthy();
    expect(screen.getByText("#http")).toBeTruthy();
    expect(container.querySelector("code")?.textContent).toContain("const answer = 42;");
    expect(screen.getByText("Use for strict API calls.")).toBeTruthy();
  });

  it("copies snippet as a Markdown fenced code block and shows Copied feedback", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    render(
      <SnippetDetailView
        snippet={sampleSnippet}
        loading={false}
        error={null}
        onRetry={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Copy as Markdown" }));

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(
        "```typescript\nconst answer = 42;\n```"
      );
      expect(screen.getByRole("button", { name: "Copied" })).toBeTruthy();
    });
  });

  it("shows an error status when navigator.clipboard.writeText rejects", async () => {
    const writeText = vi.fn().mockRejectedValue(new Error("Permission denied"));
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    render(
      <SnippetDetailView
        snippet={sampleSnippet}
        loading={false}
        error={null}
        onRetry={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Copy as Markdown" }));

    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe(
        "Failed to copy Markdown to clipboard."
      );
    });
  });

  it("shows an error status when navigator.clipboard is unavailable", async () => {
    Object.defineProperty(navigator, "clipboard", {
      value: undefined,
      configurable: true,
    });

    render(
      <SnippetDetailView
        snippet={sampleSnippet}
        loading={false}
        error={null}
        onRetry={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Copy as Markdown" }));

    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe(
        "Clipboard is unavailable in this browser context."
      );
    });
  });
});
