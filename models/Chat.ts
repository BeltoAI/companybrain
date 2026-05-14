import { Schema, model, models, type InferSchemaType, Types } from "mongoose";

const MessageSchema = new Schema(
  {
    role: { type: String, enum: ["user", "assistant"], required: true },
    content: { type: String, required: true },
    plan: { type: Schema.Types.Mixed, default: null },
    approvalId: { type: Types.ObjectId, ref: "Approval", default: null },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const ChatSchema = new Schema(
  {
    companyId: { type: Types.ObjectId, ref: "Company", required: true, index: true },
    userId: { type: Types.ObjectId, ref: "User", required: true },
    messages: { type: [MessageSchema], default: [] },
  },
  { timestamps: true }
);

export type ChatDoc = InferSchemaType<typeof ChatSchema> & { _id: string };
export const Chat = models.Chat || model("Chat", ChatSchema);
