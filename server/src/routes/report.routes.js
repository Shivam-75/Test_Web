import express from "express";
import Report from "../models/Report.js";
import TestRun from "../models/TestRun.js";
import { authenticate, requireDb } from "../middleware/auth.js";
import { getAuthorizedProject } from "../utils/access.js";
import { redactObject } from "../utils/redact.js";

const router = express.Router();
router.use(requireDb, authenticate);

function escapeCsv(val) {
  const s = String(val ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function buildCsv(snapshot) {
  const lines = [
    ["Report Title", snapshot.title],
    ["Project", snapshot.projectName],
    ["Target URL", snapshot.targetUrl],
    ["Module", snapshot.module],
    ["Status", snapshot.status],
    ["Generated At", snapshot.generatedAt],
    ["Duration (ms)", snapshot.durationMs],
    [],
    ["Findings Summary"],
    ["Severity", "Title", "Category", "Status", "Evidence (Redacted)", "Remediation"],
  ];

  for (const f of snapshot.findings || []) {
    lines.push([
      f.severity,
      f.title,
      f.category,
      f.status,
      f.evidenceRedacted,
      f.remediation,
    ]);
  }

  lines.push([]);
  lines.push(["Disclaimer", "Automated scans identify potential issues requiring validation. Sensitive headers and secrets are redacted."]);

  return lines.map((row) => row.map(escapeCsv).join(",")).join("\n");
}

function buildHtmlReport(snapshot) {
  const findingsRows = (snapshot.findings || [])
    .map(
      (f) => `
      <tr>
        <td style="text-transform:uppercase;font-weight:700;color:#b91c1c">${f.severity}</td>
        <td>${f.title}</td>
        <td>${f.category}</td>
        <td><code>${f.evidenceRedacted || ""}</code></td>
        <td>${f.remediation || ""}</td>
      </tr>`
    )
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${snapshot.title}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; background: #fef2f2; margin: 0; padding: 32px; }
    .sheet { max-width: 960px; margin: 0 auto; background: #fff; border: 1px solid #fecaca; border-radius: 12px; padding: 32px; }
    h1 { color: #b91c1c; margin: 0 0 8px; }
    .meta { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; background: #fee2e2; padding: 16px; border-radius: 8px; margin: 20px 0; font-size: 14px; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 13px; }
    th, td { border: 1px solid #fecaca; padding: 10px; text-align: left; vertical-align: top; }
    th { background: #fee2e2; }
    pre { background: #f8fafc; border: 1px solid #e2e8f0; padding: 12px; border-radius: 8px; overflow-x: auto; font-size: 12px; }
    .footer { margin-top: 24px; font-size: 12px; color: #475569; }
    @media print { body { background: #fff; padding: 0; } .sheet { border: none; } }
  </style>
</head>
<body>
  <div class="sheet">
    <h1>WebTest 360 — Assessment Report</h1>
    <p>${snapshot.title}</p>
    <div class="meta">
      <div><strong>Project:</strong> ${snapshot.projectName}</div>
      <div><strong>Target:</strong> ${snapshot.targetUrl}</div>
      <div><strong>Module:</strong> ${snapshot.module}</div>
      <div><strong>Status:</strong> ${snapshot.status}</div>
      <div><strong>Duration:</strong> ${snapshot.durationMs} ms</div>
      <div><strong>Generated:</strong> ${snapshot.generatedAt}</div>
    </div>
    <h2>Metrics & Summary</h2>
    <pre>${JSON.stringify(snapshot.summary, null, 2)}</pre>
    <h2>Findings (${(snapshot.findings || []).length})</h2>
    ${
      findingsRows
        ? `<table><thead><tr><th>Severity</th><th>Title</th><th>Category</th><th>Evidence (Redacted)</th><th>Remediation</th></tr></thead><tbody>${findingsRows}</tbody></table>`
        : `<p>No findings recorded for this test run.</p>`
    }
    <p class="footer">All secrets, cookies, and authorization headers are redacted. Automated results highlight potential issues requiring manual validation.</p>
  </div>
</body>
</html>`;
}

// GET /api/reports
router.get("/", async (req, res, next) => {
  try {
    const filter = req.user.role === "admin" ? {} : { createdBy: req.user._id };
    const reports = await Report.find(filter)
      .populate("testRunId", "module status targetUrl createdAt")
      .sort({ createdAt: -1 })
      .limit(100);

    res.json({ success: true, reports });
  } catch (err) {
    next(err);
  }
});

// POST /api/reports/generate/:runId  (also mounted via /api/test-runs/:runId/reports)
router.post("/generate/:runId", async (req, res, next) => {
  try {
    const format = ["csv", "json", "html"].includes(req.body?.format)
      ? req.body.format
      : "csv";

    const run = await TestRun.findById(req.params.runId);
    if (!run) {
      return res.status(404).json({ success: false, message: "Test run not found." });
    }
    if (req.user.role !== "admin" && run.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: "Access denied." });
    }

    const issues = Array.isArray(run.summary?.issues) ? run.summary.issues : [];

    const snapshot = redactObject({
      title: `${run.module.replace("_", " ").toUpperCase()} — ${run.targetUrl || "Target"}`,
      projectName: "Direct Run",
      targetUrl: run.targetUrl || "",
      module: run.module,
      status: run.status,
      durationMs: run.durationMs || 0,
      generatedAt: new Date().toISOString(),
      configuration: run.configuration || {},
      summary: run.summary || {},
      findings: issues.map((f) => ({
        title: f.title,
        severity: f.severity,
        category: f.category,
        status: "detected",
        evidenceRedacted: f.evidenceRedacted,
        remediation: f.remediation,
      })),
    });

    const report = await Report.create({
      projectId: run.projectId || null,
      testRunId: run._id,
      createdBy: req.user._id,
      title: snapshot.title,
      format,
      storageKey: `report-${run._id}-${Date.now()}.${format}`,
      snapshotRedacted: snapshot,
    });

    res.status(201).json({ success: true, report });
  } catch (err) {
    next(err);
  }
});

// GET /api/reports/:reportId
router.get("/:reportId", async (req, res, next) => {
  try {
    const report = await Report.findById(req.params.reportId);
    if (!report) {
      return res.status(404).json({ success: false, message: "Report not found." });
    }
    if (req.user.role !== "admin" && report.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: "Access denied." });
    }

    res.json({ success: true, report });
  } catch (err) {
    next(err);
  }
});

// GET /api/reports/:reportId/download
router.get("/:reportId/download", async (req, res, next) => {
  try {
    const report = await Report.findById(req.params.reportId);
    if (!report) {
      return res.status(404).json({ success: false, message: "Report not found." });
    }
    if (req.user.role !== "admin" && report.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: "Access denied." });
    }

    const fmt = req.query.format || report.format;
    const baseName = `webtest360-report-${report._id}`;

    if (fmt === "csv") {
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${baseName}.csv"`);
      return res.send(buildCsv(report.snapshotRedacted));
    }

    if (fmt === "html") {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${baseName}.html"`);
      return res.send(buildHtmlReport(report.snapshotRedacted));
    }

    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${baseName}.json"`);
    res.send(JSON.stringify(report.snapshotRedacted, null, 2));
  } catch (err) {
    next(err);
  }
});

export default router;
