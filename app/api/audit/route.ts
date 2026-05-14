import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongodb";
import { AuditLog } from "@/models/AuditLog";
import { getCurrentContext } from "@/lib/auth";

export async function GET() {
  const { user, company } = await getCurrentContext();
  if (!user || !company) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await dbConnect();
  const logs = await AuditLog.find({ companyId: company._id }).sort({ createdAt: -1 }).limit(200).lean();
  return NextResponse.json({ logs });
}
