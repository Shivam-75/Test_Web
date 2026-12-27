import express from "express";
import cluster from "cluster";
import os from "os";
import { config } from "dotenv";
import compression from "compression";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";

import Db, { isDbConnected } from "./src/database/Db.js";
import { notFoundHandler, errorHandler } from "./src/middleware/errorHandler.js";

import authRoutes from "./src/routes/auth.routes.js";
import testRunRoutes from "./src/routes/testRun.routes.js";
import reportRoutes from "./src/routes/report.routes.js";
import apiTestRoutes from "./src/routes/apiTest.routes.js";
import adminRoutes from "./src/routes/admin.routes.js";
import notificationRoutes from "./src/routes/notification.routes.js";
import collectionRoutes from "./src/routes/collection.routes.js";
import requestRoutes from "./src/routes/request.routes.js";
import environmentRoutes from "./src/routes/environment.routes.js";

config();

const PORT = process.env.PORT || 5001;
const numCPUs = os.cpus().length;
const workerCount = Math.max(1, Number(process.env.CLUSTER_WORKERS) || numCPUs);
const enableCluster = process.env.ENABLE_CLUSTER !== "false";

if (enableCluster && cluster.isPrimary) {
  console.log(
    `🧠 Primary process ${process.pid} started | CPUs: ${numCPUs} | Forking ${workerCount} worker(s)...`
  );

  for (let i = 0; i < workerCount; i++) {
    cluster.fork();
  }

  cluster.on("exit", (worker, code, signal) => {
    console.warn(
      `⚠️  Worker ${worker.process.pid} exited (code: ${code}, signal: ${signal}). Auto-restarting in 1s...`
    );
    setTimeout(() => {
      const replacement = cluster.fork();
      console.log(`🔄 Replacement worker ${replacement.process.pid} started.`);
    }, 1000);
  });
} else {
  // Auto-restart safety net inside worker on fatal errors
  process.on("uncaughtException", (err) => {
    console.error(`💥 [Worker ${process.pid}] Uncaught Exception:`, err.message);
    if (enableCluster) {
      process.exit(1); // Primary will auto-restart this worker
    }
  });

  process.on("unhandledRejection", (reason) => {
    console.error(`💥 [Worker ${process.pid}] Unhandled Rejection:`, reason);
  });

  const app = express();

  // Security headers (also hides X-Powered-By)
  app.use(helmet());
  app.disable("x-powered-by");

  // CORS allowlist: always allow configured origins (trailing slashes stripped), localhost dev, and Vercel previews
  const envOrigins = (process.env.CLIENT_ORIGIN || "")
    .split(",")
    .map((s) => s.trim().replace(/\/+$/, ""))
    .filter(Boolean);

  const allowedOrigins = new Set([
    ...envOrigins,
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "https://test-six-gamma-12.vercel.app",
  ]);

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        const normalized = origin.replace(/\/+$/, "");
        if (allowedOrigins.has(normalized) || normalized.endsWith(".vercel.app")) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization"],
    })
  );

  // Rate limiting
  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { success: false, message: "Too many requests. Please try again later." },
  });

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 40,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { success: false, message: "Too many authentication attempts. Try again later." },
  });

  app.use(compression());
  app.use(express.json({ limit: "25mb" }));
  app.use(express.urlencoded({ extended: true, limit: "25mb" }));
  app.use(cookieParser());
  app.use(morgan("dev"));

  // Health & info endpoints
  app.get("/", (req, res) => {
    res.json({
      success: true,
      name: "WebTest 360 API",
      version: "1.0.0",
      workerPid: process.pid,
      cpuCount: numCPUs,
      database: isDbConnected() ? "connected" : "disconnected",
    });
  });

  app.get("/api/health", (req, res) => {
    res.json({
      success: true,
      status: "ok",
      workerPid: process.pid,
      cpuCount: numCPUs,
      clusterEnabled: enableCluster,
      uptimeSec: Math.floor(process.uptime()),
      database: isDbConnected() ? "connected" : "disconnected",
      timestamp: new Date().toISOString(),
    });
  });

  // API Routes
  app.use("/api/auth", authLimiter, authRoutes);
  app.use("/api", apiLimiter);
  app.use("/api/test-runs", testRunRoutes);
  app.use("/api/reports", reportRoutes);
  app.use("/api/api-tests", apiTestRoutes);
  app.use("/api/admin", adminRoutes);
  app.use("/api/notifications", notificationRoutes);
  app.use("/api/collections", collectionRoutes);
  app.use("/api/requests", requestRoutes);
  app.use("/api/environments", environmentRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  // Render keep-alive: ping /api/health every 5 minutes so free-tier server stays awake
  const keepAliveBase = (process.env.RENDER_EXTERNAL_URL || process.env.BACKEND_URL || "").trim().replace(/\/$/, "");
  const KEEP_ALIVE_MS = 5 * 60 * 1000;
  function startKeepAlive() {
    if (!keepAliveBase) return;
    const pingUrl = `${keepAliveBase}/api/health`;
    setInterval(async () => {
      try {
        const res = await fetch(pingUrl);
        console.log(`💓 Keep-alive ping ${pingUrl} -> ${res.status}`);
      } catch (err) {
        console.warn(`⚠️  Keep-alive ping failed: ${err.message}`);
      }
    }, KEEP_ALIVE_MS);
    console.log(`💓 Keep-alive enabled: pinging ${pingUrl} every 5 minutes.`);
  }

  Db().finally(() => {
    app.listen(PORT, () => {
      console.log(`🚀 [Worker ${process.pid}] WebTest 360 API running at http://localhost:${PORT}`);
      if (!enableCluster || !cluster.worker || cluster.worker.id === 1) {
        startKeepAlive();
      }
    });
  });
}
