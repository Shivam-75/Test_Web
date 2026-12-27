import express from "express";
import ApiCollection from "../models/ApiCollection.js";
import TestRun from "../models/TestRun.js";
import { authenticate, requireDb } from "../middleware/auth.js";
import { getAuthorizedTarget, getAccessibleProjectIds } from "../utils/access.js";
import { executeApiRequest } from "../services/testRunner.js";

const router = express.Router();
router.use(requireDb, authenticate);

// POST /api/api-tests/execute
router.post("/execute", async (req, res, next) => {
  try {
    const {
      targetId,
      method = "GET",
      path = "/",
      headers = {},
      queryParams = {},
      body = null,
      assertions = [],
    } = req.body;

    if (!targetId) {
      return res.status(400).json({ success: false, message: "targetId is required." });
    }

    const { target, project, error, status } = await getAuthorizedTarget(targetId, req.user);
    if (error) return res.status(status).json({ success: false, message: error });

    if (!target.enabled) {
      return res.status(400).json({ success: false, message: "Target is disabled." });
    }

    const result = await executeApiRequest({
      baseUrl: target.targetUrl,
      path,
      method,
      headers,
      queryParams,
      body,
      assertions,
    });

    const run = await TestRun.create({
      projectId: project._id,
      targetId: target._id,
      userId: req.user._id,
      module: "api_test",
      configuration: { method, path, assertionCount: assertions.length },
      status: "completed",
      startedAt: new Date(),
      completedAt: new Date(),
      durationMs: result.response.durationMs,
      summary: {
        statusCode: result.response.statusCode,
        responseTimeMs: result.response.durationMs,
        bytes: result.response.bytes,
        allAssertionsPassed: result.allAssertionsPassed,
        assertions: result.assertions,
      },
    });

    res.json({ success: true, result, testRunId: run._id });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// GET /api/api-tests/collections
router.get("/collections", async (req, res, next) => {
  try {
    const projectIds = await getAccessibleProjectIds(req.user);
    const collections = await ApiCollection.find({ projectId: { $in: projectIds } })
      .populate("projectId", "name")
      .populate("targetId", "label targetUrl")
      .sort({ updatedAt: -1 });

    res.json({ success: true, collections });
  } catch (err) {
    next(err);
  }
});

// POST /api/api-tests/collections
router.post("/collections", async (req, res, next) => {
  try {
    const { targetId, name, environment = "staging", requests = [], variables = {} } = req.body;
    if (!targetId || !name) {
      return res.status(400).json({
        success: false,
        message: "targetId and collection name are required.",
      });
    }

    const { target, project, error, status } = await getAuthorizedTarget(targetId, req.user);
    if (error) return res.status(status).json({ success: false, message: error });

    const collection = await ApiCollection.create({
      projectId: project._id,
      targetId: target._id,
      userId: req.user._id,
      name: String(name).trim(),
      environment,
      variables,
      requests,
    });

    res.status(201).json({ success: true, collection });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/api-tests/collections/:id
router.delete("/collections/:id", async (req, res, next) => {
  try {
    const col = await ApiCollection.findById(req.params.id);
    if (!col) return res.status(404).json({ success: false, message: "Collection not found." });
    const projectIds = (await getAccessibleProjectIds(req.user)).map(String);
    if (!projectIds.includes(col.projectId.toString())) {
      return res.status(403).json({ success: false, message: "Access denied." });
    }
    await ApiCollection.findByIdAndDelete(col._id);
    res.json({ success: true, message: "Collection deleted." });
  } catch (err) {
    next(err);
  }
});

export default router;
