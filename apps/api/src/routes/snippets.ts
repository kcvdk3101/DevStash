import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import {
  createSnippetSchema,
  listQuerySchema,
  shareIdParamsSchema,
  snippetIdParamsSchema,
  updateSnippetSchema,
} from "../schemas/snippets.js";
import {
  createSnippet,
  deleteSnippet,
  getPublicSnippetByShareId,
  getSnippetById,
  listSnippets,
  updateSnippet,
} from "../services/snippets.js";

export const snippetsRouter = Router();
export const publicSnippetsRouter = Router();

snippetsRouter.use(requireAuth);

snippetsRouter.get("/", async (req, res, next) => {
  try {
    const query = listQuerySchema.parse(req.query);
    const result = await listSnippets(req.user!.userId, query);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

snippetsRouter.get("/:id", async (req, res, next) => {
  try {
    const { id } = snippetIdParamsSchema.parse(req.params);
    const snippet = await getSnippetById(id, req.user!.userId);
    res.json({ snippet });
  } catch (err) {
    next(err);
  }
});

snippetsRouter.post("/", async (req, res, next) => {
  try {
    const data = createSnippetSchema.parse(req.body);
    const snippet = await createSnippet(req.user!.userId, data);
    res.status(201).json({ snippet });
  } catch (err) {
    next(err);
  }
});

snippetsRouter.patch("/:id", async (req, res, next) => {
  try {
    const { id } = snippetIdParamsSchema.parse(req.params);
    const data = updateSnippetSchema.parse(req.body);
    const snippet = await updateSnippet(id, req.user!.userId, data);
    res.json({ snippet });
  } catch (err) {
    next(err);
  }
});

snippetsRouter.delete("/:id", async (req, res, next) => {
  try {
    const { id } = snippetIdParamsSchema.parse(req.params);
    await deleteSnippet(id, req.user!.userId);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

publicSnippetsRouter.get("/:shareId", async (req, res, next) => {
  try {
    const { shareId } = shareIdParamsSchema.parse(req.params);
    const snippet = await getPublicSnippetByShareId(shareId);
    res.json({ snippet });
  } catch (err) {
    next(err);
  }
});
