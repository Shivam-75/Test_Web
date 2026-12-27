import express from "express";
import TestRun from "../models/TestRun.js";
import Notification from "../models/Notification.js";
import { authenticate, requireDb } from "../middleware/auth.js";
import { normalizeAndValidateUrl } from "../utils/ssrf.js";
import {
  runHttpCheck,
  runSslCheck,
  runSecurityScan,
  runLoadTest,
  registerRunController,
  cancelRunController,
  clearRunController,
} from "../services/testRunner.js";

const router = express.Router();
router.use(requireDb, authenticate);

const SUPPORTED_MODULES = new Set(["http_check", "ssl_check", "security_scan", "load_test"]);

async function executeRunInBackground(run, targetUrl, config) {
  const controller = new AbortController();
  registerRunController(run._id, controller);

  run.status = "running";
  run.startedAt = new Date();
  await run.save();

  const startMs = Date.now();
  try {
    let result;
    switch (run.module) {
      case "http_check":
        result = await runHttpCheck(targetUrl);
        break;
      case "ssl_check":
        result = await runSslCheck(targetUrl);
        break;
      case "security_scan":
        result = await runSecurityScan(targetUrl);
        break;
      case "load_test":
        result = await runLoadTest(targetUrl, config, controller.signal);
        break;
      default:
        throw new Error(`Unsupported test module: ${run.module}`);
    }

    const freshRun = await TestRun.findById(run._id);
    if (!freshRun || freshRun.status === "cancelled") {
      return;
    }

    freshRun.status = controller.signal.aborted ? "cancelled" : "completed";
    freshRun.completedAt = new Date();
    freshRun.durationMs = Date.now() - startMs;
    freshRun.summary = {
      ...(result.summary || {}),
      issues: result.findings || [],
    };
    await freshRun.save();

    await Notification.create({
      userId: run.userId,
      type: "test_completed",
      title: `Test Completed: ${run.module.replace("_", " ").toUpperCase()}`,
      message: `${targetUrl} finished cleanly.`,
      link: `/results/${run._id}`,
    });
  } catch (err) {
    const freshRun = await TestRun.findById(run._id);
    if (freshRun && freshRun.status !== "cancelled") {
      freshRun.status = "failed";
      freshRun.completedAt = new Date();
      freshRun.durationMs = Date.now() - startMs;
      freshRun.errorSummary = err.message || "Execution failed";
      await freshRun.save();

      await Notification.create({
        userId: run.userId,
        type: "test_failed",
        title: `Test Failed: ${run.module.replace("_", " ").toUpperCase()}`,
        message: `${targetUrl}: ${err.message}`,
        link: `/results/${run._id}`,
      });
    }
  } finally {
    clearRunController(run._id);
  }
}

// GET /api/test-runs
router.get("/", async (req, res, next) => {
  try {
    const filter = req.user.role === "admin" ? {} : { userId: req.user._id };
    if (req.query.module) filter.module = req.query.module;
    if (req.query.status) filter.status = req.query.status;

    const testRuns = await TestRun.find(filter)
      .sort({ createdAt: -1 })
      .limit(100);

    res.json({ success: true, testRuns });
  } catch (err) {
    next(err);
  }
});

// POST /api/test-runs — Direct URL execution (no separate Project/Target required)
router.post("/", async (req, res, next) => {
  try {
    const {
      targetUrl: rawUrl,
      module,
      configuration = {},
      authorizationConfirmed = true,
    } = req.body;

    if (!rawUrl || !module) {
      return res.status(400).json({
        success: false,
        message: "Target URL and test module are required.",
      });
    }

    if (!SUPPORTED_MODULES.has(module)) {
      return res.status(400).json({
        success: false,
        message: `Unsupported test module: ${module}`,
      });
    }

    let parsedUrl;
    try {
      parsedUrl = normalizeAndValidateUrl(rawUrl);
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }

    const cleanUrl = parsedUrl.toString();

    const safeConfig = {
      ...configuration,
      virtualUsers: Math.max(1, Number(configuration.virtualUsers) || 5),
      durationSec: Math.max(1, Number(configuration.durationSec) || 10),
    };

    const run = await TestRun.create({
      userId: req.user._id,
      targetUrl: cleanUrl,
      module,
      configuration: safeConfig,
      status: "queued",
      authorizationConfirmed: Boolean(authorizationConfirmed),
      workerJobId: `local-${Date.now()}`,
    });

    setImmediate(() => {
      executeRunInBackground(run, cleanUrl, safeConfig);
    });

    res.status(202).json({
      success: true,
      testRun: run,
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/test-runs (bulk delete selected or all for user)
router.delete("/", async (req, res, next) => {
  try {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter(Boolean) : [];
    const ownerFilter = req.user.role === "admin" ? {} : { userId: req.user._id };

    if (ids.length > 0) {
      await TestRun.deleteMany({ ...ownerFilter, _id: { $in: ids } });
      return res.json({ success: true, message: `${ids.length} test run(s) deleted.` });
    }

    await TestRun.deleteMany(ownerFilter);
    res.json({ success: true, message: "All test runs deleted." });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/test-runs/:runId
router.delete("/:runId", async (req, res, next) => {
  try {
    const run = await TestRun.findById(req.params.runId);
    if (!run) {
      return res.status(404).json({ success: false, message: "Test run not found." });
    }
    if (req.user.role !== "admin" && run.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: "Access denied." });
    }
    await TestRun.findByIdAndDelete(run._id);
    res.json({ success: true, message: "Test run deleted." });
  } catch (err) {
    next(err);
  }
});

// GET /api/test-runs/:runId
router.get("/:runId", async (req, res, next) => {
  try {
    const run = await TestRun.findById(req.params.runId);
    if (!run) {
      return res.status(404).json({ success: false, message: "Test run not found." });
    }
    if (req.user.role !== "admin" && run.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: "Access denied." });
    }

    res.json({ success: true, testRun: run });
  } catch (err) {
    next(err);
  }
});

// POST /api/test-runs/:runId/reports
router.post("/:runId/reports", (req, res) => {
  res.redirect(307, `/api/reports/generate/${req.params.runId}`);
});

// POST /api/test-runs/:runId/cancel
router.post("/:runId/cancel", async (req, res, next) => {
  try {
    const run = await TestRun.findById(req.params.runId);
    if (!run) {
      return res.status(404).json({ success: false, message: "Test run not found." });
    }
    if (req.user.role !== "admin" && run.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: "Access denied." });
    }

    if (!["queued", "running"].includes(run.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel a run in "${run.status}" state.`,
      });
    }

    cancelRunController(run._id);
    run.status = "cancelled";
    run.completedAt = new Date();
    run.errorSummary = "Cancelled by user (emergency stop).";
    await run.save();

    res.json({ success: true, message: "Test run cancelled.", testRun: run });
  } catch (err) {
    next(err);
  }
});

export default router;
