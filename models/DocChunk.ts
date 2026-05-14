import { Schema, model, models, type InferSchemaType, Types } from "mongoose";

const DocChunkSchema = new Schema(
  {
    companyId: { type: Types.ObjectId, ref: "Company", required: true, index: true },
    documentId: { type: Types.ObjectId, ref: "Document", required: true, index: true },
    documentName: { type: String, default: "" },
    text: { type: String, required: true },
    position: { type: Number, default: 0 },
    embedding: { type: [Number], default: [] },
  },
  { timestamps: { createdAt: "createdAt", updatedAt: false } }
);

export type DocChunkDoc = InferSchemaType<typeof DocChunkSchema> & { _id: string };
export const DocChunk = models.DocChunk || model("DocChunk", DocChunkSchema);
