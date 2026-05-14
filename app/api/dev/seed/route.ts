import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { dbConnect } from "@/lib/mongodb";
import { User } from "@/models/User";
import { Company } from "@/models/Company";
import { ConnectedApp } from "@/models/ConnectedApp";
import { createSessionCookie } from "@/lib/session";
import { logEvent } from "@/lib/audit";

const EMAIL = "admin@belto.test";
const PASSWORD = "belto1234";

async function seed() {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Disabled in production" }, { status: 403 });
  }

  try {
    await dbConnect();

    let user = await User.findOne({ email: EMAIL });
    if (!user) {
      const passwordHash = await bcrypt.hash(PASSWORD, 10);
      user = await User.create({ name: "Admin", email: EMAIL, passwordHash });
    }

    let company = await Company.findOne({ ownerId: user._id });
    const companyFields = {
      name: "Belto Demo Co",
      description: "We build AI tools for early-stage founders.",
      customers: "First-time founders and small teams.",
      firstJob: "Set up my sales workflow and draft a launch post.",
      incorporationStatus: "yes" as const,
      onboardingStep: "done" as const,
    };
    if (!company) {
      company = await Company.create({ ownerId: user._id, ...companyFields });
    } else {
      Object.assign(company, companyFields);
      await company.save();
    }

    const defaults = [
      {
        appName: "HubSpot",
        purpose: "CRM",
        routingMode: "cloud",
        aiCanEdit: true,
        connected: true,
        appAccountMode: "existing",
        status: "connected",
      },
      {
        appName: "Slack",
        purpose: "Team updates",
        routingMode: "cloud",
        aiCanEdit: true,
        connected: false,
        appAccountMode: "create_requested",
        status: "setup_requested",
      },
      {
        appName: "Company Docs",
        purpose: "Legal/company files",
        routingMode: "local",
        aiCanEdit: false,
        connected: false,
        appAccountMode: "skipped",
        status: "disconnected",
      },
    ];
    for (const d of defaults) {
      await ConnectedApp.updateOne(
        { companyId: company._id, appName: d.appName },
        { $set: { ...d, companyId: company._id } },
        { upsert: true }
      );
    }

    createSessionCookie(String(user._id));

    await logEvent({
      companyId: String(company._id),
      userId: String(user._id),
      eventType: "seed",
      message: "Seeded test admin account",
    });

    return NextResponse.json({ ok: true, email: EMAIL, password: PASSWORD });
  } catch (e: any) {
    console.error("[seed] error:", e);
    return NextResponse.json({ error: String(e?.message ?? e) }, { status: 500 });
  }
}

export async function GET() {
  return seed();
}
export async function POST() {
  return seed();
}
