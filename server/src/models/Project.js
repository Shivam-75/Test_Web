import mongoose from "mongoose";

const memberSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    role: { type: String, enum: ["owner", "editor", "viewer"], default: "viewer" },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const projectSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      default: "",
      maxlength: 1000,
    },
    environment: {
      type: String,
      enum: ["development", "staging", "production"],
      default: "staging",
    },
    status: {
      type: String,
      enum: ["active", "archived"],
      default: "active",
    },
    members: {
      type: [memberSchema],
      default: [],
    },
    limits: {
      maxVirtualUsers: { type: Number, default: 10, min: 1, max: 50 },
      maxDurationSec: { type: Number, default: 30, min: 5, max: 120 },
      maxRequestsPerMin: { type: Number, default: 120, min: 10, max: 600 },
    },
  },
  { timestamps: true }
);

export default mongoose.model("Project", projectSchema);
