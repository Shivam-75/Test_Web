import express from "express";
import User from "../models/User.js";
import TestRun from "../models/TestRun.js";
import Collection from "../models/Collection.js";
import { authenticate, requireDb, requireRole } from "../middleware/auth.js";

const router = express.Router();
router.use(requireDb, authenticate, requireRole("admin"));

// GET /api/admin/overview?page=1&limit=30
router.get("/overview", async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30));
    const skip = (page - 1) * limit;

    const [totalUsers, users, collectionsCount, totalRuns, activeRuns] = await Promise.all([
      User.countDocuments(),
      User.find().select("-passwordHash").sort({ createdAt: -1 }).skip(skip).limit(limit),
      Collection.countDocuments(),
      TestRun.countDocuments(),
      TestRun.countDocuments({ status: { $in: ["queued", "running"] } }),
    ]);

    const totalPages = Math.max(1, Math.ceil(totalUsers / limit));

    res.json({
      success: true,
      stats: {
        usersCount: totalUsers,
        collectionsCount,
        totalRuns,
        activeRuns,
        workerHealth: "healthy",
        uptimeSec: Math.floor(process.uptime()),
      },
      pagination: {
        page,
        limit,
        totalUsers,
        totalPages,
      },
      users,
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/users/:userId
router.patch("/users/:userId", async (req, res, next) => {
  try {
    const { role, isActive } = req.body;
    const user = await User.findById(req.params.userId).select("-passwordHash");
    if (!user) return res.status(404).json({ success: false, message: "User not found." });

    if (role && ["user", "project_owner", "team_member", "admin"].includes(role)) {
      user.role = role;
    }
    if (isActive !== undefined) {
      user.isActive = Boolean(isActive);
    }
    await user.save();

    res.json({ success: true, user });
  } catch (err) {
    next(err);
  }
});

export default router;
