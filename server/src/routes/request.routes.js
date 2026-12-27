import express from "express";
import SavedRequest from "../models/SavedRequest.js";
import Collection from "../models/Collection.js";
import { authenticate, requireDb } from "../middleware/auth.js";
import { safeHttpRequest } from "../utils/httpClient.js";
import { redactString, redactObject } from "../utils/redact.js";

const router = express.Router();
router.use(requireDb, authenticate);

const ALLOWED_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE"]);

function getJsonPath(obj, pathStr) {
  if (!pathStr || typeof obj !== "object" || obj === null) return undefined;
  return pathStr
    .replace(/^\$\.?/, "")
    .split(".")
    .reduce((acc, key) => (acc && acc[key] !== undefined ? acc[key] : undefined), obj);
}

// POST /api/requests/send — SSRF-safe outbound HTTP request proxy (PRD Section 11 & 13)
router.post("/send", async (req, res) => {
  const {
    requestName = "Untitled Request",
    method = "GET",
    url: rawUrl,
    params = [],
    headers = [],
    auth = { type: "none", config: {} },
    body = { mode: "none", content: "" },
    assertions = [],
  } = req.body || {};

  const upperMethod = String(method).toUpperCase();
  if (!ALLOWED_METHODS.has(upperMethod)) {
    return res.status(400).json({
      success: false,
      message: `Unsupported HTTP method: ${method}`,
    });
  }

  if (!rawUrl || !String(rawUrl).trim()) {
    return res.status(400).json({
      success: false,
      message: "Request URL is required.",
    });
  }

  let targetUrlObj;
  try {
    targetUrlObj = new URL(String(rawUrl).trim());
  } catch {
    return res.status(400).json({
      success: false,
      message: "Invalid URL format. Include http:// or https://",
    });
  }

  // Append enabled query parameters
  if (Array.isArray(params)) {
    for (const p of params) {
      if (p && p.enabled !== false && p.key && String(p.key).trim()) {
        targetUrlObj.searchParams.set(String(p.key).trim(), String(p.value ?? ""));
      }
    }
  }

  // Build headers
  const headerMap = {};
  if (Array.isArray(headers)) {
    for (const h of headers) {
      if (h && h.enabled !== false && h.key && String(h.key).trim()) {
        headerMap[String(h.key).trim()] = String(h.value ?? "");
      }
    }
  }

  // Apply authentication helpers
  if (auth?.type === "bearer" && auth.config?.token) {
    headerMap["Authorization"] = `Bearer ${String(auth.config.token).trim()}`;
  } else if (auth?.type === "basic") {
    const user = auth.config?.username || "";
    const pass = auth.config?.password || "";
    if (user || pass) {
      const encoded = Buffer.from(`${user}:${pass}`).toString("base64");
      headerMap["Authorization"] = `Basic ${encoded}`;
    } else if (auth.config?.raw) {
      const encoded = Buffer.from(String(auth.config.raw)).toString("base64");
      headerMap["Authorization"] = `Basic ${encoded}`;
    }
  } else if (auth?.type === "apikey" && auth.config?.key && auth.config?.value) {
    if (auth.config?.addTo === "query") {
      targetUrlObj.searchParams.set(String(auth.config.key).trim(), String(auth.config.value));
    } else {
      headerMap[String(auth.config.key).trim()] = String(auth.config.value);
    }
  }

  // Build body payload
  let bodyPayload = null;
  const bodyMode = body?.mode || "none";
  if (!["GET", "HEAD"].includes(upperMethod) && bodyMode !== "none") {
    const content = typeof body?.content === "string" ? body.content : "";
    if (bodyMode === "json") {
      if (content.trim()) {
        try {
          JSON.parse(content);
        } catch {
          return res.status(400).json({
            success: false,
            message: "Invalid JSON in request body.",
          });
        }
        bodyPayload = content;
        if (!Object.keys(headerMap).some((k) => k.toLowerCase() === "content-type")) {
          headerMap["Content-Type"] = "application/json";
        }
      }
    } else if (bodyMode === "urlencoded") {
      bodyPayload = content;
      if (!Object.keys(headerMap).some((k) => k.toLowerCase() === "content-type")) {
        headerMap["Content-Type"] = "application/x-www-form-urlencoded";
      }
    } else if (bodyMode === "raw") {
      bodyPayload = content;
      if (!Object.keys(headerMap).some((k) => k.toLowerCase() === "content-type")) {
        headerMap["Content-Type"] = "text/plain";
      }
    } else if (bodyMode === "form-data") {
      const fields = Array.isArray(body?.formData) ? body.formData : [];
      const boundary = `----WebTest360Boundary${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`;
      const chunks = [];

      for (const field of fields) {
        if (!field || field.enabled === false || !field.key || !String(field.key).trim()) continue;
        const fieldName = String(field.key).replace(/"/g, "");

        if (field.type === "file" && field.dataBase64) {
          const fileName = String(field.fileName || "upload.bin").replace(/"/g, "");
          const mimeType = String(field.mimeType || "application/octet-stream");
          const base64Data = String(field.dataBase64).includes(",")
            ? String(field.dataBase64).split(",")[1]
            : String(field.dataBase64);
          const fileBuffer = Buffer.from(base64Data, "base64");

          chunks.push(
            Buffer.from(
              `--${boundary}\r\nContent-Disposition: form-data; name="${fieldName}"; filename="${fileName}"\r\nContent-Type: ${mimeType}\r\n\r\n`
            )
          );
          chunks.push(fileBuffer);
          chunks.push(Buffer.from("\r\n"));
        } else {
          chunks.push(
            Buffer.from(
              `--${boundary}\r\nContent-Disposition: form-data; name="${fieldName}"\r\n\r\n${String(field.value ?? "")}\r\n`
            )
          );
        }
      }

      chunks.push(Buffer.from(`--${boundary}--\r\n`));
      bodyPayload = Buffer.concat(chunks);

      // Remove any stale Content-Type header so multipart boundary matches
      for (const k of Object.keys(headerMap)) {
        if (k.toLowerCase() === "content-type") delete headerMap[k];
      }
      headerMap["Content-Type"] = `multipart/form-data; boundary=${boundary}`;
    }
  }

  const finalUrl = targetUrlObj.toString();

  try {
    const response = await safeHttpRequest(finalUrl, {
      method: upperMethod,
      headers: headerMap,
      body: bodyPayload,
      timeoutMs: 15000,
      followRedirects: true,
    });

    let parsedJson = null;
    try {
      parsedJson = JSON.parse(response.body);
    } catch {
      parsedJson = null;
    }

    const assertionResults = (Array.isArray(assertions) ? assertions : [])
      .filter((a) => a && a.expected !== undefined && String(a.expected).trim() !== "")
      .map((a) => {
        let passed = false;
        let actual = "";
        if (a.type === "status_equals") {
          actual = String(response.statusCode);
          passed = actual === String(a.expected).trim();
        } else if (a.type === "response_time_lt") {
          actual = `${response.durationMs}ms`;
          passed = response.durationMs < Number(a.expected);
        } else if (a.type === "header_exists") {
          const val = response.headers[String(a.target || a.expected).toLowerCase()];
          actual = val ? "present" : "missing";
          passed = Boolean(val);
        } else if (a.type === "body_contains") {
          passed = response.body.includes(String(a.expected));
          actual = passed ? "matched" : "not found";
        } else if (a.type === "json_path_equals") {
          const found = getJsonPath(parsedJson, a.target);
          actual = found === undefined ? "undefined" : String(found);
          passed = actual === String(a.expected);
        }
        return { ...a, passed, actual };
      });

    return res.json({
      success: true,
      result: {
        request: {
          method: upperMethod,
          url: finalUrl,
          headersRedacted: redactObject(headerMap),
        },
        response: {
          statusCode: response.statusCode,
          statusMessage: response.statusMessage,
          durationMs: response.durationMs,
          bytes: response.bytes,
          truncated: response.truncated,
          headersRedacted: response.headersRedacted,
          body: redactString(response.body.slice(0, 100000)),
          isJson: parsedJson !== null,
        },
        assertions: assertionResults,
        allAssertionsPassed: assertionResults.every((r) => r.passed),
      },
    });
  } catch (err) {
    return res.status(400).json({
      success: false,
      message: err.message || "Outbound request failed.",
    });
  }
});

// POST /api/requests/bulk-csv — Test an authorized endpoint with CSV rows & detect 429 rate limiting
router.post("/bulk-csv", async (req, res) => {
  const {
    url: rawUrl,
    method = "POST",
    headers = {},
    rows = [],
    delayMs = 50,
  } = req.body || {};

  const upperMethod = String(method).toUpperCase();
  if (!["POST", "PUT", "PATCH", "GET"].includes(upperMethod)) {
    return res.status(400).json({ success: false, message: `Unsupported method: ${method}` });
  }
  if (!rawUrl || !String(rawUrl).trim()) {
    return res.status(400).json({ success: false, message: "Target URL is required." });
  }
  if (!Array.isArray(rows) || rows.length === 0) {
    return res.status(400).json({ success: false, message: "Please upload a CSV with at least 1 row." });
  }

  const safeRows = rows.slice(0, 200);
  const pauseMs = Math.max(0, Math.min(5000, Number(delayMs) || 0));
  const results = [];
  let succeeded = 0;
  let failed = 0;
  let rateLimitedCount = 0;
  let first429At = null;

  for (let i = 0; i < safeRows.length; i++) {
    const row = safeRows[i];
    try {
      const reqHeaders = {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(headers && typeof headers === "object" ? headers : {}),
      };

      const resp = await safeHttpRequest(String(rawUrl).trim(), {
        method: upperMethod,
        headers: reqHeaders,
        body: upperMethod === "GET" ? null : JSON.stringify(row),
        timeoutMs: 10000,
        followRedirects: true,
      });

      const is429 = resp.statusCode === 429;
      if (is429) {
        rateLimitedCount += 1;
        if (first429At === null) first429At = i + 1;
      } else if (resp.statusCode >= 200 && resp.statusCode < 300) {
        succeeded += 1;
      } else {
        failed += 1;
      }

      results.push({
        index: i + 1,
        data: redactObject(row),
        statusCode: resp.statusCode,
        statusText: resp.statusMessage,
        durationMs: resp.durationMs,
        rateLimited: is429,
        snippet: redactString(String(resp.body || "").slice(0, 180)),
      });
    } catch (err) {
      failed += 1;
      results.push({
        index: i + 1,
        data: redactObject(row),
        statusCode: 0,
        statusText: "Error",
        durationMs: 0,
        rateLimited: false,
        snippet: err.message,
      });
    }

    if (pauseMs > 0 && i < safeRows.length - 1) {
      await new Promise((r) => setTimeout(r, pauseMs));
    }
  }

  return res.json({
    success: true,
    summary: {
      total: safeRows.length,
      succeeded,
      failed,
      rateLimitedCount,
      rateLimitDetected: rateLimitedCount > 0,
      first429At,
    },
    results,
  });
});

// GET /api/requests
router.get("/", async (req, res, next) => {
  try {
    const filter = { userId: req.user._id };
    if (req.query.collectionId) filter.collectionId = req.query.collectionId;
    const requests = await SavedRequest.find(filter).sort({ updatedAt: -1 });
    res.json({ success: true, requests });
  } catch (err) {
    next(err);
  }
});

// POST /api/requests
router.post("/", async (req, res, next) => {
  try {
    const {
      collectionId,
      folderId = null,
      name,
      method = "GET",
      url,
      params = [],
      headers = [],
      auth = { type: "none", config: {} },
      body = { mode: "none", content: "" },
      assertions = [],
    } = req.body;

    if (!collectionId || !name || !url) {
      return res.status(400).json({
        success: false,
        message: "collectionId, name, and url are required.",
      });
    }

    const col = await Collection.findOne({ _id: collectionId, userId: req.user._id });
    if (!col) return res.status(404).json({ success: false, message: "Collection not found." });

    const saved = await SavedRequest.create({
      userId: req.user._id,
      collectionId: col._id,
      folderId: folderId || null,
      name: String(name).trim(),
      method: ALLOWED_METHODS.has(String(method).toUpperCase()) ? String(method).toUpperCase() : "GET",
      url: String(url).trim(),
      params,
      headers,
      auth: { type: auth?.type || "none", config: redactObject(auth?.config || {}) },
      body,
      assertions,
    });

    res.status(201).json({ success: true, request: saved });
  } catch (err) {
    next(err);
  }
});

// GET /api/requests/:id
router.get("/:id", async (req, res, next) => {
  try {
    const saved = await SavedRequest.findOne({ _id: req.params.id, userId: req.user._id });
    if (!saved) return res.status(404).json({ success: false, message: "Saved request not found." });
    res.json({ success: true, request: saved });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/requests/:id
router.patch("/:id", async (req, res, next) => {
  try {
    const saved = await SavedRequest.findOne({ _id: req.params.id, userId: req.user._id });
    if (!saved) return res.status(404).json({ success: false, message: "Saved request not found." });

    const fields = ["name", "method", "url", "params", "headers", "body", "assertions", "folderId", "collectionId"];
    for (const f of fields) {
      if (req.body[f] !== undefined) saved[f] = req.body[f];
    }
    if (req.body.auth !== undefined) {
      saved.auth = {
        type: req.body.auth?.type || "none",
        config: redactObject(req.body.auth?.config || {}),
      };
    }

    await saved.save();
    res.json({ success: true, request: saved });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/requests/:id
router.delete("/:id", async (req, res, next) => {
  try {
    const deleted = await SavedRequest.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!deleted) return res.status(404).json({ success: false, message: "Saved request not found." });
    res.json({ success: true, message: "Request deleted." });
  } catch (err) {
    next(err);
  }
});

export default router;
