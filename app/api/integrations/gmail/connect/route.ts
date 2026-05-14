import { NextResponse } from "next/server";
import { z } from "zod";
import { dbConnect } from "@/lib/mongodb";
import { Integration } from "@/models/Integration";
import { ConnectedApp } from "@/models/ConnectedApp";
import { getCurrentContext } from "@/lib/auth";
import { encrypt } from "@/lib/encryption";
import { testConnection } from "@/lib/integrations/gmail";
import { logEvent } from "@/lib/audit";

const schema = z.object({
  email: z.string().email(),
  appPassword: z.string().min(8).max(50),
  imapHost: z.string().optional(),
  imapPort: z.number().optional(),
});

export async function POST(req: Request) {
  const { user, company } = await getCurrentContext();
  if (!user || !company) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid email or password" }, { status: 400 });
  }

  // Gmail App Passwords are sent without spaces but Google shows them with spaces – strip them
  const cleanPw = parsed.data.appPassword.replace(/\s+/g, "");
  const imapHost = parsed.data.imapHost || "imap.gmail.com";
  const imapPort = parsed.data.imapPort || 993;

  try {
    await testConnection({
      imapHost,
      imapPort,
      imapUser: parsed.data.email,
      imapPassword: cleanPw,
    });

    await dbConnect();
    await Integration.updateOne(
      { companyId: company._id, provider: "gmail" },
      {
        $set: {
          companyId: company._id,
          provider: "gmail",
          imapHost,
          imapPort,
          imapUser: parsed.data.email,
          imapPassword: encrypt(cleanPw),
          accountEmail: parsed.data.email,
          accountLabel: "App password",
        },
      },
      { upsert: true }
    );

    await ConnectedApp.updateOne(
      { companyId: company._id, appName: "Gmail" },
      {
        $set: {
          companyId: company._id,
          appName: "Gmail",
          purpose: "Email",
          routingMode: "cloud",
          aiCanEdit: false,
          connected: true,
          appAccountMode: "existing",
          status: "connected",
        },
      },
      { upsert: true }
    );

    await logEvent({
      companyId: String(company._id),
      userId: String(user._id),
      eventType: "app_connected",
      appName: "Gmail",
      routingMode: "cloud",
      message: `Gmail connected (${parsed.data.email})`,
      status: "connected",
    });

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    console.error("[gmail/connect] error:", e);
    return NextResponse.json(
      {
        error:
          (e?.message ?? "Connection failed").includes("AUTHENTICATIONFAILED") ||
          (e?.message ?? "").includes("Invalid credentials")
            ? "Google rejected those credentials. Check: 2-Step Verification is on, you generated an App Password (not your real password), and IMAP is enabled in Gmail settings."
            : String(e?.message ?? e),
      },
      { status: 400 }
    );
  }
}

export async function DELETE() {
  const { user, company } = await getCurrentContext();
  if (!user || !company) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await dbConnect();
  await Integration.deleteOne({ companyId: company._id, provider: "gmail" });
  await ConnectedApp.updateOne(
    { companyId: company._id, appName: "Gmail" },
    { $set: { connected: false, status: "disconnected", appAccountMode: "skipped" } }
  );
  return NextResponse.json({ ok: true });
}
