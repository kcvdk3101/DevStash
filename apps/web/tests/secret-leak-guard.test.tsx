import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SnippetFormModal } from "@/components/SnippetFormModal";
import { SnippetPreview } from "@/components/SnippetPreview";
import type { Snippet } from "@/lib/api";

// Synthetic test fixtures (not real credentials).
const FAKE_GITHUB_PAT = "ghp_" + "9xK2mP7qR4sT8vW1yZ3bN5cM6dF0hJ2kL4nQ";
const FAKE_OPENAI_KEY = "sk-proj-" + "fakeDemoKey9876543210abcdef123456";
const FAKE_DB_PASS = "S3cr3tPass99";

const cleanPrivateSnippet: Snippet = {
  id: "snip_clean",
  title: "Safe Backup Script",
  language: "bash",
  content: 'pg_dump "postgres://admin:{{db_password}}@db.prod:5432/app"',
  notes: "Parameterized via Spec 015.",
  tags: ["ops"],
  isPublic: false,
  isPinned: false,
  shareId: null,
  createdAt: "2026-12-20T00:00:00.000Z",
  updatedAt: "2026-12-20T00:00:00.000Z",
};

const leakyPrivateSnippet: Snippet = {
  id: "snip_leaky",
  title: "Leaky Deploy Script",
  language: "bash",
  content: `export GITHUB_TOKEN="${FAKE_GITHUB_PAT}"\npg_dump "postgres://admin:${FAKE_DB_PASS}@db.prod:5432/app"`,
  notes: `Fallback: OPENAI_API_KEY=${FAKE_OPENAI_KEY}`,
  tags: ["ops"],
  isPublic: false,
  isPinned: false,
  shareId: null,
  createdAt: "2026-12-20T00:00:00.000Z",
  updatedAt: "2026-12-20T00:00:00.000Z",
};

const leakyPublicSnippet: Snippet = {
  ...leakyPrivateSnippet,
  id: "snip_leaky_public",
  isPublic: true,
  shareId: "share-leaky-1",
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("SnippetFormModal Secret Leak Guard", () => {
  it("renders no warning banner when content and notes are clean", () => {
    render(
      <SnippetFormModal
        open
        mode="create"
        saving={false}
        onClose={vi.fn()}
        onCreate={vi.fn().mockResolvedValue(cleanPrivateSnippet)}
      />
    );

    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Clean Snippet" } });
    fireEvent.change(screen.getByLabelText("Snippet content"), {
      target: { value: cleanPrivateSnippet.content },
    });

    expect(screen.queryByTestId("secret-leak-banner")).toBeNull();
  });

  it("shows live masked warnings, fixes content to {{var}} (synced with Spec 015) and notes to [REDACTED]", () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const localSetSpy = vi.spyOn(Storage.prototype, "setItem");

    render(
      <SnippetFormModal
        open
        mode="create"
        saving={false}
        onClose={vi.fn()}
        onCreate={vi.fn().mockResolvedValue(cleanPrivateSnippet)}
      />
    );

    const contentInput = screen.getByLabelText("Snippet content") as HTMLTextAreaElement;
    const notesInput = screen.getByLabelText("Runbook Notes") as HTMLTextAreaElement;

    fireEvent.change(contentInput, { target: { value: leakyPrivateSnippet.content } });
    fireEvent.change(notesInput, { target: { value: leakyPrivateSnippet.notes } });

    const banner = screen.getByTestId("secret-leak-banner");
    expect(banner.getAttribute("data-public-danger")).toBe("false");
    expect(banner.textContent).not.toContain(FAKE_GITHUB_PAT);
    expect(banner.textContent).not.toContain(FAKE_OPENAI_KEY);
    expect(banner.textContent).not.toContain(FAKE_DB_PASS);

    // Fix single notes finding -> [REDACTED]
    fireEvent.click(within(banner).getByRole("button", { name: "→ [REDACTED]" }));
    expect(notesInput.value).toBe("Fallback: OPENAI_API_KEY=[REDACTED]");

    // Fix all remaining content findings -> {{github_token}} and {{db_password}}
    fireEvent.click(within(banner).getByRole("button", { name: "Fix all (2)" }));
    expect(contentInput.value).toBe(
      'export GITHUB_TOKEN="{{github_token}}"\npg_dump "postgres://admin:{{db_password}}@db.prod:5432/app"'
    );
    expect(screen.queryByTestId("secret-leak-banner")).toBeNull();

    // Spec 015 Live Detected Variables bar immediately recognizes both as Secret
    const detectedBar = screen.getByTestId("template-detected-bar");
    expect(detectedBar.textContent).toContain("github_token");
    expect(detectedBar.textContent).toContain("db_password");
    expect(detectedBar.textContent).toContain("Secret");

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(localSetSpy).not.toHaveBeenCalled();
  });

  it("blocks Save until fixed or acknowledged and auto-resets acknowledgement when findings change", () => {
    const onCreate = vi.fn().mockResolvedValue(cleanPrivateSnippet);
    const onClose = vi.fn();

    render(
      <SnippetFormModal
        open
        mode="create"
        saving={false}
        onClose={onClose}
        onCreate={onCreate}
      />
    );

    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Deploy Script" } });
    fireEvent.change(screen.getByLabelText("Snippet content"), {
      target: { value: `export GITHUB_TOKEN="${FAKE_GITHUB_PAT}"` },
    });

    // Submit blocked when unacknowledged
    const originalScrollIntoView = HTMLElement.prototype.scrollIntoView;
    const scrollIntoViewMock = vi.fn();
    HTMLElement.prototype.scrollIntoView = scrollIntoViewMock;

    try {
      fireEvent.click(screen.getByRole("button", { name: "Save Snippet" }));
      expect(onCreate).not.toHaveBeenCalled();
      expect(screen.getByRole("alert").textContent).toContain("Save blocked");
      expect(scrollIntoViewMock).toHaveBeenCalledWith({ behavior: "smooth", block: "nearest" });
      expect(scrollIntoViewMock.mock.instances[0]).toBe(screen.getByTestId("secret-leak-banner"));
    } finally {
      HTMLElement.prototype.scrollIntoView = originalScrollIntoView;
    }

    const ackCheckbox = screen.getByRole("checkbox", {
      name: /not real secrets/i,
    }) as HTMLInputElement;
    expect(document.activeElement).toBe(ackCheckbox);

    // Check acknowledgement -> modifying findings resets it automatically
    fireEvent.click(ackCheckbox);
    expect(ackCheckbox.checked).toBe(true);

    fireEvent.change(screen.getByLabelText("Runbook Notes"), {
      target: { value: `Backup: OPENAI_API_KEY=${FAKE_OPENAI_KEY}` },
    });
    expect(ackCheckbox.checked).toBe(false);

    // Save blocked again until re-acknowledged
    fireEvent.click(screen.getByRole("button", { name: "Save Snippet" }));
    expect(onCreate).not.toHaveBeenCalled();

    fireEvent.click(ackCheckbox);
    fireEvent.click(screen.getByRole("button", { name: "Save Snippet" }));
    expect(onCreate).toHaveBeenCalledTimes(1);
  });

  it("escalates to danger styling when editing an already-Public snippet", () => {
    render(
      <SnippetFormModal
        open
        mode="edit"
        initialSnippet={leakyPublicSnippet}
        saving={false}
        onClose={vi.fn()}
        onUpdate={vi.fn().mockResolvedValue(leakyPublicSnippet)}
      />
    );

    const banner = screen.getByTestId("secret-leak-banner");
    expect(banner.getAttribute("data-public-danger")).toBe("true");
    expect(banner.textContent).toContain("currently Public");
  });

  it("does not escalate to Public danger banner when duplicating an already-Public snippet", () => {
    render(
      <SnippetFormModal
        open
        mode="duplicate"
        initialSnippet={leakyPublicSnippet}
        saving={false}
        onClose={vi.fn()}
        onCreate={vi.fn().mockResolvedValue(leakyPrivateSnippet)}
      />
    );

    const banner = screen.getByTestId("secret-leak-banner");
    expect(banner.getAttribute("data-public-danger")).toBe("false");
    expect(banner.textContent).toContain("Secret Leak Guard");
  });

  it("disables quick-fix buttons, Fix all, and acknowledgement checkbox while saving", () => {
    render(
      <SnippetFormModal
        open
        mode="edit"
        initialSnippet={leakyPrivateSnippet}
        saving
        onClose={vi.fn()}
        onUpdate={vi.fn()}
      />
    );

    const banner = screen.getByTestId("secret-leak-banner");
    expect((within(banner).getByRole("button", { name: /Fix all/i }) as HTMLButtonElement).disabled).toBe(
      true
    );
    expect(
      (within(banner).getByRole("checkbox", { name: /not real secrets/i }) as HTMLInputElement)
        .disabled
    ).toBe(true);
    expect(
      (within(banner).getByRole("button", { name: "→ [REDACTED]" }) as HTMLButtonElement).disabled
    ).toBe(true);

    const saveBtn = screen.getByRole("button", { name: "Saving..." }) as HTMLButtonElement;
    expect(saveBtn.disabled).toBe(true);
    expect(saveBtn.className).toContain("disabled:bg-canvas-mid");
    expect(saveBtn.className).toContain("disabled:text-body-muted");
  });
});

describe("SnippetPreview Pre-Share Guard", () => {
  it("toggles Public -> Private immediately without opening guard dialog", () => {
    const onToggleShare = vi.fn();
    render(
      <SnippetPreview
        snippet={leakyPublicSnippet}
        pinningId={null}
        sharingId={null}
        deletingId={null}
        actionError={null}
        onTogglePin={vi.fn()}
        onToggleShare={onToggleShare}
        onDelete={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Public" }));
    expect(onToggleShare).toHaveBeenCalledWith(leakyPublicSnippet);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("publishes clean Private snippets immediately without guard dialog", () => {
    const onToggleShare = vi.fn();
    render(
      <SnippetPreview
        snippet={cleanPrivateSnippet}
        pinningId={null}
        sharingId={null}
        deletingId={null}
        actionError={null}
        onTogglePin={vi.fn()}
        onToggleShare={onToggleShare}
        onDelete={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Private" }));
    expect(onToggleShare).toHaveBeenCalledWith(cleanPrivateSnippet);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("intercepts Private -> Public on leaky snippets with masked findings, Edit CTA, and gated Publish Anyway", () => {
    const onToggleShare = vi.fn();
    const onEdit = vi.fn();

    render(
      <SnippetPreview
        snippet={leakyPrivateSnippet}
        pinningId={null}
        sharingId={null}
        deletingId={null}
        actionError={null}
        onEdit={onEdit}
        onTogglePin={vi.fn()}
        onToggleShare={onToggleShare}
        onDelete={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Private" }));
    expect(onToggleShare).not.toHaveBeenCalled();

    const dialog = screen.getByRole("dialog");
    expect(dialog.textContent).not.toContain(FAKE_GITHUB_PAT);
    expect(dialog.textContent).not.toContain(FAKE_OPENAI_KEY);
    expect(dialog.textContent).not.toContain(FAKE_DB_PASS);

    // Edit & Convert to {{var}} closes dialog and invokes onEdit
    const editBtn = within(dialog).getByRole("button", { name: "Edit & Convert to {{var}}" });
    expect(document.activeElement).toBe(editBtn);
    fireEvent.click(editBtn);
    expect(onEdit).toHaveBeenCalledWith(leakyPrivateSnippet);
    expect(screen.queryByRole("dialog")).toBeNull();

    // Reopen guard and test gated Publish Anyway
    fireEvent.click(screen.getByRole("button", { name: "Private" }));
    const reopened = screen.getByRole("dialog");
    const publishBtn = within(reopened).getByRole("button", {
      name: "Publish Anyway",
    }) as HTMLButtonElement;
    expect(publishBtn.disabled).toBe(true);

    fireEvent.click(within(reopened).getByRole("checkbox", { name: /not real secrets/i }));
    expect(publishBtn.disabled).toBe(false);

    fireEvent.click(publishBtn);
    expect(onToggleShare).toHaveBeenCalledWith(leakyPrivateSnippet);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("dismisses Pre-Share Guard on Escape and Cancel without toggling share", () => {
    const onToggleShare = vi.fn();
    render(
      <SnippetPreview
        snippet={leakyPrivateSnippet}
        pinningId={null}
        sharingId={null}
        deletingId={null}
        actionError={null}
        onTogglePin={vi.fn()}
        onToggleShare={onToggleShare}
        onDelete={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Private" }));
    // When onEdit is omitted, Edit & Convert button is hidden
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).queryByRole("button", { name: "Edit & Convert to {{var}}" })).toBeNull();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onToggleShare).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Private" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onToggleShare).not.toHaveBeenCalled();
  });

  it("closes Pre-Share Guard automatically when switching to another snippet", () => {
    const { rerender } = render(
      <SnippetPreview
        snippet={leakyPrivateSnippet}
        pinningId={null}
        sharingId={null}
        deletingId={null}
        actionError={null}
        onTogglePin={vi.fn()}
        onToggleShare={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Private" }));
    expect(screen.getByRole("dialog")).toBeTruthy();

    rerender(
      <SnippetPreview
        snippet={cleanPrivateSnippet}
        pinningId={null}
        sharingId={null}
        deletingId={null}
        actionError={null}
        onTogglePin={vi.fn()}
        onToggleShare={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    expect(screen.queryByRole("dialog")).toBeNull();

    // Switching back A -> B -> A must NOT resurrect the stale Pre-Share Guard dialog
    rerender(
      <SnippetPreview
        snippet={leakyPrivateSnippet}
        pinningId={null}
        sharingId={null}
        deletingId={null}
        actionError={null}
        onTogglePin={vi.fn()}
        onToggleShare={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
