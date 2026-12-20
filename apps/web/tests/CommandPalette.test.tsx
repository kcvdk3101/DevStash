import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CommandPalette } from "@/components/CommandPalette";
import { api, type Snippet } from "@/lib/api";
import { renderWithQueryClient } from "./test-utils";

const snippetA: Snippet = {
  id: "snip_1",
  title: "Prisma Cursor Pagination",
  language: "typescript",
  content: "const page = await prisma.snippet.findMany({ take: 20 });",
  notes: "",
  tags: ["prisma", "api"],
  isPublic: false,
  isPinned: true,
  shareId: null,
  createdAt: "2026-12-10T00:00:00.000Z",
  updatedAt: "2026-12-15T00:00:00.000Z",
};

const snippetB: Snippet = {
  id: "snip_2",
  title: "Docker Disk Cleanup",
  language: "bash",
  content: "docker system prune -af",
  notes: "",
  tags: ["docker", "ops"],
  isPublic: true,
  isPinned: false,
  shareId: "sh_docker",
  createdAt: "2026-12-09T00:00:00.000Z",
  updatedAt: "2026-12-14T00:00:00.000Z",
};

describe("CommandPalette (AC-3..AC-6)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("does not open on Cmd+K or Ctrl+K when disabled", () => {
    const listSpy = vi.spyOn(api, "listSnippets");
    renderWithQueryClient(<CommandPalette enabled={false} onSelectSnippet={vi.fn()} />);

    fireEvent.keyDown(window, { key: "k", metaKey: true });
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(listSpy).not.toHaveBeenCalled();
  });

  it("opens and focuses search input on Cmd+K / Ctrl+K, closes on Esc and backdrop click", async () => {
    vi.spyOn(api, "listSnippets").mockResolvedValue({
      items: [snippetA, snippetB],
      total: 2,
    });

    renderWithQueryClient(<CommandPalette enabled={true} onSelectSnippet={vi.fn()} />);

    fireEvent.keyDown(window, { key: "k", metaKey: true });
    const dialog = screen.getByRole("dialog", { name: "Command palette" });
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    const input = screen.getByRole("textbox", { name: "Search snippets" });
    expect(document.activeElement).toBe(input);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const reopenedDialog = screen.getByRole("dialog", { name: "Command palette" });
    fireEvent.click(reopenedDialog);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("debounces live search requests (~250ms) and forwards AbortSignal", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const listSpy = vi.spyOn(api, "listSnippets").mockResolvedValue({
      items: [snippetB],
      total: 1,
    });

    renderWithQueryClient(<CommandPalette enabled={true} onSelectSnippet={vi.fn()} />);
    fireEvent.keyDown(window, { key: "k", metaKey: true });

    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledTimes(1);
    });
    expect(listSpy).toHaveBeenLastCalledWith(
      { q: undefined, limit: 12 },
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    );

    const input = screen.getByRole("textbox", { name: "Search snippets" });
    fireEvent.change(input, { target: { value: "d" } });
    fireEvent.change(input, { target: { value: "doc" } });
    fireEvent.change(input, { target: { value: "docker" } });

    expect(listSpy).toHaveBeenCalledTimes(1);

    await act(async () => {
      vi.advanceTimersByTime(260);
    });

    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledTimes(2);
    });
    expect(listSpy).toHaveBeenLastCalledWith(
      { q: "docker", limit: 12 },
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    );
  });

  it("renders Loading, Empty, and Error + Retry states explicitly", async () => {
    let rejectFirst: ((err: Error) => void) | null = null;
    const listSpy = vi
      .spyOn(api, "listSnippets")
      .mockImplementationOnce(
        () =>
          new Promise((_resolve, reject) => {
            rejectFirst = reject;
          })
      )
      .mockResolvedValueOnce({ items: [], total: 0 });

    renderWithQueryClient(<CommandPalette enabled={true} onSelectSnippet={vi.fn()} />);
    fireEvent.keyDown(window, { key: "k", metaKey: true });

    expect(screen.getByRole("status").textContent).toContain("Searching snippets...");

    act(() => {
      rejectFirst?.(new Error("Network down"));
    });

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain("Network down");
    });

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledTimes(2);
      expect(screen.getByText("No snippets saved yet.")).toBeTruthy();
    });
  });

  it("supports ArrowDown/ArrowUp wrapping and Enter to select snippet and close", async () => {
    vi.spyOn(api, "listSnippets").mockResolvedValue({
      items: [snippetA, snippetB],
      total: 2,
    });
    const onSelectSnippet = vi.fn();

    renderWithQueryClient(<CommandPalette enabled={true} onSelectSnippet={onSelectSnippet} />);
    fireEvent.keyDown(window, { key: "k", metaKey: true });

    await waitFor(() => {
      expect(screen.getAllByRole("option").length).toBe(2);
    });

    const input = screen.getByRole("textbox", { name: "Search snippets" });
    expect(screen.getAllByRole("option")[0].getAttribute("aria-selected")).toBe("true");

    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(screen.getAllByRole("option")[1].getAttribute("aria-selected")).toBe("true");

    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(screen.getAllByRole("option")[0].getAttribute("aria-selected")).toBe("true");

    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(screen.getAllByRole("option")[1].getAttribute("aria-selected")).toBe("true");

    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSelectSnippet).toHaveBeenCalledWith(snippetB);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("copies snippet content via Cmd+Enter and Copy button with success and error feedback", async () => {
    vi.spyOn(api, "listSnippets").mockResolvedValue({
      items: [snippetA, snippetB],
      total: 2,
    });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    const onSelectSnippet = vi.fn();

    renderWithQueryClient(<CommandPalette enabled={true} onSelectSnippet={onSelectSnippet} />);
    fireEvent.keyDown(window, { key: "k", metaKey: true });

    await waitFor(() => {
      expect(screen.getAllByRole("option").length).toBe(2);
    });

    const input = screen.getByRole("textbox", { name: "Search snippets" });
    fireEvent.keyDown(input, { key: "Enter", metaKey: true });

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(snippetA.content);
      expect(
        screen.getByRole("button", { name: `Copied ${snippetA.title}` })
      ).toBeTruthy();
    });
    expect(onSelectSnippet).not.toHaveBeenCalled();

    writeText.mockRejectedValueOnce(new Error("Clipboard denied"));
    fireEvent.click(screen.getByRole("button", { name: `Copy ${snippetB.title}` }));

    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe(
        "Failed to copy snippet to clipboard."
      );
    });
  });

  it("shows clipboard unavailable message when navigator.clipboard is missing", async () => {
    vi.spyOn(api, "listSnippets").mockResolvedValue({
      items: [snippetA],
      total: 1,
    });
    Object.defineProperty(navigator, "clipboard", {
      value: undefined,
      configurable: true,
    });

    renderWithQueryClient(<CommandPalette enabled={true} onSelectSnippet={vi.fn()} />);
    fireEvent.keyDown(window, { key: "k", metaKey: true });

    await waitFor(() => {
      expect(screen.getByRole("button", { name: `Copy ${snippetA.title}` })).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: `Copy ${snippetA.title}` }));

    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe(
        "Clipboard is unavailable in this browser context."
      );
    });

    // Closing and reopening clears stale copyError banner
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.keyDown(window, { key: "k", metaKey: true });

    await waitFor(() => {
      expect(screen.getByRole("button", { name: `Copy ${snippetA.title}` })).toBeTruthy();
    });
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("supports Ctrl+Enter quick copy without closing the palette", async () => {
    vi.spyOn(api, "listSnippets").mockResolvedValue({
      items: [snippetA, snippetB],
      total: 2,
    });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    const onSelectSnippet = vi.fn();

    renderWithQueryClient(<CommandPalette enabled={true} onSelectSnippet={onSelectSnippet} />);
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });

    await waitFor(() => {
      expect(screen.getAllByRole("option").length).toBe(2);
    });

    const input = screen.getByRole("textbox", { name: "Search snippets" });
    fireEvent.keyDown(input, { key: "Enter", ctrlKey: true });

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(snippetA.content);
      expect(screen.getByRole("button", { name: `Copied ${snippetA.title}` })).toBeTruthy();
    });
    expect(onSelectSnippet).not.toHaveBeenCalled();
  });
});
