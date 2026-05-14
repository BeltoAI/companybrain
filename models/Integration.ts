import { Schema, model, models, type InferSchemaType, Types } from "mongoose";

const IntegrationSchema = new Schema(
  {
    companyId: { type: Types.ObjectId, ref: "Company", required: true, index: true },
    provider: {
      type: String,
      enum: ["gmail", "hubspot", "github", "linear", "notion", "stripe"],
      required: true,
    },

    // HubSpot OAuth: stores the access token + refresh token (encrypted)
    accessToken: { type: String, default: "" },
    refreshToken: { type: String, default: "" },
    expiresAt: { type: Date, default: null },

    // Gmail IMAP: encrypted creds
    imapHost: { type: String, default: "imap.gmail.com" },
    imapPort: { type: Number, default: 993 },
    imapUser: { type: String, default: "" }, // email address
    imapPassword: { type: String, default: "" }, // app password, encrypted

    accountEmail: { type: String, default: "" },
    accountLabel: { type: String, default: "" },
  },
  { timestamps: true }
);

IntegrationSchema.index({ companyId: 1, provider: 1 }, { unique: true });

export type IntegrationDoc = InferSchemaType<typeof IntegrationSchema> & { _id: string };
export const Integration = models.Integration || model("Integration", IntegrationSchema);
