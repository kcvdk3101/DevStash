import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import {
  collectionIdParamsSchema,
  createCollectionSchema,
  updateCollectionSchema,
} from "../schemas/collections.js";
import {
  createCollection,
  deleteCollection,
  listCollections,
  updateCollection,
} from "../services/collections.js";

export const collectionsRouter = Router();

collectionsRouter.use(requireAuth);

collectionsRouter.get("/", async (req, res, next) => {
  try {
    const items = await listCollections(req.user!.userId);
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

collectionsRouter.post("/", async (req, res, next) => {
  try {
    const data = createCollectionSchema.parse(req.body);
    const collection = await createCollection(req.user!.userId, data);
    res.status(201).json({ collection });
  } catch (err) {
    next(err);
  }
});

collectionsRouter.patch("/:id", async (req, res, next) => {
  try {
    const { id } = collectionIdParamsSchema.parse(req.params);
    const data = updateCollectionSchema.parse(req.body);
    const collection = await updateCollection(id, req.user!.userId, data);
    res.json({ collection });
  } catch (err) {
    next(err);
  }
});

collectionsRouter.delete("/:id", async (req, res, next) => {
  try {
    const { id } = collectionIdParamsSchema.parse(req.params);
    await deleteCollection(id, req.user!.userId);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
