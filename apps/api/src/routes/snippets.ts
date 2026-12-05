import crypto from "node:crypto";
import { Router } from "express";
import { AppError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";
import {
  createSnippetSchema,
  listQuerySchema,
  snippetIdParamsSchema,
  updateSnippetSchema,
} from "../schemas/snippets.js";

export const snippetsRouter = Router();
export const publicSnippetsRouter = Router();

function parseTags(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((t): t is string => typeof t === "string") : [];
  } catch {
    return [];
  }
}

function serializeSnippet(row: {
  id: string;
  title: string;
  language: string;
  content: string;
  notes: string;
  tags: string;
  isPublic: boolean;
  isPinned: boolean;
  shareId: string | null;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: row.id,
    title: row.title,
    language: row.language,
    content: row.content,
    notes: row.notes,
    tags: parseTags(row.tags),
    isPublic: row.isPublic,
    isPinned: row.isPinned,
    shareId: row.shareId,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function generateShareId(): string {
  return crypto.randomBytes(5).toString("hex");
}

async function findOwnedSnippetOrThrow(rawParams: unknown, userId: string) {
  const { id } = snippetIdParamsSchema.parse(rawParams);
  const existing = await prisma.snippet.findUnique({ where: { id } });

  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "Snippet not found");
  }
  if (existing.userId !== userId) {
    throw new AppError(403, "FORBIDDEN", "You do not own this snippet");
  }

  return existing;
}

snippetsRouter.use(requireAuth);

snippetsRouter.get("/", async (req, res, next) => {
  try {
    const { q, lang, tag, page, limit } = listQuerySchema.parse(req.query);
    const userId = req.user!.userId;

    const allRows = await prisma.snippet.findMany({
      where: {
        userId,
        ...(lang ? { language: lang } : {}),
      },
      orderBy: [{ isPinned: "desc" }, { updatedAt: "desc" }],
    });

    const keyword = q?.trim().toLowerCase();
    const tagFilter = tag?.trim().toLowerCase();

    const filtered = allRows.filter((row) => {
      const tags = parseTags(row.tags);
      if (tagFilter && !tags.some((t) => t.toLowerCase() === tagFilter)) {
        return false;
      }
      if (keyword) {
        const haystack = `${row.title}\n${row.content}\n${row.notes}\n${tags.join(" ")}`.toLowerCase();
        return haystack.includes(keyword);
      }
      return true;
    });

    const total = filtered.length;
    const start = (page - 1) * limit;
    const items = filtered.slice(start, start + limit).map(serializeSnippet);

    res.json({ items, total, page, limit });
  } catch (err) {
    next(err);
  }
});

snippetsRouter.get("/:id", async (req, res, next) => {
  try {
    const existing = await findOwnedSnippetOrThrow(req.params, req.user!.userId);
    res.json({ snippet: serializeSnippet(existing) });
  } catch (err) {
    next(err);
  }
});

snippetsRouter.post("/", async (req, res, next) => {
  try {
    const data = createSnippetSchema.parse(req.body);
    const shareId = data.isPublic ? generateShareId() : null;

    const created = await prisma.snippet.create({
      data: {
        title: data.title.trim(),
        language: data.language.trim().toLowerCase(),
        content: data.content,
        notes: data.notes,
        tags: JSON.stringify(data.tags.map((t) => t.trim().toLowerCase())),
        isPublic: data.isPublic,
        isPinned: data.isPinned,
        shareId,
        userId: req.user!.userId,
      },
    });

    res.status(201).json({ snippet: serializeSnippet(created) });
  } catch (err) {
    next(err);
  }
});

snippetsRouter.patch("/:id", async (req, res, next) => {
  try {
    const data = updateSnippetSchema.parse(req.body);
    const existing = await findOwnedSnippetOrThrow(req.params, req.user!.userId);

    let nextShareId = existing.shareId;
    if (data.isPublic === true && !nextShareId) {
      nextShareId = generateShareId();
    }

    const updated = await prisma.snippet.update({
      where: { id: existing.id },
      data: {
        ...(data.title !== undefined ? { title: data.title.trim() } : {}),
        ...(data.language !== undefined ? { language: data.language.trim().toLowerCase() } : {}),
        ...(data.content !== undefined ? { content: data.content } : {}),
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
        ...(data.tags !== undefined
          ? { tags: JSON.stringify(data.tags.map((t) => t.trim().toLowerCase())) }
          : {}),
        ...(data.isPublic !== undefined ? { isPublic: data.isPublic } : {}),
        ...(data.isPinned !== undefined ? { isPinned: data.isPinned } : {}),
        shareId: nextShareId,
      },
    });

    res.json({ snippet: serializeSnippet(updated) });
  } catch (err) {
    next(err);
  }
});

snippetsRouter.delete("/:id", async (req, res, next) => {
  try {
    const existing = await findOwnedSnippetOrThrow(req.params, req.user!.userId);

    await prisma.snippet.delete({ where: { id: existing.id } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

publicSnippetsRouter.get("/:shareId", async (req, res, next) => {
  try {
    const snippet = await prisma.snippet.findUnique({
      where: { shareId: req.params.shareId },
      include: { user: { select: { name: true } } },
    });

    if (!snippet || !snippet.isPublic) {
      throw new AppError(404, "NOT_FOUND", "Shared snippet not found");
    }

    res.json({
      snippet: {
        ...serializeSnippet(snippet),
        authorName: snippet.user.name,
      },
    });
  } catch (err) {
    next(err);
  }
});
