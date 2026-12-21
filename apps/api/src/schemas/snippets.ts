import { z } from "zod";
import { collectionIdSchema } from "./collections.js";

const assignableCollectionIdSchema = collectionIdSchema.refine(
  (value) => value !== "uncategorized",
  "Invalid collection id"
);

const baseSnippetSchema = z.object({
  title: z.string().trim().min(1).max(160),
  language: z.string().trim().min(1).max(40),
  content: z.string().min(1),
  notes: z.string().max(5000),
  tags: z.array(z.string().trim().min(1).max(32)).max(12),
  isPublic: z.boolean(),
  isPinned: z.boolean(),
  collectionId: assignableCollectionIdSchema.nullable(),
});

export const createSnippetSchema = baseSnippetSchema.extend({
  notes: baseSnippetSchema.shape.notes.optional().default(""),
  tags: baseSnippetSchema.shape.tags.optional().default([]),
  isPublic: baseSnippetSchema.shape.isPublic.optional().default(false),
  isPinned: baseSnippetSchema.shape.isPinned.optional().default(false),
  collectionId: baseSnippetSchema.shape.collectionId.optional().default(null),
});

export const updateSnippetSchema = baseSnippetSchema.partial();

export const listQuerySchema = z.object({
  q: z.string().optional(),
  lang: z.string().optional(),
  tag: z.string().optional(),
  collectionId: z.preprocess(
    (val) => (typeof val === "string" && val.trim() === "" ? undefined : val),
    collectionIdSchema.optional()
  ),
  cursor: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .regex(/^[a-zA-Z0-9_-]+$/, "Invalid cursor")
    .optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});

export const snippetIdParamsSchema = z.object({
  id: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .regex(/^[a-zA-Z0-9_-]+$/, "Invalid snippet id"),
});

export const shareIdParamsSchema = z.object({
  shareId: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .regex(/^[a-zA-Z0-9_-]+$/, "Invalid share id"),
});

export type CreateSnippetInput = z.infer<typeof createSnippetSchema>;
export type UpdateSnippetInput = z.infer<typeof updateSnippetSchema>;
export type ListSnippetsQuery = z.infer<typeof listQuerySchema>;
