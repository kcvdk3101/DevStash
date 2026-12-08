# Example: thin route + service + integration test

Pattern mirrors `apps/api/src/routes/snippets.ts`. Names (`Note`) are illustrative.

## Schema (`apps/api/src/schemas/notes.ts`)
```ts
import { z } from "zod";

export const noteIdParamsSchema = z.object({
  id: z.string().trim().min(1).max(64).regex(/^[a-zA-Z0-9_-]+$/, "Invalid note id"),
});

export const updateNoteSchema = z.object({
  title: z.string().min(1).max(160).optional(),
});
```

## Service + serializer (`apps/api/src/services/notes.ts`)
```ts
import { AppError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import { noteIdParamsSchema } from "../schemas/notes.js";

function serializeNote(row: { id: string; title: string; updatedAt: Date }) {
  return {
    id: row.id,
    title: row.title,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function findOwnedNoteOrThrow(rawParams: unknown, userId: string) {
  const { id } = noteIdParamsSchema.parse(rawParams);
  const note = await prisma.note.findUnique({ where: { id } });
  if (!note) throw new AppError(404, "NOT_FOUND", "Note not found");
  if (note.userId !== userId) throw new AppError(403, "FORBIDDEN", "You do not own this note");
  return note;
}

export async function updateOwnedNote(rawParams: unknown, userId: string, data: { title?: string }) {
  const existing = await findOwnedNoteOrThrow(rawParams, userId);
  const updated = await prisma.note.update({
    where: { id: existing.id },
    data: { ...(data.title !== undefined ? { title: data.title.trim() } : {}) },
  });
  return serializeNote(updated);
}
```

## Thin route (`apps/api/src/routes/notes.ts`)
```ts
import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { updateNoteSchema } from "../schemas/notes.js";
import { updateOwnedNote } from "../services/notes.js";

export const notesRouter = Router();
notesRouter.use(requireAuth);

notesRouter.patch("/:id", async (req, res, next) => {
  try {
    const data = updateNoteSchema.parse(req.body);
    const note = await updateOwnedNote(req.params, req.user!.userId, data);
    res.json({ note });
  } catch (err) {
    next(err);
  }
});
```

## Integration test (`apps/api/tests/notes.test.ts`)
```ts
it("PATCH /api/notes/:id enforces auth, validation, and ownership", async () => {
  const anon = await request(app).patch("/api/notes/abc").send({ title: "x" });
  expect(anon.status).toBe(401);

  const alice = request.agent(app);
  await alice.post("/api/auth/register").send({ email: "a@x.com", name: "A", password: "supersecret1" });
  const bad = await alice.patch("/api/notes/abc").send({ title: "" });
  expect(bad.status).toBe(400);
  expect(bad.body.error.code).toBe("VALIDATION_ERROR");

  const missing = await alice.patch("/api/notes/does_not_exist").send({ title: "ok" });
  expect(missing.status).toBe(404);
  // Create a note as alice, then PATCH as bob and expect 403 FORBIDDEN.
});
```
