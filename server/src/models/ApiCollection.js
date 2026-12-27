import mongoose from "mongoose";

const assertionSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["status_equals", "response_time_lt", "header_exists", "body_contains", "json_path_equals"],
      required: true,
    },
    target: { type: String, default: "" },
    expected: { type: String, required: true },
  },
  { _id: false }
);

const savedRequestSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    method: { type: String, enum: ["GET", "POST", "PUT", "PATCH", "DELETE"], default: "GET" },
    path: { type: String, default: "/" },
    headers: { type: mongoose.Schema.Types.Mixed, default: {} },
    queryParams: { type: mongoose.Schema.Types.Mixed, default: {} },
    body: { type: String, default: "" },
    assertions: { type: [assertionSchema], default: [] },
  },
  { _id: true }
);

const apiCollectionSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
      index: true,
    },
    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Target",
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    environment: {
      type: String,
      enum: ["development", "staging", "production"],
      default: "staging",
    },
    variables: { type: mongoose.Schema.Types.Mixed, default: {} },
    requests: { type: [savedRequestSchema], default: [] },
  },
  { timestamps: true }
);

export default mongoose.model("ApiCollection", apiCollectionSchema);
