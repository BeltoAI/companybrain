import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongodb";
import { Integration } from "@/models/Integration";
import { getCurrentContext } from "@/lib/auth";

const PROVIDERS = ["gmail", "hubspot", "github", "linear", "notion", "stripe"];

export async function GET() {
  const { user, company } = await getCurrentContext();
  if (!user || !company) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await dbConnect();
  const ints = await Integration.find({ companyId: company._id }).lean();

  return NextResponse.json({
    integrations: ints.map((i: any) => ({
      provider: i.provider,
      accountEmail: i.accountEmail,
      accountLabel: i.accountLabel,
      connectedAt: i.createdAt,
    })),
  });
}

export async function DELETE(req: Request) {
  const { user, company } = await getCurrentContext();
  if (!user || !company) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { provider } = await req.json();
  if (!PROVIDERS.includes(provider)) {
    return NextResponse.json({ error: "Bad provider" }, { status: 400 });
  }

  await dbConnect();
  await Integration.deleteOne({ companyId: company._id, provider });
  return NextResponse.json({ ok: true });
}
