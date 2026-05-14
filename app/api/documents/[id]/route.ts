import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongodb";
import { DocumentModel } from "@/models/Document";
import { DocChunk } from "@/models/DocChunk";
import { getCurrentContext } from "@/lib/auth";

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  const { user, company } = await getCurrentContext();
  if (!user || !company) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await dbConnect();
  await DocumentModel.deleteOne({ _id: params.id, companyId: company._id });
  await DocChunk.deleteMany({ documentId: params.id, companyId: company._id });
  return NextResponse.json({ ok: true });
}
