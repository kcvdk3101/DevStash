import { z } from "zod";

export const createSnippetSchema = z.object({
  title: z.string().min(1).max(160),
  language: z.string().min(1).max(40),
  content: z.string().min(1),
  notes: z.string().max(5000).optional().default(""),
  tags: z.array(z.string().min(1).max(32)).max(12).optional().default([]),
  isPublic: z.boolean().optional().default(false),
  isPinned: z.boolean().optional().default(false),
});

export const updateSnippetSchema = createSnippetSchema.partial();

export const listQuerySchema = z.object({
  q: z.string().optional(),
  lang: z.string().optional(),
  tag: z.string().optional(),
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
