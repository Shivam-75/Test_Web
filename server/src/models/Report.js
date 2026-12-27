import mongoose from "mongoose";

const reportSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      default: null,
      index: true,
    },
    testRunId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TestRun",
      required: true,
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    title: {
      type: String,
      required: true,
    },
    format: {
      type: String,
      enum: ["csv", "json", "html"],
      default: "csv",
    },
    storageKey: {
      type: String,
      default: "",
    },
    snapshotRedacted: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

export default mongoose.model("Report", reportSchema);
