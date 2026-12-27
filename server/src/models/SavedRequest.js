import mongoose from "mongoose";

const kvSchema = new mongoose.Schema(
  {
    key: { type: String, default: "" },
    value: { type: String, default: "" },
    enabled: { type: Boolean, default: true },
  },
  { _id: false }
);

const savedRequestSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    collectionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Collection",
      required: true,
      index: true,
    },
    folderId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    method: {
      type: String,
      enum: ["GET", "POST", "PUT", "PATCH", "DELETE"],
      default: "GET",
    },
    url: {
      type: String,
      required: true,
      trim: true,
    },
    params: {
      type: [kvSchema],
      default: [],
    },
    headers: {
      type: [kvSchema],
      default: [],
    },
    auth: {
      type: {
        type: String,
        enum: ["none", "bearer", "basic", "apikey"],
        default: "none",
      },
      config: {
        type: mongoose.Schema.Types.Mixed,
        default: {},
      },
    },
    body: {
      mode: {
        type: String,
        enum: ["none", "json", "raw", "urlencoded", "form-data"],
        default: "none",
      },
      content: {
        type: String,
        default: "",
      },
    },
    assertions: {
      type: [
        {
          type: { type: String, default: "status_equals" },
          target: { type: String, default: "" },
          expected: { type: String, default: "" },
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
);

export default mongoose.model("SavedRequest", savedRequestSchema);
