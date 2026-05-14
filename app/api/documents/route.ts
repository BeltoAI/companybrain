import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongodb";
import { DocumentModel } from "@/models/Document";
import { DocChunk } from "@/models/DocChunk";
import { getCurrentContext } from "@/lib/auth";
import { uploadFile } from "@/lib/storage";
import { logEvent } from "@/lib/audit";
import { extractText, indexDocument } from "@/lib/docs";

export async function GET() {
  const { user, company } = await getCurrentContext();
  if (!user || !company) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await dbConnect();
  const docs = await DocumentModel.find({ companyId: company._id }).sort({ createdAt: -1 }).lean();

  // attach chunk counts
  const counts = await DocChunk.aggregate([
    { $match: { companyId: company._id } },
    { $group: { _id: "$documentId", n: { $sum: 1 } } },
  ]);
  const countMap = new Map(counts.map((c: any) => [String(c._id), c.n]));

  return NextResponse.json({
    docs: docs.map((d: any) => ({
      ...d,
      _id: String(d._id),
      chunkCount: countMap.get(String(d._id)) ?? 0,
    })),
  });
}

export async function POST(req: Request) {
  const { user, company } = await getCurrentContext();
  if (!user || !company) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const form = await req.formData();
  const file = form.get("file") as File | null;
  const name = String(form.get("name") ?? "untitled");
  const type = String(form.get("type") ?? "");
  if (!file) return NextResponse.json({ error: "Missing file" }, { status: 400 });

  const pathname = `companies/${String(company._id)}/${Date.now()}-${name}`;
  const fileUrl = await uploadFile(file, pathname);

  await dbConnect();
  const doc = await DocumentModel.create({
    companyId: company._id,
    uploadedBy: user._id,
    name,
    type,
    fileUrl,
    routingMode: "local",
    status: "uploaded",
  });

  // Extract + index in background of request (synchronously, simple MVP)
  let indexResult: { chunkCount: number; error?: string } = { chunkCount: 0 };
  try {
    const text = await extractText(file);
    if (text.trim()) {
      indexResult = await indexDocument({
        companyId: String(company._id),
        documentId: String(doc._id),
        documentName: name,
        text,
      });
    }
  } catch (e: any) {
    indexResult = { chunkCount: 0, error: String(e?.message ?? e) };
  }

  await logEvent({
    companyId: String(company._id),
    userId: String(user._id),
    eventType: "document_uploaded",
    message: indexResult.error
      ? `Uploaded ${name} (indexing failed: ${indexResult.error})`
      : `Uploaded ${name} — ${indexResult.chunkCount} chunks indexed locally`,
    routingMode: "local",
    status: "uploaded",
  });

  return NextResponse.json({
    ok: true,
    doc: { ...doc.toObject(), _id: String(doc._id) },
    chunkCount: indexResult.chunkCount,
    indexError: indexResult.error,
  });
}
