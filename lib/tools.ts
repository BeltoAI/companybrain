import type Anthropic from "@anthropic-ai/sdk";
import { dbConnect } from "@/lib/mongodb";
import { DocumentModel } from "@/models/Document";
import { Integration } from "@/models/Integration";
import * as gmail from "@/lib/integrations/gmail";
import * as hs from "@/lib/integrations/hubspot";
import * as gh from "@/lib/integrations/github";
import * as lin from "@/lib/integrations/linear";
import * as nt from "@/lib/integrations/notion";
import * as sp from "@/lib/integrations/stripe";

export interface ToolCtx {
  companyId: string;
  userId: string;
}

// ---------------- READ TOOLS ----------------

export const READ_TOOL_DEFS: Anthropic.Tool[] = [
  {
    name: "list_connected_integrations",
    description: "Which third-party integrations the company has connected. Call first if unsure.",
    input_schema: { type: "object", properties: {} },
  },

  // Gmail
  {
    name: "list_recent_emails",
    description: "List recent emails from connected Gmail. Returns id, from, subject, date, snippet.",
    input_schema: {
      type: "object",
      properties: {
        limit: { type: "number" },
        query: { type: "string", description: "Optional Gmail search query like 'is:unread newer_than:7d'" },
      },
    },
  },
  {
    name: "get_email",
    description: "Get the full body of a specific email by id.",
    input_schema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
  },

  // HubSpot
  {
    name: "list_hubspot_contacts",
    description: "List HubSpot contacts.",
    input_schema: { type: "object", properties: { limit: { type: "number" } } },
  },
  {
    name: "find_hubspot_contact",
    description: "Find a HubSpot contact by email.",
    input_schema: { type: "object", properties: { email: { type: "string" } }, required: ["email"] },
  },

  // Docs
  {
    name: "list_company_docs",
    description: "List uploaded company documents.",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "search_company_docs",
    description: "Semantic search over locally-indexed company documents. Returns top relevant chunks.",
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string" },
        limit: { type: "number" },
      },
      required: ["query"],
    },
  },

  // GitHub
  {
    name: "list_github_repos",
    description: "List the user's GitHub repos.",
    input_schema: { type: "object", properties: { limit: { type: "number" } } },
  },
  {
    name: "list_github_issues",
    description: "List issues in a GitHub repo. repo format: 'owner/name'.",
    input_schema: {
      type: "object",
      properties: {
        repo: { type: "string" },
        state: { type: "string", enum: ["open", "closed", "all"] },
        limit: { type: "number" },
      },
      required: ["repo"],
    },
  },

  // Linear
  {
    name: "list_linear_teams",
    description: "List Linear teams (use the 'key' field when creating issues).",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "list_linear_issues",
    description: "List recent Linear issues. Optionally scope to a team.",
    input_schema: {
      type: "object",
      properties: {
        teamKey: { type: "string" },
        limit: { type: "number" },
      },
    },
  },

  // Notion
  {
    name: "search_notion",
    description: "Search Notion pages and databases that this integration has access to.",
    input_schema: {
      type: "object",
      properties: { query: { type: "string" }, limit: { type: "number" } },
      required: ["query"],
    },
  },

  // Stripe
  {
    name: "list_stripe_customers",
    description: "List Stripe customers.",
    input_schema: { type: "object", properties: { limit: { type: "number" } } },
  },
  {
    name: "list_stripe_payments",
    description: "List recent Stripe payment intents (most recent first).",
    input_schema: { type: "object", properties: { limit: { type: "number" } } },
  },
];

export async function executeReadTool(name: string, input: any, ctx: ToolCtx): Promise<any> {
  switch (name) {
    case "list_connected_integrations": {
      await dbConnect();
      const ints = await Integration.find({ companyId: ctx.companyId }).lean();
      return ints.map((i: any) => ({
        provider: i.provider,
        account: i.accountEmail || i.accountLabel,
      }));
    }
    case "list_recent_emails":
      return await gmail.listRecentEmails(ctx.companyId, { limit: input?.limit, query: input?.query });
    case "get_email":
      return await gmail.getEmail(ctx.companyId, input.id);
    case "list_hubspot_contacts":
      return await hs.listContacts(ctx.companyId, { limit: input?.limit });
    case "find_hubspot_contact":
      return await hs.findContactByEmail(ctx.companyId, input.email);
    case "list_company_docs": {
      await dbConnect();
      const docs = await DocumentModel.find({ companyId: ctx.companyId }).lean();
      return docs.map((d: any) => ({ id: String(d._id), name: d.name, type: d.type }));
    }
    case "search_company_docs": {
      const { searchDocs } = await import("@/lib/docs");
      return await searchDocs({ companyId: ctx.companyId, query: input.query, limit: input.limit });
    }
    case "list_github_repos":
      return await gh.listRepos(ctx.companyId, { limit: input?.limit });
    case "list_github_issues":
      return await gh.listIssues(ctx.companyId, input);
    case "list_linear_teams":
      return await lin.listTeams(ctx.companyId);
    case "list_linear_issues":
      return await lin.listIssues(ctx.companyId, input);
    case "search_notion":
      return await nt.search(ctx.companyId, input);
    case "list_stripe_customers":
      return await sp.listCustomers(ctx.companyId, { limit: input?.limit });
    case "list_stripe_payments":
      return await sp.listRecentPayments(ctx.companyId, { limit: input?.limit });
    default:
      throw new Error(`Unknown read tool: ${name}`);
  }
}

// ---------------- WRITE ACTIONS ----------------

export type WriteAction = {
  title: string;
  tool: string;
  input: any;
  app: string;
  requiresApproval: boolean;
};

export async function executeWriteAction(
  action: WriteAction,
  ctx: ToolCtx
): Promise<{ ok: boolean; result?: any; error?: string }> {
  try {
    switch (action.tool) {
      case "create_hubspot_contact":
        return { ok: true, result: await hs.createContact(ctx.companyId, action.input) };
      case "add_hubspot_note":
        return { ok: true, result: await hs.addNote(ctx.companyId, action.input) };
      case "send_email":
        return { ok: true, result: await gmail.sendEmail(ctx.companyId, action.input) };
      case "create_github_issue":
        return { ok: true, result: await gh.createIssue(ctx.companyId, action.input) };
      case "comment_on_github_issue":
        return { ok: true, result: await gh.commentOnIssue(ctx.companyId, action.input) };
      case "create_linear_issue":
        return { ok: true, result: await lin.createIssue(ctx.companyId, action.input) };
      case "create_notion_page":
        return { ok: true, result: await nt.createPage(ctx.companyId, action.input) };
      case "create_stripe_payment_link":
        return { ok: true, result: await sp.createPaymentLink(ctx.companyId, action.input) };
      default:
        return { ok: false, error: `Unknown write tool: ${action.tool}` };
    }
  } catch (e: any) {
    return { ok: false, error: String(e?.message ?? e) };
  }
}
