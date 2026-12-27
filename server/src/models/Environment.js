import mongoose from "mongoose";

const envVariableSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, trim: true },
    value: { type: String, default: "" },
    enabled: { type: Boolean, default: true },
    secret: { type: Boolean, default: false },
  },
  { _id: false }
);

const environmentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    variables: {
      type: [envVariableSchema],
      default: [],
    },
  },
  { timestamps: true }
);

export default mongoose.model("Environment", environmentSchema);
