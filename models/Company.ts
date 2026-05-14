import { Schema, model, models, type InferSchemaType, Types } from "mongoose";

const CompanySchema = new Schema(
  {
    name: { type: String, default: "" },
    ownerId: { type: Types.ObjectId, ref: "User", required: true, index: true },
    description: { type: String, default: "" },
    customers: { type: String, default: "" },
    firstJob: { type: String, default: "Set up my sales workflow and draft a launch post." },
    incorporationStatus: { type: String, enum: ["yes", "not_yet", "skip", ""], default: "" },
    onboardingStep: {
      type: String,
      enum: ["details", "incorporation", "apps", "done"],
      default: "details",
    },
  },
  { timestamps: { createdAt: "createdAt", updatedAt: false } }
);

export type CompanyDoc = InferSchemaType<typeof CompanySchema> & { _id: string };
export const Company = models.Company || model("Company", CompanySchema);
