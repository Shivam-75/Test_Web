import mongoose from "mongoose";

const targetSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
      index: true,
    },
    label: {
      type: String,
      trim: true,
      maxlength: 100,
      default: "",
    },
    targetUrl: {
      type: String,
      required: true,
      trim: true,
    },
    hostname: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    targetType: {
      type: String,
      enum: ["website", "api"],
      default: "website",
    },
    verificationMethod: {
      type: String,
      enum: ["dns_txt", "file_upload", "admin_approval"],
      default: "dns_txt",
    },
    verificationToken: {
      type: String,
      required: true,
    },
    verificationStatus: {
      type: String,
      enum: ["pending", "verified", "failed", "revoked"],
      default: "pending",
    },
    authorizationEvidence: {
      type: String,
      default: "",
      maxlength: 500,
    },
    approvedScope: {
      allowedPaths: { type: [String], default: ["/"] },
      allowSubdomains: { type: Boolean, default: false },
    },
    testPolicy: {
      allowPassiveChecks: { type: Boolean, default: true },
      allowActiveSecurity: { type: Boolean, default: false },
      allowLoadTesting: { type: Boolean, default: false },
      maxVirtualUsers: { type: Number, default: 10, min: 1, max: 25 },
      maxDurationSec: { type: Number, default: 20, min: 5, max: 60 },
    },
    enabled: {
      type: Boolean,
      default: true,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

export default mongoose.model("Target", targetSchema);
