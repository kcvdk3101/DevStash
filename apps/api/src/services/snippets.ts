import crypto from "node:crypto";
import { Prisma, type Snippet } from "@prisma/client";
import { AppError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import type {
  CreateSnippetInput,
  ListSnippetsQuery,
  UpdateSnippetInput,
} from "../schemas/snippets.js";
import { findOwnedCollectionOrThrow } from "./collections.js";

export interface SerializedSnippet {
  id: string;
  title: string;
  language: string;
  content: string;
  notes: string;
  tags: string[];
  isPublic: boolean;
  isPinned: boolean;
  shareId: string | null;
  collectionId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SerializedPublicSnippet extends Omit<SerializedSnippet, "collectionId"> {
  authorName: string;
}

export interface SnippetListResult {
  items: SerializedSnippet[];
  total: number;
  page: number;
  limit: number;
  nextCursor: string | null;
  hasMore: boolean;
}

function isPrismaForeignKeyError(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2003";
}

function normalizeTags(tags: string[]): string[] {
  return Array.from(new Set(tags.map((t) => t.trim().toLowerCase()).filter(Boolean)));
}

/**
 * Serialize a Prisma Snippet row for API responses without exposing internal owner userId.
 */
export function serializeSnippet(row: Snippet): SerializedSnippet {
  return {
    id: row.id,
    title: row.title,
    language: row.language,
    content: row.content,
    notes: row.notes,
    tags: row.tags,
    isPublic: row.isPublic,
    isPinned: row.isPinned,
    shareId: row.shareId,
    collectionId: row.collectionId,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/**
 * Generate a compact random public share identifier.
 */
export function generateShareId(): string {
  return crypto.randomBytes(5).toString("hex");
}

/**
 * Fetch a snippet by ID and verify it belongs to the authenticated user.
 */
export async function findOwnedSnippetOrThrow(id: string, userId: string): Promise<Snippet> {
  const existing = await prisma.snippet.findUnique({ where: { id } });

  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "Snippet not found");
  }
  if (existing.userId !== userId) {
    throw new AppError(403, "FORBIDDEN", "You do not own this snippet");
  }

  return existing;
}

function buildListWhere(userId: string, query: ListSnippetsQuery): Prisma.SnippetWhereInput {
  const keyword = query.q?.trim();
  const langFilter = query.lang?.trim().toLowerCase();
  const tagFilter = query.tag?.trim().toLowerCase();

  const where: Prisma.SnippetWhereInput = { userId };

  if (langFilter) {
    where.language = langFilter;
  }

  if (tagFilter) {
    where.tags = { has: tagFilter };
  }

  if (query.collectionId === "uncategorized") {
    where.collectionId = null;
  } else if (query.collectionId) {
    where.collectionId = query.collectionId;
  }

  if (keyword) {
    where.OR = [
      { title: { contains: keyword, mode: "insensitive" } },
      { content: { contains: keyword, mode: "insensitive" } },
      { notes: { contains: keyword, mode: "insensitive" } },
      // PostgreSQL String[] supports exact element matching (`has`), so match normalized lowercase tags.
      { tags: { has: keyword.toLowerCase() } },
    ];
  }

  return where;
}

function paginateRows(
  rows: Snippet[],
  limit: number
): {
  items: SerializedSnippet[];
  nextCursor: string | null;
  hasMore: boolean;
} {
  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore && pageRows.length > 0 ? pageRows[pageRows.length - 1].id : null;

  return {
    items: pageRows.map(serializeSnippet),
    nextCursor,
    hasMore,
  };
}

/**
 * Query a paginated, pinned-first page of snippets directly in PostgreSQL.
 * Supports deterministic cursor pagination (`cursor`) alongside offset (`page`) fallback.
 */
export async function listSnippets(
  userId: string,
  query: ListSnippetsQuery
): Promise<SnippetListResult> {
  const where = buildListWhere(userId, query);
  const orderBy: Prisma.SnippetOrderByWithRelationInput[] = [
    { isPinned: "desc" },
    { updatedAt: "desc" },
    { id: "desc" },
  ];

  if (query.cursor) {
    const [cursorRow, rows, total] = await prisma.$transaction([
      prisma.snippet.findFirst({
        where: { AND: [where, { id: query.cursor }] },
        select: { id: true },
      }),
      prisma.snippet.findMany({
        where,
        orderBy,
        cursor: { id: query.cursor },
        skip: 1,
        take: query.limit + 1,
      }),
      prisma.snippet.count({ where }),
    ]);

    if (!cursorRow) {
      return {
        items: [],
        total,
        page: query.page,
        limit: query.limit,
        nextCursor: null,
        hasMore: false,
      };
    }

    return {
      ...paginateRows(rows, query.limit),
      total,
      page: query.page,
      limit: query.limit,
    };
  }

  const skip = (query.page - 1) * query.limit;

  // Execute data page and total count in one transaction so pagination metadata matches the snapshot.
  const [rows, total] = await prisma.$transaction([
    prisma.snippet.findMany({
      where,
      orderBy,
      skip,
      take: query.limit + 1,
    }),
    prisma.snippet.count({ where }),
  ]);

  return {
    ...paginateRows(rows, query.limit),
    total,
    page: query.page,
    limit: query.limit,
  };
}

/**
 * Fetch a single snippet owned by the authenticated user.
 */
export async function getSnippetById(id: string, userId: string): Promise<SerializedSnippet> {
  const existing = await findOwnedSnippetOrThrow(id, userId);
  return serializeSnippet(existing);
}

/**
 * Create a snippet for the authenticated user using an explicit field allowlist.
 */
export async function createSnippet(
  userId: string,
  data: CreateSnippetInput
): Promise<SerializedSnippet> {
  if (data.collectionId) {
    await findOwnedCollectionOrThrow(data.collectionId, userId);
  }

  const shareId = data.isPublic ? generateShareId() : null;

  try {
    const created = await prisma.snippet.create({
      data: {
        title: data.title.trim(),
        language: data.language.trim().toLowerCase(),
        content: data.content,
        notes: data.notes,
        tags: normalizeTags(data.tags),
        isPublic: data.isPublic,
        isPinned: data.isPinned,
        collectionId: data.collectionId ?? null,
        shareId,
        userId,
      },
    });

    return serializeSnippet(created);
  } catch (err) {
    if (isPrismaForeignKeyError(err)) {
      throw new AppError(404, "NOT_FOUND", "Collection not found");
    }
    throw err;
  }
}

/**
 * Update an owned snippet using an explicit field allowlist while preserving existing shareId.
 */
export async function updateSnippet(
  id: string,
  userId: string,
  data: UpdateSnippetInput
): Promise<SerializedSnippet> {
  const existing = await findOwnedSnippetOrThrow(id, userId);

  if (data.collectionId) {
    await findOwnedCollectionOrThrow(data.collectionId, userId);
  }

  let nextShareId = existing.shareId;
  if (data.isPublic === true && !nextShareId) {
    nextShareId = generateShareId();
  }

  try {
    const updated = await prisma.snippet.update({
      where: { id: existing.id },
      data: {
        ...(data.title !== undefined ? { title: data.title.trim() } : {}),
        ...(data.language !== undefined ? { language: data.language.trim().toLowerCase() } : {}),
        ...(data.content !== undefined ? { content: data.content } : {}),
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
        ...(data.tags !== undefined ? { tags: normalizeTags(data.tags) } : {}),
        ...(data.isPublic !== undefined ? { isPublic: data.isPublic } : {}),
        ...(data.isPinned !== undefined ? { isPinned: data.isPinned } : {}),
        ...(data.collectionId !== undefined ? { collectionId: data.collectionId } : {}),
        shareId: nextShareId,
      },
    });

    return serializeSnippet(updated);
  } catch (err) {
    if (isPrismaForeignKeyError(err)) {
      throw new AppError(404, "NOT_FOUND", "Collection not found");
    }
    throw err;
  }
}

/**
 * Delete an owned snippet after verifying existence and ownership.
 */
export async function deleteSnippet(id: string, userId: string): Promise<void> {
  const existing = await findOwnedSnippetOrThrow(id, userId);
  await prisma.snippet.delete({ where: { id: existing.id } });
}

/**
 * Fetch a publicly shared snippet by its shareId without leaking internal userId or private collectionId.
 */
export async function getPublicSnippetByShareId(shareId: string): Promise<SerializedPublicSnippet> {
  const snippet = await prisma.snippet.findUnique({
    where: { shareId },
    include: { user: { select: { name: true } } },
  });

  if (!snippet || !snippet.isPublic) {
    throw new AppError(404, "NOT_FOUND", "Shared snippet not found");
  }

  const { collectionId: _privateCollectionId, ...publicFields } = serializeSnippet(snippet);

  return {
    ...publicFields,
    authorName: snippet.user.name,
  };
}
