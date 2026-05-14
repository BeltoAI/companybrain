import { Schema, model, models, type InferSchemaType, Types } from "mongoose";

const AuditLogSchema = new Schema(
  {
    companyId: { type: Types.ObjectId, ref: "Company", required: true, index: true },
    userId: { type: Types.ObjectId, ref: "User", required: true },
    eventType: { type: String, required: true },
    message: { type: String, default: "" },
    appName: { type: String, default: "" },
    routingMode: { type: String, enum: ["local", "cloud", ""], default: "" },
    status: { type: String, default: "" },
  },
  { timestamps: { createdAt: "createdAt", updatedAt: false } }
);

export type AuditLogDoc = InferSchemaType<typeof AuditLogSchema> & { _id: string };
export const AuditLog = models.AuditLog || model("AuditLog", AuditLogSchema);
