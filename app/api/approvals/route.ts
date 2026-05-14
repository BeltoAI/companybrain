import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongodb";
import { Approval } from "@/models/Approval";
import { getCurrentContext } from "@/lib/auth";

export async function GET() {
  const { user, company } = await getCurrentContext();
  if (!user || !company) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await dbConnect();
  const approvals = await Approval.find({ companyId: company._id }).sort({ createdAt: -1 }).lean();
  return NextResponse.json({ approvals });
}
