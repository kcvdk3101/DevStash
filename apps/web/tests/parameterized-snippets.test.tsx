import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CommandPalette } from "@/components/CommandPalette";
import { PublicShareView } from "@/components/PublicShareView";
import { SnippetFormModal } from "@/components/SnippetFormModal";
import { SnippetList } from "@/components/SnippetList";
import { SnippetPreview } from "@/components/SnippetPreview";
import { api, type Snippet } from "@/lib/api";
import { SENSITIVE_MASK } from "@/lib/template";
import { renderWithQueryClient } from "./test-utils";

const staticSnippet: Snippet = {
  id: "snip_static",
  title: "Docker Disk Cleanup",
  language: "bash",
  content: "docker system prune -af",
  notes: "",
  tags: ["docker"],
  isPublic: false,
  isPinned: false,
  shareId: null,
  createdAt: "2026-12-20T00:00:00.000Z",
  updatedAt: "2026-12-20T00:00:00.000Z",
};

const parameterizedSnippet: Snippet = {
  id: "snip_param",
  title: "Deploy Service",
  language: "bash",
  content:
    "deploy --env={{env:staging|prod}} --svc={{service=api}} --tag={{tag}} --token={{api_token}} --req={{uuid}} --date={{date}} --gh=${{ secrets.KEY }}",
  notes: "Keep raw syntax intact",
  tags: ["deploy", "k8s"],
  isPublic: true,
  isPinned: true,
  shareId: "share-param-1",
  authorName: "KhoiVuong",
  createdAt: "2026-12-21T00:00:00.000Z",
  updatedAt: "2026-12-22T00:00:00.000Z",
};

const systemOnlySnippet: Snippet = {
  id: "snip_sys_only",
  title: "Correlation Header",
  language: "bash",
  content: "X-Request-Id: {{uuid}} Date: {{date}}",
  notes: "",
  tags: ["http"],
  isPublic: false,
  isPinned: false,
  shareId: null,
  createdAt: "2026-12-21T00:00:00.000Z",
  updatedAt: "2026-12-21T00:00:00.000Z",
};

function stubClipboard(writeText = vi.fn().mockResolvedValue(undefined)) {
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText },
    configurable: true,
  });
  return writeText;
}

describe("Parameterized Snippets UI (Spec 015 / AC-3..AC-8)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("keeps SnippetPreview unchanged for static snippets (AC-3)", () => {
    render(
      <SnippetPreview
        snippet={staticSnippet}
        pinningId={null}
        sharingId={null}
        deletingId={null}
        actionError={null}
        onTogglePin={vi.fn()}
        onToggleShare={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    expect(screen.queryByRole("region", { name: "Template variables" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Copy filled snippet" })).toBeNull();
    expect(screen.getByRole("button", { name: "Copy code block" })).toBeTruthy();
  });

  it("renders TemplateFillBar in SnippetPreview, masks secrets in preview, copies real values solely from CodeBlockHeader, and clears on switch (AC-3, AC-4, AC-7)", async () => {
    const writeText = stubClipboard();

    const { rerender } = render(
      <SnippetPreview
        snippet={parameterizedSnippet}
        pinningId={null}
        sharingId={null}
        deletingId={null}
        actionError={null}
        onTogglePin={vi.fn()}
        onToggleShare={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    const fillBar = screen.getByRole("region", { name: "Template variables" });
    // Copy buttons must NOT be duplicated inside TemplateFillBar
    expect(within(fillBar).queryByRole("button", { name: /Copy Raw/i })).toBeNull();
    expect(within(fillBar).queryByRole("button", { name: /Copy Filled/i })).toBeNull();

    const envSelect = screen.getByLabelText("env") as HTMLSelectElement;
    const svcInput = screen.getByLabelText("service") as HTMLInputElement;
    const tagInput = screen.getByLabelText("tag") as HTMLInputElement;
    const tokenInput = screen.getByLabelText(/api_token/, { selector: "input" }) as HTMLInputElement;

    expect(envSelect.value).toBe("staging");
    expect(svcInput.value).toBe("api");
    expect(tagInput.value).toBe("");
    expect(tokenInput.type).toBe("password");
    expect(tokenInput.getAttribute("autocomplete")).toBe("new-password");
    expect(tokenInput.getAttribute("data-lpignore")).toBe("true");
    expect(tokenInput.getAttribute("data-1p-ignore")).toBe("true");
    expect(svcInput.getAttribute("data-lpignore")).toBe("true");
    expect(svcInput.getAttribute("data-1p-ignore")).toBe("true");

    // Toggle secret input visibility
    const showBtn = screen.getByRole("button", { name: "Show api_token" });
    expect(showBtn.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(showBtn);
    expect(tokenInput.type).toBe("text");
    expect(screen.getByRole("button", { name: "Hide api_token" }).getAttribute("aria-pressed")).toBe("true");

    // Fill fields and verify masking in preview vs real unmasked value in Copy Filled
    fireEvent.change(envSelect, { target: { value: "prod" } });
    fireEvent.change(svcInput, { target: { value: "billing" } });
    fireEvent.change(tokenInput, { target: { value: "sk-super-secret" } });

    const pre = document.querySelector("pre");
    expect(pre?.textContent).toContain("--env=prod");
    expect(pre?.textContent).toContain("--svc=billing");
    expect(pre?.textContent).toContain("--tag={{tag}}");
    expect(pre?.textContent).toContain(`--token=${SENSITIVE_MASK}`);
    expect(pre?.textContent).not.toContain("sk-super-secret");
    expect(pre?.textContent).toContain("--gh=${{ secrets.KEY }}");

    // Zero persistence in Web Storage
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);

    // Copy Filled copies real unmasked secret
    fireEvent.click(screen.getByRole("button", { name: "Copy filled snippet" }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(1);
    });
    const copiedFilled = writeText.mock.calls[0][0] as string;
    expect(copiedFilled).toContain("--env=prod --svc=billing --tag={{tag}} --token=sk-super-secret");
    expect(copiedFilled).toContain("--gh=${{ secrets.KEY }}");
    expect(copiedFilled).not.toContain(SENSITIVE_MASK);

    // Copy Raw copies untouched template
    fireEvent.click(screen.getByRole("button", { name: "Copy raw snippet" }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(2);
    });
    expect(writeText.mock.calls[1][0]).toBe(parameterizedSnippet.content);

    // Regenerate UUID changes UUID without resetting user fields
    const uuidBefore = (writeText.mock.calls[0][0] as string).match(/--req=([^\s]+)/)?.[1];
    fireEvent.click(screen.getByRole("button", { name: "Regenerate UUID" }));
    expect(svcInput.value).toBe("billing");
    fireEvent.click(screen.getByRole("button", { name: /Cop(?:y|ied) filled snippet/ }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(3);
    });
    const uuidAfter = (writeText.mock.calls[2][0] as string).match(/--req=([^\s]+)/)?.[1];
    expect(uuidAfter).toBeTruthy();
    expect(uuidAfter).not.toBe(uuidBefore);

    // Reset restores defaults and hides secret again
    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(envSelect.value).toBe("staging");
    expect(svcInput.value).toBe("api");
    expect(tokenInput.value).toBe("");
    expect(tokenInput.type).toBe("password");

    // Switching snippets clears ephemeral values
    fireEvent.change(tokenInput, { target: { value: "ephemeral-token" } });
    rerender(
      <SnippetPreview
        snippet={staticSnippet}
        pinningId={null}
        sharingId={null}
        deletingId={null}
        actionError={null}
        onTogglePin={vi.fn()}
        onToggleShare={vi.fn()}
        onDelete={vi.fn()}
      />
    );
    rerender(
      <SnippetPreview
        snippet={parameterizedSnippet}
        pinningId={null}
        sharingId={null}
        deletingId={null}
        actionError={null}
        onTogglePin={vi.fn()}
        onToggleShare={vi.fn()}
        onDelete={vi.fn()}
      />
    );
    expect((screen.getByLabelText(/api_token/, { selector: "input" }) as HTMLInputElement).value).toBe("");
  });

  it("retains user values in SnippetPreview when clipboard copy fails (AC-3)", async () => {
    const writeText = stubClipboard(vi.fn().mockRejectedValue(new Error("Permission denied")));

    render(
      <SnippetPreview
        snippet={parameterizedSnippet}
        pinningId={null}
        sharingId={null}
        deletingId={null}
        actionError={null}
        onTogglePin={vi.fn()}
        onToggleShare={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    const svcInput = screen.getByLabelText("service") as HTMLInputElement;
    fireEvent.change(svcInput, { target: { value: "orders" } });
    fireEvent.click(screen.getByRole("button", { name: "Copy filled snippet" }));

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(1);
      expect(screen.getByRole("status").textContent).toBe("Failed to copy snippet to clipboard.");
    });
    expect(svcInput.value).toBe("orders");
  });

  it("supports inline Fill & Copy sub-view in CommandPalette with Escape layering and clipboard error retention (AC-5, AC-7)", async () => {
    vi.spyOn(api, "listSnippets").mockResolvedValue({
      items: [parameterizedSnippet, staticSnippet, systemOnlySnippet],
      total: 3,
    });
    const writeText = stubClipboard();

    renderWithQueryClient(<CommandPalette enabled={true} onSelectSnippet={vi.fn()} />);

    fireEvent.keyDown(window, { key: "k", metaKey: true });
    await waitFor(() => {
      expect(screen.getByRole("button", { name: `Fill and copy ${parameterizedSnippet.title}` })).toBeTruthy();
    });

    // Static snippet still renders instant Copy
    expect(screen.getByRole("button", { name: `Copy ${staticSnippet.title}` })).toBeTruthy();

    // Open inline Fill & Copy sub-view via Cmd+Enter
    const searchInput = screen.getByRole("textbox", { name: "Search snippets" });
    fireEvent.keyDown(searchInput, { key: "Enter", metaKey: true });

    const envSelect = await screen.findByLabelText("env");
    expect(document.activeElement).toBe(envSelect);

    // Enter on <select> must NOT trigger Copy Filled or close palette
    fireEvent.keyDown(envSelect, { key: "Enter" });
    expect(writeText).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog", { name: "Command palette" })).toBeTruthy();

    // Cmd/Ctrl+Enter on <select> submits Copy Filled and closes palette
    fireEvent.keyDown(envSelect, { key: "Enter", metaKey: true });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText).toHaveBeenLastCalledWith(expect.stringContaining("--env=staging"));
    writeText.mockClear();

    // Reopen inline sub-view for remaining assertions
    fireEvent.keyDown(window, { key: "k", metaKey: true });
    await waitFor(() => {
      expect(screen.getByRole("button", { name: `Fill and copy ${parameterizedSnippet.title}` })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole("button", { name: `Fill and copy ${parameterizedSnippet.title}` }));
    await screen.findByLabelText("env");

    const svcInput = screen.getByLabelText("service") as HTMLInputElement;
    const tokenInput = screen.getByLabelText(/api_token/, { selector: "input" }) as HTMLInputElement;
    fireEvent.change(svcInput, { target: { value: "worker" } });
    fireEvent.change(tokenInput, { target: { value: "tok-secret-99" } });

    // First Esc returns to search results WITHOUT closing palette and clears temp state
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByRole("textbox", { name: "Search snippets" })).toBeTruthy();

    // Reopen sub-view and verify temp values were cleared
    fireEvent.click(screen.getByRole("button", { name: `Fill and copy ${parameterizedSnippet.title}` }));
    const freshToken = (await screen.findByLabelText(/api_token/, { selector: "input" })) as HTMLInputElement;
    expect(freshToken.value).toBe("");

    // Clipboard failure keeps inline sub-view open and preserves entered values
    writeText.mockRejectedValueOnce(new Error("Denied"));
    const freshSvc = screen.getByLabelText("service") as HTMLInputElement;
    fireEvent.change(freshSvc, { target: { value: "gateway" } });
    fireEvent.keyDown(freshSvc, { key: "Enter" });

    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe("Failed to copy snippet to clipboard.");
    });
    expect(freshSvc.value).toBe("gateway");
    expect(screen.getByRole("dialog", { name: "Command palette" })).toBeTruthy();

    // Retry Enter copies real unmasked output and closes palette
    fireEvent.change(freshToken, { target: { value: "tok-real-42" } });
    fireEvent.keyDown(freshToken, { key: "Enter" });

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(writeText).toHaveBeenLastCalledWith(expect.stringContaining("--svc=gateway"));
    expect(writeText).toHaveBeenLastCalledWith(expect.stringContaining("--token=tok-real-42"));

    // Reopen and verify Copy Raw works, then verify second Esc closes palette
    fireEvent.keyDown(window, { key: "k", metaKey: true });
    await waitFor(() => {
      expect(screen.getByRole("button", { name: `Fill and copy ${parameterizedSnippet.title}` })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole("button", { name: `Fill and copy ${parameterizedSnippet.title}` }));
    fireEvent.click(await screen.findByRole("button", { name: "Copy Raw" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(writeText).toHaveBeenLastCalledWith(parameterizedSnippet.content);

    // Double Escape: first exits inline sub-view, second closes palette
    fireEvent.keyDown(window, { key: "k", metaKey: true });
    await waitFor(() => {
      expect(screen.getByRole("button", { name: `Fill and copy ${systemOnlySnippet.title}` })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole("button", { name: `Fill and copy ${systemOnlySnippet.title}` }));
    const copyFilledBtn = await screen.findByRole("button", { name: "Copy Filled" });
    expect(document.activeElement).toBe(copyFilledBtn);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByRole("textbox", { name: "Search snippets" })).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("renders TemplateFillBar locally in PublicShareView with copy buttons solely in CodeBlockHeader (AC-6)", async () => {
    const writeText = stubClipboard();
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    render(
      <PublicShareView
        snippet={parameterizedSnippet}
        loading={false}
        error={null}
        onRetry={vi.fn()}
      />
    );

    // No top-right "Copy Code" button when parameterized
    expect(screen.queryByRole("button", { name: "Copy Code" })).toBeNull();

    const fillBar = screen.getByRole("region", { name: "Template variables" });
    expect(fillBar.textContent).toContain("Filled locally in your browser");
    expect(within(fillBar).queryByRole("button", { name: /Copy Raw/i })).toBeNull();
    expect(within(fillBar).queryByRole("button", { name: /Copy Filled/i })).toBeNull();

    fireEvent.change(screen.getByLabelText("service"), { target: { value: "payments" } });
    fireEvent.change(screen.getByLabelText(/api_token/, { selector: "input" }), { target: { value: "pub-secret" } });

    const pre = document.querySelector("pre");
    expect(pre?.textContent).toContain("--svc=payments");
    expect(pre?.textContent).toContain(`--token=${SENSITIVE_MASK}`);
    expect(pre?.textContent).not.toContain("pub-secret");

    fireEvent.click(screen.getByRole("button", { name: "Copy filled snippet" }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(1);
    });
    expect(writeText.mock.calls[0][0]).toContain("--svc=payments");
    expect(writeText.mock.calls[0][0]).toContain("--token=pub-secret");
    expect(fetchSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Copy raw snippet" }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(2);
    });
    expect(writeText.mock.calls[1][0]).toBe(parameterizedSnippet.content);
  });

  it("handles __proto__ and constructor variable names safely in SnippetPreview", async () => {
    const writeText = stubClipboard();
    const protoSnippet: Snippet = {
      ...staticSnippet,
      id: "snip_proto",
      title: "Proto Edge Case",
      content: "x={{__proto__}} y={{constructor}}",
    };

    render(
      <SnippetPreview
        snippet={protoSnippet}
        pinningId={null}
        sharingId={null}
        deletingId={null}
        actionError={null}
        onTogglePin={vi.fn()}
        onToggleShare={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    const pre = document.querySelector("pre");
    expect(pre?.textContent).toBe("x={{__proto__}} y={{constructor}}");
    expect(pre?.textContent).not.toContain("[object Object]");

    fireEvent.change(screen.getByLabelText("__proto__"), { target: { value: "alpha" } });
    fireEvent.change(screen.getByLabelText("constructor"), { target: { value: "beta" } });
    expect(pre?.textContent).toBe("x=alpha y=beta");

    fireEvent.click(screen.getByRole("button", { name: "Copy filled snippet" }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith("x=alpha y=beta");
    });
  });

  it("supports Quick-Insert chips, wrapping selection, Live Detected Variables bar, and saving disablement in SnippetFormModal (AC-9)", () => {
    const { rerender } = render(
      <SnippetFormModal
        open={true}
        mode="create"
        saving={false}
        onClose={vi.fn()}
        onCreate={vi.fn()}
      />
    );

    // Shows concise syntax tip when no placeholders exist
    const detectedBar = screen.getByTestId("template-detected-bar");
    expect(detectedBar.textContent).toContain("Tip: Use {{var}}, {{var=default}}");

    const textarea = screen.getByLabelText("Snippet content") as HTMLTextAreaElement;
    fireEvent.change(textarea, {
      target: { value: "deploy staging ${{ secrets.KEY }}" },
    });
    textarea.setSelectionRange(7, 14); // select "staging"

    // Wrapping selection with + {{var}} produces {{var=staging}}
    fireEvent.click(screen.getByRole("button", { name: "+ {{var}}" }));
    expect(textarea.value).toBe("deploy {{var=staging}} ${{ secrets.KEY }}");

    // Append additional tokens via Quick-Insert chips
    textarea.setSelectionRange(textarea.value.length, textarea.value.length);
    fireEvent.click(screen.getByRole("button", { name: "+ {{env:staging|prod}}" }));
    fireEvent.click(screen.getByRole("button", { name: "+ {{date}}" }));
    fireEvent.click(screen.getByRole("button", { name: "+ {{uuid}}" }));

    // Add a sensitive variable directly
    fireEvent.change(textarea, {
      target: { value: `${textarea.value} {{api_token}}` },
    });

    const liveBar = screen.getByTestId("template-detected-bar");
    expect(liveBar.textContent).toContain("Detected 5 variables");
    expect(liveBar.textContent).toContain("var = staging");
    expect(liveBar.textContent).toContain("env (enum: staging | prod)");
    expect(liveBar.textContent).toContain("api_token");
    expect(liveBar.textContent).toContain("Secret");
    expect(liveBar.textContent).toContain("date (system)");
    expect(liveBar.textContent).toContain("uuid (system)");
    expect(liveBar.textContent).toContain("${{ ... }} ignored safely");

    // All Quick-Insert chips are disabled while saving
    rerender(
      <SnippetFormModal
        open={true}
        mode="create"
        saving={true}
        onClose={vi.fn()}
        onCreate={vi.fn()}
      />
    );
    const chipGroup = screen.getByRole("group", {
      name: "Quick-insert template variable chips",
    });
    for (const btn of within(chipGroup).getAllByRole("button")) {
      expect((btn as HTMLButtonElement).disabled).toBe(true);
    }
  });

  it("renders compact Public and Template variables micro-signals in SnippetList", () => {
    const privateStatic: Snippet = { ...staticSnippet, id: "s1", title: "Private Static", isPublic: false };
    const publicStatic: Snippet = { ...staticSnippet, id: "s2", title: "Public Static", isPublic: true, shareId: "sh2" };
    const privateTemplate: Snippet = { ...parameterizedSnippet, id: "s3", title: "Private Template", isPublic: false, shareId: null };
    const publicTemplate: Snippet = { ...parameterizedSnippet, id: "s4", title: "Public Template", isPublic: true, shareId: "sh4" };

    render(
      <SnippetList
        snippets={[privateStatic, publicStatic, privateTemplate, publicTemplate]}
        selectedId={null}
        query=""
        loading={false}
        error={null}
        hasActiveFilters={false}
        onQueryChange={vi.fn()}
        onSelect={vi.fn()}
        onRetry={vi.fn()}
        onClearFilters={vi.fn()}
        onNewSnippet={vi.fn()}
      />
    );

    const cardPrivateStatic = screen.getByRole("button", { name: /Private Static/ });
    expect(within(cardPrivateStatic).queryByLabelText("Public")).toBeNull();
    expect(within(cardPrivateStatic).queryByLabelText("Template variables")).toBeNull();

    const cardPublicStatic = screen.getByRole("button", { name: /Public Static/ });
    expect(within(cardPublicStatic).getByLabelText("Public")).toBeTruthy();
    expect(within(cardPublicStatic).queryByLabelText("Template variables")).toBeNull();

    const cardPrivateTemplate = screen.getByRole("button", { name: /Private Template/ });
    expect(within(cardPrivateTemplate).queryByLabelText("Public")).toBeNull();
    expect(within(cardPrivateTemplate).getByLabelText("Template variables")).toBeTruthy();

    const cardPublicTemplate = screen.getByRole("button", { name: /Public Template/ });
    expect(within(cardPublicTemplate).getByLabelText("Public")).toBeTruthy();
    expect(within(cardPublicTemplate).getByLabelText("Template variables")).toBeTruthy();
  });
});
