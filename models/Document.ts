import { Schema, model, models, type InferSchemaType, Types } from "mongoose";

const DocumentSchema = new Schema(
  {
    companyId: { type: Types.ObjectId, ref: "Company", required: true, index: true },
    uploadedBy: { type: Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true },
    type: { type: String, default: "" },
    fileUrl: { type: String, default: "" },
    routingMode: { type: String, enum: ["local", "cloud"], default: "local" },
    status: { type: String, enum: ["uploaded", "needs_review"], default: "uploaded" },
  },
  { timestamps: { createdAt: "createdAt", updatedAt: false } }
);

export type DocumentDoc = InferSchemaType<typeof DocumentSchema> & { _id: string };
export const DocumentModel = models.Document || model("Document", DocumentSchema);
