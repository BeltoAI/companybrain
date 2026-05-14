import { z } from "zod";

export const signupSchema = z.object({
  name: z.string().min(1).max(80),
  email: z.string().email().max(160),
  password: z.string().min(8).max(128),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const companyDetailsSchema = z.object({
  name: z.string().min(1).max(120),
  description: z.string().min(1).max(2000),
  customers: z.string().min(1).max(2000),
  firstJob: z.string().min(1).max(2000),
});

export const incorporationSchema = z.object({
  status: z.enum(["yes", "not_yet", "skip"]),
});

export const appUpdateSchema = z.object({
  appName: z.enum(["HubSpot", "Slack", "Company Docs"]),
  mode: z.enum(["existing", "create_requested"]),
});

export const chatPromptSchema = z.object({
  prompt: z.string().min(1).max(4000),
  agent: z.enum(["auto", "openai", "claude", "local"]).optional(),
});

export const approvalDecisionSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
});
