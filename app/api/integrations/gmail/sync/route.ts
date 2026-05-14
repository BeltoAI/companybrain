import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongodb";
import { Chat } from "@/models/Chat";
import { Approval } from "@/models/Approval";
import { getCurrentContext } from "@/lib/auth";
import { runPlanningAgent } from "@/lib/agent";
import { logEvent } from "@/lib/audit";

export const maxDuration = 60;

export async function POST() {
  const { user, company } = await getCurrentContext();
  if (!user || !company) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const prompt =
      "Check my Gmail inbox for the most recent emails (last 7 days). For each email that looks like it's from a real prospect, customer, or business contact (not automated notifications, newsletters, or transactional emails), propose adding them to HubSpot as a contact and add a note summarising the email. Skip senders already in HubSpot. Do not propose anything for noreply addresses.";

    const plan = await runPlanningAgent({
      prompt,
      ctx: { companyId: String(company._id), userId: String(user._id) },
      company: {
        name: company.name,
        description: company.description,
        customers: company.customers,
        firstJob: company.firstJob,
      },
    });

    await dbConnect();
    let chat = await Chat.findOne({ companyId: company._id, userId: user._id });
    if (!chat) chat = await Chat.create({ companyId: company._id, userId: user._id, messages: [] });

    chat.messages.push({ role: "user", content: "[Gmail sync] " + prompt });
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
      eventType: "gmail_sync",
      message: `Gmail sync: ${plan.actions.length} actions proposed`,
    });

    return NextResponse.json({ plan, approvalId: String(approval._id) });
  } catch (e: any) {
    console.error("[gmail/sync] error:", e);
    return NextResponse.json({ error: String(e?.message ?? e) }, { status: 500 });
  }
}
