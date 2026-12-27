import express from "express";
import Collection from "../models/Collection.js";
import SavedRequest from "../models/SavedRequest.js";
import { authenticate, requireDb } from "../middleware/auth.js";

const router = express.Router();
router.use(requireDb, authenticate);

// GET /api/collections
router.get("/", async (req, res, next) => {
  try {
    const collections = await Collection.find({ userId: req.user._id }).sort({ createdAt: -1 }).lean();
    const requests = await SavedRequest.find({ userId: req.user._id }).sort({ createdAt: -1 }).lean();

    const byCol = new Map();
    for (const r of requests) {
      const key = String(r.collectionId);
      if (!byCol.has(key)) byCol.set(key, []);
      byCol.get(key).push(r);
    }

    const enriched = collections.map((c) => ({
      ...c,
      requests: byCol.get(String(c._id)) || [],
    }));

    res.json({ success: true, collections: enriched });
  } catch (err) {
    next(err);
  }
});

// POST /api/collections
router.post("/", async (req, res, next) => {
  try {
    const { name, description = "" } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, message: "Collection name is required." });
    }
    const collection = await Collection.create({
      userId: req.user._id,
      name: String(name).trim(),
      description: String(description).trim(),
      folders: [],
    });
    res.status(201).json({ success: true, collection });
  } catch (err) {
    next(err);
  }
});

// GET /api/collections/:id
router.get("/:id", async (req, res, next) => {
  try {
    const collection = await Collection.findOne({ _id: req.params.id, userId: req.user._id });
    if (!collection) return res.status(404).json({ success: false, message: "Collection not found." });
    const requests = await SavedRequest.find({ userId: req.user._id, collectionId: collection._id });
    res.json({ success: true, collection, requests });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/collections/:id
router.patch("/:id", async (req, res, next) => {
  try {
    const { name, description } = req.body;
    const collection = await Collection.findOne({ _id: req.params.id, userId: req.user._id });
    if (!collection) return res.status(404).json({ success: false, message: "Collection not found." });
    if (name !== undefined && String(name).trim()) collection.name = String(name).trim();
    if (description !== undefined) collection.description = String(description).trim();
    await collection.save();
    res.json({ success: true, collection });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/collections/:id
router.delete("/:id", async (req, res, next) => {
  try {
    const collection = await Collection.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!collection) return res.status(404).json({ success: false, message: "Collection not found." });
    await SavedRequest.deleteMany({ userId: req.user._id, collectionId: collection._id });
    res.json({ success: true, message: "Collection deleted." });
  } catch (err) {
    next(err);
  }
});

// POST /api/collections/:id/folders
router.post("/:id/folders", async (req, res, next) => {
  try {
    const { name } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, message: "Folder name is required." });
    }
    const collection = await Collection.findOne({ _id: req.params.id, userId: req.user._id });
    if (!collection) return res.status(404).json({ success: false, message: "Collection not found." });
    collection.folders.push({ name: String(name).trim() });
    await collection.save();
    res.status(201).json({ success: true, collection });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/collections/:id/folders/:folderId
router.delete("/:id/folders/:folderId", async (req, res, next) => {
  try {
    const collection = await Collection.findOne({ _id: req.params.id, userId: req.user._id });
    if (!collection) return res.status(404).json({ success: false, message: "Collection not found." });
    collection.folders = collection.folders.filter((f) => String(f._id) !== req.params.folderId);
    await collection.save();
    await SavedRequest.updateMany(
      { userId: req.user._id, collectionId: collection._id, folderId: req.params.folderId },
      { $set: { folderId: null } }
    );
    res.json({ success: true, collection });
  } catch (err) {
    next(err);
  }
});

export default router;
