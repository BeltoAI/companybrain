import { NextResponse } from "next/server";
import { z } from "zod";
import { dbConnect } from "@/lib/mongodb";
import { Approval } from "@/models/Approval";
import { Chat } from "@/models/Chat";
import { getCurrentContext } from "@/lib/auth";
import { logEvent } from "@/lib/audit";
import { executeWriteAction, type WriteAction } from "@/lib/tools";
import { runPlanningAgent } from "@/lib/agent";

export const maxDuration = 60;

const decisionSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
  continueTask: z.boolean().nullable().optional(),
  originalGoal: z.string().nullable().optional(),
});

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const { user, company } = await getCurrentContext();
  if (!user || !company) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = decisionSchema.safeParse(body);
  if (!parsed.success) {
    console.error("[approval] invalid input:", parsed.error.flatten());
    return NextResponse.json(
      { error: "Invalid input", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  await dbConnect();
  const approval = await Approval.findOne({ _id: params.id, companyId: company._id });
  if (!approval) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (approval.status !== "pending")
    return NextResponse.json({ error: "Already decided" }, { status: 400 });

  if (parsed.data.decision === "rejected") {
    approval.status = "rejected";
    await approval.save();
    await logEvent({
      companyId: String(company._id),
      userId: String(user._id),
      eventType: "actions_rejected",
      message: "Rejected proposed actions",
    });
    return NextResponse.json({ ok: true, results: [], nextPlan: null });
  }

  approval.status = "approved";
  approval.approvedAt = new Date();

  await logEvent({
    companyId: String(company._id),
    userId: String(user._id),
    eventType: "actions_approved",
    message: `Approved ${approval.actions.length} actions — executing`,
  });

  const actions = approval.actions as WriteAction[];
  const results: Array<{
    title: string;
    tool: string;
    app: string;
    ok: boolean;
    result?: any;
    error?: string;
  }> = [];

  for (const action of actions) {
    const r = await executeWriteAction(action, {
      companyId: String(company._id),
      userId: String(user._id),
    });
    results.push({ title: action.title, tool: action.tool, app: action.app, ...r });
    await logEvent({
      companyId: String(company._id),
      userId: String(user._id),
      eventType: r.ok ? "action_executed" : "action_failed",
      appName: action.app,
      routingMode: action.app === "Company Docs" ? "local" : "cloud",
      message: r.ok ? `${action.title} — done` : `${action.title} — failed: ${r.error}`,
      status: r.ok ? "completed" : "failed",
    });
  }

  (approval as any).results = results;
  await approval.save();

  // If task mode → invoke agent again to plan the next batch
  let nextPlan: any = null;
  let nextApprovalId: string | null = null;

  if (parsed.data.continueTask) {
    try {
      const continuationPrompt =
        `Continue working toward this goal: "${parsed.data.originalGoal ?? "the previous task"}". ` +
        `The last batch of ${actions.length} action${actions.length === 1 ? "" : "s"} just executed with results:\n` +
        JSON.stringify(results, null, 2).slice(0, 4000) +
        `\n\nIf more work is needed, propose the next batch (3-8 actions). If the goal is fully met or you are blocked, return done=true with empty actions and explain why.`;

      const plan = await runPlanningAgent({
        prompt: continuationPrompt,
        ctx: { companyId: String(company._id), userId: String(user._id) },
        company: {
          name: company.name,
          description: company.description,
          customers: company.customers,
          firstJob: company.firstJob,
        },
        enableWebSearch: true,
      });

      const chat = await Chat.findOne({ _id: approval.chatId });
      if (chat) {
        chat.messages.push({ role: "user", content: "[Continue task]" });
        chat.messages.push({ role: "assistant", content: plan.summary, plan });
        await chat.save();
      }

      if (plan.actions.length > 0 && !plan.done) {
        const nextApproval = await Approval.create({
          companyId: company._id,
          userId: user._id,
          chatId: approval.chatId,
          actions: plan.actions,
          status: "pending",
        });
        nextApprovalId = String(nextApproval._id);
      }

      nextPlan = plan;
    } catch (e: any) {
      console.error("[approval continuation] error:", e);
      nextPlan = {
        summary: `Auto-continuation failed: ${e?.message ?? e}`,
        sourcesUsed: [],
        routing: [],
        actions: [],
        requiresApproval: false,
        done: true,
      };
    }
  }

  return NextResponse.json({ ok: true, results, nextPlan, nextApprovalId });
}
