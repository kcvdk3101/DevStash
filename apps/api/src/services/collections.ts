import { Prisma, type Collection } from "@prisma/client";
import { AppError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import type { CreateCollectionInput, UpdateCollectionInput } from "../schemas/collections.js";

export interface SerializedCollection {
  id: string;
  name: string;
  snippetCount: number;
  createdAt: string;
  updatedAt: string;
}

type CollectionWithCount = Collection & {
  _count: {
    snippets: number;
  };
};

function isPrismaUniqueConstraintError(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
}

function isPrismaRecordNotFoundError(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025";
}

/**
 * Serialize a Prisma Collection row with its snippet count without exposing internal userId.
 */
export function serializeCollection(row: CollectionWithCount): SerializedCollection {
  return {
    id: row.id,
    name: row.name,
    snippetCount: row._count.snippets,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/**
 * Fetch a collection by ID and verify it belongs to the authenticated user.
 */
export async function findOwnedCollectionOrThrow(
  id: string,
  userId: string
): Promise<Collection> {
  const existing = await prisma.collection.findUnique({ where: { id } });

  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "Collection not found");
  }
  if (existing.userId !== userId) {
    throw new AppError(403, "FORBIDDEN", "You do not own this collection");
  }

  return existing;
}

/**
 * List the authenticated user's collections ordered A-Z with snippet counts in a single query.
 */
export async function listCollections(userId: string): Promise<SerializedCollection[]> {
  const rows = await prisma.collection.findMany({
    where: { userId },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    include: { _count: { select: { snippets: true } } },
  });

  return rows.map(serializeCollection);
}

/**
 * Create a collection for the authenticated user, mapping duplicate names to 409 CONFLICT.
 */
export async function createCollection(
  userId: string,
  data: CreateCollectionInput
): Promise<SerializedCollection> {
  try {
    const created = await prisma.collection.create({
      data: {
        name: data.name.trim(),
        userId,
      },
      include: { _count: { select: { snippets: true } } },
    });

    return serializeCollection(created);
  } catch (err) {
    if (isPrismaUniqueConstraintError(err)) {
      throw new AppError(409, "CONFLICT", "Collection name already exists");
    }
    throw err;
  }
}

/**
 * Rename an owned collection, mapping duplicate names per user to 409 CONFLICT.
 */
export async function updateCollection(
  id: string,
  userId: string,
  data: UpdateCollectionInput
): Promise<SerializedCollection> {
  const existing = await findOwnedCollectionOrThrow(id, userId);
  const nextName = data.name.trim();

  if (nextName === existing.name) {
    const current = await prisma.collection.findUnique({
      where: { id: existing.id },
      include: { _count: { select: { snippets: true } } },
    });
    if (!current) {
      throw new AppError(404, "NOT_FOUND", "Collection not found");
    }
    return serializeCollection(current);
  }

  try {
    const updated = await prisma.collection.update({
      where: { id: existing.id },
      data: {
        name: nextName,
      },
      include: { _count: { select: { snippets: true } } },
    });

    return serializeCollection(updated);
  } catch (err) {
    if (isPrismaUniqueConstraintError(err)) {
      throw new AppError(409, "CONFLICT", "Collection name already exists");
    }
    if (isPrismaRecordNotFoundError(err)) {
      throw new AppError(404, "NOT_FOUND", "Collection not found");
    }
    throw err;
  }
}

/**
 * Delete an owned collection while preserving contained snippets via onDelete: SetNull.
 */
export async function deleteCollection(id: string, userId: string): Promise<void> {
  const existing = await findOwnedCollectionOrThrow(id, userId);
  try {
    await prisma.collection.delete({ where: { id: existing.id } });
  } catch (err) {
    if (isPrismaRecordNotFoundError(err)) {
      throw new AppError(404, "NOT_FOUND", "Collection not found");
    }
    throw err;
  }
}
