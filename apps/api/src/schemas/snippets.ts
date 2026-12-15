import { z } from "zod";

const baseSnippetSchema = z.object({
  title: z.string().trim().min(1).max(160),
  language: z.string().trim().min(1).max(40),
  content: z.string().min(1),
  notes: z.string().max(5000),
  tags: z.array(z.string().trim().min(1).max(32)).max(12),
  isPublic: z.boolean(),
  isPinned: z.boolean(),
});

export const createSnippetSchema = baseSnippetSchema.extend({
  notes: baseSnippetSchema.shape.notes.optional().default(""),
  tags: baseSnippetSchema.shape.tags.optional().default([]),
  isPublic: baseSnippetSchema.shape.isPublic.optional().default(false),
  isPinned: baseSnippetSchema.shape.isPinned.optional().default(false),
});

export const updateSnippetSchema = baseSnippetSchema.partial();

export const listQuerySchema = z.object({
  q: z.string().optional(),
  lang: z.string().optional(),
  tag: z.string().optional(),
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
