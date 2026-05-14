import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongodb";
import { Company } from "@/models/Company";
import { ConnectedApp } from "@/models/ConnectedApp";
import { getCurrentContext } from "@/lib/auth";
import { logEvent } from "@/lib/audit";

async function ensureDefaultApps(companyId: string) {
  const defaults = [
    {
      appName: "HubSpot",
      purpose: "CRM",
      routingMode: "cloud" as const,
      aiCanEdit: true,
    },
    {
      appName: "Slack",
      purpose: "Team updates",
      routingMode: "cloud" as const,
      aiCanEdit: true,
    },
    {
      appName: "Company Docs",
      purpose: "Legal/company files",
      routingMode: "local" as const,
      aiCanEdit: false,
    },
  ];
  for (const d of defaults) {
    await ConnectedApp.updateOne(
      { companyId, appName: d.appName },
      { $setOnInsert: { ...d, companyId, connected: false, appAccountMode: "skipped", status: "disconnected" } },
      { upsert: true }
    );
  }
}

export async function POST(req: Request) {
  const { user, company } = await getCurrentContext();
  if (!user || !company) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const { status, advance, finishOnboarding } = body as {
    status?: "yes" | "not_yet" | "skip";
    advance?: boolean;
    finishOnboarding?: boolean;
  };

  await dbConnect();

  if (status) {
    await Company.updateOne({ _id: company._id }, { $set: { incorporationStatus: status } });
    await logEvent({
      companyId: String(company._id),
      userId: String(user._id),
      eventType: "incorporation_saved",
      message: `Incorporation: ${status}`,
    });
  }

  if (advance) {
    await ensureDefaultApps(String(company._id));
    await Company.updateOne({ _id: company._id }, { $set: { onboardingStep: "apps" } });
  }

  if (finishOnboarding) {
    await Company.updateOne({ _id: company._id }, { $set: { onboardingStep: "done" } });
    await logEvent({
      companyId: String(company._id),
      userId: String(user._id),
      eventType: "onboarding_completed",
      message: `Entered Company Brain`,
    });
  }

  return NextResponse.json({ ok: true });
}
