import { Schema, model, models, type InferSchemaType, Types } from "mongoose";

const ConnectedAppSchema = new Schema(
  {
    companyId: { type: Types.ObjectId, ref: "Company", required: true, index: true },
    appName: { type: String, required: true },
    purpose: { type: String, default: "" },
    routingMode: { type: String, enum: ["local", "cloud"], default: "cloud" },
    aiCanEdit: { type: Boolean, default: false },
    connected: { type: Boolean, default: false },
    appAccountMode: {
      type: String,
      enum: ["existing", "create_requested", "skipped"],
      default: "skipped",
    },
    status: {
      type: String,
      enum: ["disconnected", "connected", "setup_requested"],
      default: "disconnected",
    },
  },
  { timestamps: { createdAt: "createdAt", updatedAt: false } }
);

export type ConnectedAppDoc = InferSchemaType<typeof ConnectedAppSchema> & { _id: string };
export const ConnectedApp = models.ConnectedApp || model("ConnectedApp", ConnectedAppSchema);
