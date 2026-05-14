import { Schema, model, models, type InferSchemaType, Types } from "mongoose";

const ApprovalSchema = new Schema(
  {
    companyId: { type: Types.ObjectId, ref: "Company", required: true, index: true },
    userId: { type: Types.ObjectId, ref: "User", required: true },
    chatId: { type: Types.ObjectId, ref: "Chat", required: true },
    actions: { type: Schema.Types.Mixed, default: [] },
    results: { type: Schema.Types.Mixed, default: [] },
    status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },
    approvedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: "createdAt", updatedAt: false } }
);

export type ApprovalDoc = InferSchemaType<typeof ApprovalSchema> & { _id: string };
export const Approval = models.Approval || model("Approval", ApprovalSchema);
