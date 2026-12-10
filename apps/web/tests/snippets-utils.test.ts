import { afterEach, describe, expect, it, vi } from "vitest";
import { api, type Snippet } from "@/lib/api";
import { extractUniqueTags, parseTagInput, sortSnippets } from "@/lib/snippets";

const baseSnippet: Snippet = {
  id: "s1",
  title: "Alpha",
  language: "typescript",
  content: "const a = 1;",
  notes: "",
  tags: ["ts"],
  isPublic: false,
  isPinned: false,
  shareId: null,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
};

describe("api path encoding and snippet pure helpers", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("encodes dynamic path params in updateSnippet, deleteSnippet, and getPublicSnippet", async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) =>
      new Response(JSON.stringify({ snippet: baseSnippet }), { status: 200 })
    );
    vi.stubGlobal("fetch", fetchMock);

    const rawId = "id/with space?x=1";
    const encoded = encodeURIComponent(rawId);

    await api.updateSnippet(rawId, { isPinned: true });
    await api.deleteSnippet(rawId);
    await api.getPublicSnippet(rawId);

    expect(fetchMock.mock.calls[0]?.[0]).toBe(`/api/snippets/${encoded}`);
    expect(fetchMock.mock.calls[1]?.[0]).toBe(`/api/snippets/${encoded}`);
    expect(fetchMock.mock.calls[2]?.[0]).toBe(`/api/public/${encoded}`);
  });

  it("sorts pinned snippets first and then by updatedAt descending without mutating input", () => {
    const olderPinned: Snippet = {
      ...baseSnippet,
      id: "pinned-old",
      isPinned: true,
      updatedAt: "2026-12-01T00:00:00.000Z",
    };
    const newerUnpinned: Snippet = {
      ...baseSnippet,
      id: "unpinned-new",
      isPinned: false,
      updatedAt: "2026-12-05T00:00:00.000Z",
    };
    const olderUnpinned: Snippet = {
      ...baseSnippet,
      id: "unpinned-old",
      isPinned: false,
      updatedAt: "2026-12-02T00:00:00.000Z",
    };

    const input = [olderUnpinned, newerUnpinned, olderPinned];
    const sorted = sortSnippets(input);

    expect(sorted.map((s) => s.id)).toEqual(["pinned-old", "unpinned-new", "unpinned-old"]);
    expect(input.map((s) => s.id)).toEqual(["unpinned-old", "unpinned-new", "pinned-old"]);
  });

  it("extracts sorted unique tags and parses comma-separated tag input", () => {
    const list: Snippet[] = [
      { ...baseSnippet, id: "1", tags: ["ops", "docker"] },
      { ...baseSnippet, id: "2", tags: ["docker", "bash"] },
    ];

    expect(extractUniqueTags(list)).toEqual(["bash", "docker", "ops"]);
    expect(parseTagInput(" Docker, ops, , docker,  BASH ")).toEqual(["docker", "ops", "bash"]);
  });
});
