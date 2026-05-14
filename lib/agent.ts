import Anthropic from "@anthropic-ai/sdk";
import { READ_TOOL_DEFS, executeReadTool, type ToolCtx, type WriteAction } from "./tools";

export interface ActionPlan {
  summary: string;
  sourcesUsed: string[];
  routing: { source: string; mode: "Local" | "Cloud" }[];
  actions: WriteAction[];
  requiresApproval: boolean;
  done?: boolean;
}

const MAX_AGENT_ITERATIONS = 12;

function systemPrompt(company: {
  name?: string;
  description?: string;
  customers?: string;
  firstJob?: string;
}) {
  return `You are Belto Company Brain. Keep responses short.

You help a founder prepare work across their company tools. You NEVER make changes directly — you propose actions and the founder approves them.

Company context:
- Name: ${company.name || "n/a"}
- What they do: ${company.description || "n/a"}
- Their customers: ${company.customers || "n/a"}
- First job: ${company.firstJob || "n/a"}

You have READ tools to investigate the company's state. Use them freely before proposing:
- list_connected_integrations — which integrations are live
- list_recent_emails / get_email — Gmail
- list_hubspot_contacts / find_hubspot_contact — HubSpot
- list_company_docs / search_company_docs — local documents (semantic search)
- list_github_repos / list_github_issues — GitHub
- list_linear_teams / list_linear_issues — Linear
- search_notion — Notion
- list_stripe_customers / list_stripe_payments — Stripe
- web_search — public web

After investigating, your FINAL response MUST be ONLY a single JSON object with this exact schema:

{
  "summary": "One-line status describing progress and next step.",
  "sourcesUsed": ["array of sources you actually used, e.g. 'Gmail', 'HubSpot', 'Company Docs', 'Web'"],
  "routing": [
    {"source": "Company Docs", "mode": "Local"},
    {"source": "HubSpot", "mode": "Cloud"},
    {"source": "Gmail", "mode": "Cloud"},
    {"source": "Web", "mode": "Cloud"}
  ],
  "actions": [
    {
      "title": "Human-readable action title",
      "tool": "create_hubspot_contact" | "add_hubspot_note" | "send_email" | "create_github_issue" | "comment_on_github_issue" | "create_linear_issue" | "create_notion_page" | "create_stripe_payment_link",
      "input": { /* tool-specific input */ },
      "app": "HubSpot" | "Gmail" | "GitHub" | "Linear" | "Notion" | "Stripe",
      "requiresApproval": true
    }
  ],
  "requiresApproval": true,
  "done": false
}

WRITE tool schemas (you propose, do not call):
- create_hubspot_contact: { email, firstName?, lastName?, company?, phone? }
- add_hubspot_note: { contactEmail, body }
- send_email: { to, subject, body, cc?, bcc? }
- create_github_issue: { repo: "owner/name", title, body?, labels? }
- comment_on_github_issue: { repo: "owner/name", number, body }
- create_linear_issue: { teamKey, title, description? }  -- use list_linear_teams first to get the right teamKey
- create_notion_page: { parentPageId, title, content? }  -- parent page must be shared with the integration
- create_stripe_payment_link: { productName, amount, currency?, description? }  -- amount is in CENTS (e.g. 4900 for $49.00)

Rules:
- All actions require approval (requiresApproval=true).
- For pure question-and-answer requests (no action needed), set actions=[] and put the FULL answer in "summary" (any length, multi-line OK). Still output JSON, no prose outside it.
- send_email: plain text, no HTML. Warm and short unless asked. Sign with founder's first name.
- Never propose an action whose integration isn't connected. Use list_connected_integrations to check.
- Ground every action in real data: real emails, real prospects from web_search, real doc content, real Linear/GitHub/Notion state.
- For multi-step goals, propose a BATCH per turn (3–8 actions). User approves, you'll be invoked again.
- Set "done": true ONLY when the goal is fully met OR you're genuinely blocked. With done=true, actions should be empty.
- Output ONLY JSON. No prose. No markdown fences.`;
}

interface RunOpts {
  prompt: string;
  ctx: ToolCtx;
  company: {
    name?: string;
    description?: string;
    customers?: string;
    firstJob?: string;
  };
  priorMessages?: Anthropic.MessageParam[];
  enableWebSearch?: boolean;
}

export async function runPlanningAgent({
  prompt,
  ctx,
  company,
  priorMessages,
  enableWebSearch = true,
}: RunOpts): Promise<ActionPlan> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not set");

  const client = new Anthropic({ apiKey });
  const system = systemPrompt(company);

  const messages: Anthropic.MessageParam[] = priorMessages
    ? [...priorMessages, { role: "user", content: prompt }]
    : [{ role: "user", content: prompt }];

  const tools: any[] = [...READ_TOOL_DEFS];
  if (enableWebSearch) {
    tools.push({
      type: "web_search_20250305",
      name: "web_search",
      max_uses: 5,
    });
  }

  for (let i = 0; i < MAX_AGENT_ITERATIONS; i++) {
    const response = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 4096,
      system,
      tools,
      messages,
    });

    if (response.stop_reason === "tool_use") {
      const blocks = response.content;
      const toolResults: Anthropic.ToolResultBlockParam[] = [];

      for (const b of blocks) {
        if (b.type !== "tool_use") continue;
        // Server tools (web_search) are handled by Anthropic; skip
        // We only execute our own client tools (matching names in READ_TOOL_DEFS)
        const isOurTool = READ_TOOL_DEFS.some((t) => t.name === b.name);
        if (!isOurTool) continue;
        try {
          const result = await executeReadTool(b.name, b.input, ctx);
          toolResults.push({
            type: "tool_result",
            tool_use_id: b.id,
            content: JSON.stringify(result).slice(0, 20_000),
          });
        } catch (e: any) {
          toolResults.push({
            type: "tool_result",
            tool_use_id: b.id,
            content: JSON.stringify({ error: String(e?.message ?? e) }),
            is_error: true,
          });
        }
      }

      messages.push({ role: "assistant", content: blocks });
      if (toolResults.length > 0) {
        messages.push({ role: "user", content: toolResults });
      }
      continue;
    }

    // end_turn — parse JSON plan, or fall back to treating the text as a conversational answer
    const text = response.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("\n")
      .trim();

    const jsonStart = text.indexOf("{");
    const jsonEnd = text.lastIndexOf("}");

    if (jsonStart === -1 || jsonEnd === -1) {
      // No JSON — Claude answered conversationally (e.g. for pure Q&A)
      return {
        summary: text.slice(0, 4000) || "Done.",
        sourcesUsed: [],
        routing: [],
        actions: [],
        requiresApproval: false,
        done: true,
      };
    }

    try {
      const plan = JSON.parse(text.slice(jsonStart, jsonEnd + 1)) as ActionPlan;
      if (!Array.isArray(plan.actions)) plan.actions = [];
      return plan;
    } catch {
      // Malformed JSON — still surface the text rather than throwing
      return {
        summary: text.slice(0, 4000),
        sourcesUsed: [],
        routing: [],
        actions: [],
        requiresApproval: false,
        done: true,
      };
    }
  }

  throw new Error("Agent exceeded max iterations without returning a plan");
}
