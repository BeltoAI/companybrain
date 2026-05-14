import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongodb";
import { ConnectedApp } from "@/models/ConnectedApp";
import { getCurrentContext } from "@/lib/auth";
import { appUpdateSchema } from "@/lib/validation";
import { logEvent } from "@/lib/audit";

export async function GET() {
  const { user, company } = await getCurrentContext();
  if (!user || !company) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await dbConnect();
  const apps = await ConnectedApp.find({ companyId: company._id }).sort({ appName: 1 }).lean();
  return NextResponse.json({ apps });
}

export async function POST(req: Request) {
  const { user, company } = await getCurrentContext();
  if (!user || !company) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = appUpdateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  if (parsed.data.appName === "Company Docs") {
    return NextResponse.json({ error: "Company Docs is always local" }, { status: 400 });
  }

  await dbConnect();
  const update =
    parsed.data.mode === "existing"
      ? { appAccountMode: "existing", connected: true, status: "connected" }
      : { appAccountMode: "create_requested", connected: false, status: "setup_requested" };

  await ConnectedApp.updateOne({ companyId: company._id, appName: parsed.data.appName }, { $set: update });

  await logEvent({
    companyId: String(company._id),
    userId: String(user._id),
    eventType: parsed.data.mode === "existing" ? "app_connected" : "app_setup_requested",
    appName: parsed.data.appName,
    routingMode: "cloud",
    message:
      parsed.data.mode === "existing"
        ? `${parsed.data.appName} marked as connected (existing account)`
        : `Requested account setup for ${parsed.data.appName} – awaiting approval`,
    status: update.status,
  });

  return NextResponse.json({ ok: true });
}
