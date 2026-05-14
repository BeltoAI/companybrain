import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongodb";
import { Chat } from "@/models/Chat";
import { Approval } from "@/models/Approval";
import { getCurrentContext } from "@/lib/auth";
import { chatPromptSchema } from "@/lib/validation";
import { runPlanningAgent } from "@/lib/agent";
import { logEvent } from "@/lib/audit";
import { searchDocs } from "@/lib/docs";
import { ollamaStatus, ollamaChat } from "@/lib/integrations/ollama";

export const maxDuration = 60;

// Keywords that mean "do something with an external app" — keep with Claude agent
const ACTION_RE =
  /\b(send|email|draft|write a (note|reply|message)|reply|add (to|a)|create|schedule|book|sync|contact|propose|reach out|outreach|follow.?up|post|hubspot|gmail|slack|crm|prospects?|leads?|find\s+\d+)\b/i;

function looksLikeAction(prompt: string): boolean {
  return ACTION_RE.test(prompt);
}

// Heuristics that strongly suggest "this is a question about my documents"
const DOC_HINT_RE =
  /\b(doc(s|ument(s)?)?|file|contract|articles|ein|policy|agreement|nda|bylaws|founder|incorporat|what does .* say|according to|in the (file|doc|document))\b/i;

function looksLikeDocQuestion(prompt: string): boolean {
  return DOC_HINT_RE.test(prompt);
}

export async function POST(req: Request) {
  const { user, company } = await getCurrentContext();
  if (!user || !company) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = chatPromptSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  await dbConnect();
  await logEvent({
    companyId: String(company._id),
    userId: String(user._id),
    eventType: "prompt_submitted",
    message: parsed.data.prompt.slice(0, 240),
  });

  const promptText = parsed.data.prompt;
  const hasActionVerb = looksLikeAction(promptText);
  const hasDocHint = looksLikeDocQuestion(promptText);

  // ROUTE TO LOCAL if:
  //  - prompt isn't an external-app action
  //  - Ollama is up with both models
  //  - either the prompt mentions docs, OR retrieval finds a strongly-matching chunk
  if (!hasActionVerb) {
    const status = await ollamaStatus();
    if (status.reachable && status.hasEmbedModel && status.hasChatModel) {
      try {
        const chunks = await searchDocs({
          companyId: String(company._id),
          query: promptText,
          limit: 5,
        });
        const topScore = chunks[0]?.score ?? 0;
        const shouldRouteLocal = chunks.length > 0 && (hasDocHint || topScore > 0.55);

        if (shouldRouteLocal) {
          const context = chunks
            .map((c, i) => `[${i + 1}] ${c.documentName}\n${c.text}`)
            .join("\n\n---\n\n");

          const answer = await ollamaChat(
            [
              {
                role: "system",
                content:
                  "You answer questions strictly using the provided document excerpts. Cite the source by [number]. If the excerpts don't contain the answer, say so plainly. Keep the answer short and direct.",
              },
              {
                role: "user",
                content: `Document excerpts:\n\n${context}\n\nQuestion: ${promptText}`,
              },
            ],
            { temperature: 0.2 }
          );

          // Save to chat history
          let chat = await Chat.findOne({ companyId: company._id, userId: user._id });
          if (!chat) chat = await Chat.create({ companyId: company._id, userId: user._id, messages: [] });
          chat.messages.push({ role: "user", content: promptText });
          chat.messages.push({ role: "assistant", content: answer, plan: null });
          await chat.save();

          await logEvent({
            companyId: String(company._id),
            userId: String(user._id),
            eventType: "docs_asked_locally",
            routingMode: "local",
            message: `Routed to local LLM (top match ${Math.round(topScore * 100)}%)`,
            status: "completed",
          });

          return NextResponse.json({
            source: "local",
            answer,
            sources: chunks.map((c, i) => ({
              index: i + 1,
              documentName: c.documentName,
              excerpt: c.text.slice(0, 240),
              score: Math.round(c.score * 100) / 100,
            })),
          });
        }
      } catch (e: any) {
        console.error("[chat/plan local routing] error:", e);
        // Fall through to Claude
      }
    }
  }

  // Default: Claude agent
  try {
    const plan = await runPlanningAgent({
      prompt: promptText,
      ctx: { companyId: String(company._id), userId: String(user._id) },
      company: {
        name: company.name,
        description: company.description,
        customers: company.customers,
        firstJob: company.firstJob,
      },
    });

    let chat = await Chat.findOne({ companyId: company._id, userId: user._id });
    if (!chat) chat = await Chat.create({ companyId: company._id, userId: user._id, messages: [] });
    chat.messages.push({ role: "user", content: promptText });
    chat.messages.push({ role: "assistant", content: plan.summary, plan });
    await chat.save();

    const approval = await Approval.create({
      companyId: company._id,
      userId: user._id,
      chatId: chat._id,
      actions: plan.actions,
      status: "pending",
    });

    await logEvent({
      companyId: String(company._id),
      userId: String(user._id),
      eventType: "actions_proposed",
      message: `Proposed ${plan.actions.length} actions`,
    });

    return NextResponse.json({ source: "agent", plan, approvalId: String(approval._id) });
  } catch (e: any) {
    console.error("[chat/plan] error:", e);
    return NextResponse.json({ error: String(e?.message ?? e) }, { status: 500 });
  }
}
