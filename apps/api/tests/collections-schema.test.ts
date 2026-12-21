import { describe, expect, it } from "vitest";
import {
  collectionIdParamsSchema,
  createCollectionSchema,
  updateCollectionSchema,
} from "../src/schemas/collections.js";
import { createSnippetSchema, listQuerySchema, updateSnippetSchema } from "../src/schemas/snippets.js";

describe("collection schemas", () => {
  it("trims valid collection names on create and update", () => {
    expect(createCollectionSchema.parse({ name: "  Docker & Ops  " })).toEqual({
      name: "Docker & Ops",
    });
    expect(updateCollectionSchema.parse({ name: "  SQL Runbooks " })).toEqual({
      name: "SQL Runbooks",
    });
  });

  it("rejects empty, whitespace-only, or overly long collection names", () => {
    expect(createCollectionSchema.safeParse({ name: "" }).success).toBe(false);
    expect(createCollectionSchema.safeParse({ name: "   " }).success).toBe(false);
    expect(createCollectionSchema.safeParse({ name: "a".repeat(61) }).success).toBe(false);
    expect(updateCollectionSchema.safeParse({ name: "" }).success).toBe(false);
    expect(updateCollectionSchema.safeParse({ name: "b".repeat(61) }).success).toBe(false);
  });

  it("validates collection id path params strictly", () => {
    expect(collectionIdParamsSchema.safeParse({ id: "col_abc123-XYZ" }).success).toBe(true);
    expect(collectionIdParamsSchema.safeParse({ id: "" }).success).toBe(false);
    expect(collectionIdParamsSchema.safeParse({ id: "bad/id" }).success).toBe(false);
    expect(collectionIdParamsSchema.safeParse({ id: "a".repeat(65) }).success).toBe(false);
  });

  it("accepts nullable collectionId on snippets and uncategorized filter on list queries", () => {
    const parsedCreate = createSnippetSchema.parse({
      title: "Sample",
      language: "bash",
      content: "echo hi",
    });
    expect(parsedCreate.collectionId).toBeNull();

    expect(
      createSnippetSchema.safeParse({
        title: "Sample",
        language: "bash",
        content: "echo hi",
        collectionId: "col_123",
      }).success
    ).toBe(true);

    expect(
      createSnippetSchema.safeParse({
        title: "Sample",
        language: "bash",
        content: "echo hi",
        collectionId: "bad id!",
      }).success
    ).toBe(false);

    expect(listQuerySchema.parse({ collectionId: "uncategorized" }).collectionId).toBe(
      "uncategorized"
    );
    expect(listQuerySchema.parse({ collectionId: "   " }).collectionId).toBeUndefined();
    expect(listQuerySchema.parse({ collectionId: "" }).collectionId).toBeUndefined();
    expect(listQuerySchema.safeParse({ collectionId: "bad$id" }).success).toBe(false);

    // Reject literal "uncategorized" on POST/PATCH payloads
    expect(
      createSnippetSchema.safeParse({
        title: "Sample",
        language: "bash",
        content: "echo hi",
        collectionId: "uncategorized",
      }).success
    ).toBe(false);

    expect(updateSnippetSchema.parse({ collectionId: null }).collectionId).toBeNull();
    expect(updateSnippetSchema.parse({ title: "Updated" }).collectionId).toBeUndefined();
    expect(updateSnippetSchema.parse({ collectionId: "col_abc" }).collectionId).toBe("col_abc");
    expect(updateSnippetSchema.safeParse({ collectionId: "uncategorized" }).success).toBe(false);
    expect(updateSnippetSchema.safeParse({ collectionId: "bad id!" }).success).toBe(false);
  });
});
