import mongoose from "mongoose";

const globalConfigSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, default: "default" },
    maxVirtualUsers: { type: Number, default: 25, min: 1, max: 100 },
    maxLoadDurationSec: { type: Number, default: 60, min: 5, max: 300 },
    maxConcurrentRunsPerUser: { type: Number, default: 3, min: 1, max: 20 },
    requireTargetVerificationForActive: { type: Boolean, default: true },
    featureFlags: {
      loadTesting: { type: Boolean, default: true },
      securityScanning: { type: Boolean, default: true },
      apiTesting: { type: Boolean, default: true },
    },
  },
  { timestamps: true }
);

export default mongoose.model("GlobalConfig", globalConfigSchema);
