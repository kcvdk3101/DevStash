import { describe, expect, it } from "vitest";
import {
  createSnippetSchema,
  listQuerySchema,
  shareIdParamsSchema,
  snippetIdParamsSchema,
  updateSnippetSchema,
} from "../src/schemas/snippets.js";

describe("Snippet Zod schemas", () => {
  describe("createSnippetSchema", () => {
    it("defaults isPinned to false when omitted", () => {
      const parsed = createSnippetSchema.parse({
        title: "Docker Compose",
        language: "yaml",
        content: "services:\n  web:\n    image: node:22-alpine",
      });

      expect(parsed.isPinned).toBe(false);
      expect(parsed.isPublic).toBe(false);
    });

    it("accepts explicit boolean isPinned values", () => {
      const pinned = createSnippetSchema.parse({
        title: "Pinned Snippet",
        language: "ts",
        content: "export const ok = true;",
        isPinned: true,
      });
      const unpinned = createSnippetSchema.parse({
        title: "Unpinned Snippet",
        language: "ts",
        content: "export const ok = false;",
        isPinned: false,
      });

      expect(pinned.isPinned).toBe(true);
      expect(unpinned.isPinned).toBe(false);
    });

    it("rejects non-boolean isPinned values", () => {
      for (const invalid of ["true", 1, null]) {
        const result = createSnippetSchema.safeParse({
          title: "Invalid Pin",
          language: "ts",
          content: "const x = 1;",
          isPinned: invalid,
        });

        expect(result.success).toBe(false);
      }
    });

    it("rejects whitespace-only title, language, and tag items", () => {
      expect(
        createSnippetSchema.safeParse({
          title: "   ",
          language: "ts",
          content: "const x = 1;",
        }).success
      ).toBe(false);

      expect(
        createSnippetSchema.safeParse({
          title: "Valid Title",
          language: "   ",
          content: "const x = 1;",
        }).success
      ).toBe(false);

      expect(
        createSnippetSchema.safeParse({
          title: "Valid Title",
          language: "ts",
          content: "const x = 1;",
          tags: ["   "],
        }).success
      ).toBe(false);
    });
  });

  describe("updateSnippetSchema", () => {
    it("accepts partial isPinned updates without other fields", () => {
      expect(updateSnippetSchema.parse({ isPinned: true })).toEqual({ isPinned: true });
      expect(updateSnippetSchema.parse({ isPinned: false })).toEqual({ isPinned: false });
    });

    it("rejects non-boolean isPinned values", () => {
      for (const invalid of ["yes", 0]) {
        const result = updateSnippetSchema.safeParse({ isPinned: invalid });
        expect(result.success).toBe(false);
      }
    });

    it("rejects whitespace-only title, language, and tag items", () => {
      expect(
        createSnippetSchema.safeParse({
          title: "   ",
          language: "ts",
          content: "const x = 1;",
        }).success
      ).toBe(false);

      expect(
        createSnippetSchema.safeParse({
          title: "Valid Title",
          language: "   ",
          content: "const x = 1;",
        }).success
      ).toBe(false);

      expect(
        createSnippetSchema.safeParse({
          title: "Valid Title",
          language: "ts",
          content: "const x = 1;",
          tags: ["   "],
        }).success
      ).toBe(false);
    });
  });

  describe("snippetIdParamsSchema", () => {
    it("trims and accepts valid alphanumeric, hyphen, and underscore IDs", () => {
      expect(snippetIdParamsSchema.parse({ id: " snip_123-abc " })).toEqual({
        id: "snip_123-abc",
      });
    });

    it("rejects special characters and IDs longer than 64 characters", () => {
      expect(snippetIdParamsSchema.safeParse({ id: "bad$id!" }).success).toBe(false);
      expect(snippetIdParamsSchema.safeParse({ id: "a".repeat(65) }).success).toBe(false);
      expect(snippetIdParamsSchema.safeParse({ id: "   " }).success).toBe(false);
    });
  });

  describe("shareIdParamsSchema", () => {
    it("trims and accepts valid hex, slug, and underscore share IDs", () => {
      expect(shareIdParamsSchema.parse({ shareId: " pg-index-demo " })).toEqual({
        shareId: "pg-index-demo",
      });
      expect(shareIdParamsSchema.parse({ shareId: "a1b2c3d4e5" })).toEqual({
        shareId: "a1b2c3d4e5",
      });
    });

    it("rejects special characters, blank strings, and share IDs longer than 64 characters", () => {
      expect(shareIdParamsSchema.safeParse({ shareId: "bad$share!" }).success).toBe(false);
      expect(shareIdParamsSchema.safeParse({ shareId: "   " }).success).toBe(false);
      expect(shareIdParamsSchema.safeParse({ shareId: "a".repeat(65) }).success).toBe(false);
    });
  });

  describe("listQuerySchema", () => {
    it("applies default page and limit and trims valid cursor", () => {
      expect(listQuerySchema.parse({})).toEqual({ page: 1, limit: 20 });
      expect(listQuerySchema.parse({ cursor: " snip_123-abc ", limit: "10" })).toEqual({
        cursor: "snip_123-abc",
        page: 1,
        limit: 10,
      });
    });

    it("rejects malformed, blank, or oversized cursors", () => {
      expect(listQuerySchema.safeParse({ cursor: "bad$cursor!" }).success).toBe(false);
      expect(listQuerySchema.safeParse({ cursor: "   " }).success).toBe(false);
      expect(listQuerySchema.safeParse({ cursor: "a".repeat(65) }).success).toBe(false);
    });
  });
});
