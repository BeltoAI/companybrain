import { NextResponse } from "next/server";
import { z } from "zod";
import { dbConnect } from "@/lib/mongodb";
import { Integration } from "@/models/Integration";
import { getCurrentContext } from "@/lib/auth";
import { encrypt } from "@/lib/encryption";
import { testToken } from "@/lib/integrations/linear";
import { logEvent } from "@/lib/audit";

const schema = z.object({ token: z.string().min(20).max(500) });

export async function POST(req: Request) {
  const { user, company } = await getCurrentContext();
  if (!user || !company) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Token looks too short" }, { status: 400 });

  try {
    const info = await testToken(parsed.data.token);
    await dbConnect();
    await Integration.updateOne(
      { companyId: company._id, provider: "linear" },
      {
        $set: {
          companyId: company._id,
          provider: "linear",
          accessToken: encrypt(parsed.data.token),
          accountEmail: info.email,
          accountLabel: info.name,
        },
      },
      { upsert: true }
    );
    await logEvent({
      companyId: String(company._id),
      userId: String(user._id),
      eventType: "app_connected",
      appName: "Linear",
      routingMode: "cloud",
      message: `Linear connected (${info.email})`,
      status: "connected",
    });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: String(e?.message ?? e) }, { status: 400 });
  }
}

export async function DELETE() {
  const { user, company } = await getCurrentContext();
  if (!user || !company) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await dbConnect();
  await Integration.deleteOne({ companyId: company._id, provider: "linear" });
  return NextResponse.json({ ok: true });
}
