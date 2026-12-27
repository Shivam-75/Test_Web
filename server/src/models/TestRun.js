import mongoose from "mongoose";

const testRunSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      default: null,
      index: true,
    },
    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Target",
      default: null,
      index: true,
    },
    targetUrl: {
      type: String,
      default: "",
      trim: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    module: {
      type: String,
      enum: [
        "http_check",
        "ssl_check",
        "security_scan",
        "load_test",
        "api_test",
      ],
      required: true,
      index: true,
    },
    configuration: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    status: {
      type: String,
      enum: ["queued", "running", "completed", "failed", "cancelled", "timed_out"],
      default: "queued",
      index: true,
    },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    durationMs: { type: Number, default: 0 },
    summary: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    errorSummary: {
      type: String,
      default: null,
    },
    workerJobId: {
      type: String,
      default: null,
    },
    authorizationConfirmed: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

export default mongoose.model("TestRun", testRunSchema);
