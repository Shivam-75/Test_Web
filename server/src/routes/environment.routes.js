import express from "express";
import Environment from "../models/Environment.js";
import { authenticate, requireDb } from "../middleware/auth.js";

const router = express.Router();
router.use(requireDb, authenticate);

// GET /api/environments
router.get("/", async (req, res, next) => {
  try {
    const environments = await Environment.find({ userId: req.user._id }).sort({ createdAt: 1 });
    res.json({ success: true, environments });
  } catch (err) {
    next(err);
  }
});

// POST /api/environments
router.post("/", async (req, res, next) => {
  try {
    const { name, variables = [] } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, message: "Environment name is required." });
    }
    const env = await Environment.create({
      userId: req.user._id,
      name: String(name).trim(),
      variables: Array.isArray(variables) ? variables : [],
    });
    res.status(201).json({ success: true, environment: env });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/environments/:id
router.patch("/:id", async (req, res, next) => {
  try {
    const env = await Environment.findOne({ _id: req.params.id, userId: req.user._id });
    if (!env) return res.status(404).json({ success: false, message: "Environment not found." });
    if (req.body.name !== undefined && String(req.body.name).trim()) {
      env.name = String(req.body.name).trim();
    }
    if (Array.isArray(req.body.variables)) {
      env.variables = req.body.variables.filter((v) => v && v.key && String(v.key).trim());
    }
    await env.save();
    res.json({ success: true, environment: env });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/environments/:id
router.delete("/:id", async (req, res, next) => {
  try {
    const deleted = await Environment.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!deleted) return res.status(404).json({ success: false, message: "Environment not found." });
    res.json({ success: true, message: "Environment deleted." });
  } catch (err) {
    next(err);
  }
});

export default router;
