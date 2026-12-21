import { z } from "zod";

const collectionNameSchema = z
  .string()
  .trim()
  .min(1, "Collection name is required")
  .max(60, "Collection name must be at most 60 characters");

export const createCollectionSchema = z.object({
  name: collectionNameSchema,
});

export const updateCollectionSchema = z.object({
  name: collectionNameSchema,
});

export const collectionIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9_-]+$/, "Invalid collection id");

export const collectionIdParamsSchema = z.object({
  id: collectionIdSchema,
});

export type CreateCollectionInput = z.infer<typeof createCollectionSchema>;
export type UpdateCollectionInput = z.infer<typeof updateCollectionSchema>;
