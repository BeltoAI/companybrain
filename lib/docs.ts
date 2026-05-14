import { dbConnect } from "@/lib/mongodb";
import { DocChunk } from "@/models/DocChunk";
import { embed, cosineSim } from "@/lib/integrations/ollama";

export async function extractText(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  const buf = Buffer.from(await file.arrayBuffer());

  try {
    if (name.endsWith(".pdf")) {
      const pdf = (await import("pdf-parse/lib/pdf-parse.js")).default;
      const result = await pdf(buf);
      return result.text || "";
    }
    if (name.endsWith(".docx")) {
      const mammoth = (await import("mammoth")).default;
      const r = await mammoth.extractRawText({ buffer: buf });
      return r.value || "";
    }
    if (name.endsWith(".txt") || name.endsWith(".md") || name.endsWith(".csv")) {
      return buf.toString("utf8");
    }
  } catch (e) {
    console.error("[extractText] failed:", e);
  }
  return "";
}

export function chunkText(text: string, maxChars = 1200, overlap = 200): string[] {
  const cleaned = text.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (!cleaned) return [];

  // First try paragraph splits
  const paragraphs = cleaned.split(/\n\n+/).map((p) => p.trim()).filter(Boolean);
  const chunks: string[] = [];
  let current = "";

  for (const p of paragraphs) {
    if ((current + "\n\n" + p).length <= maxChars) {
      current = current ? current + "\n\n" + p : p;
    } else {
      if (current) chunks.push(current);
      if (p.length <= maxChars) {
        current = p;
      } else {
        // Hard split long paragraph
        for (let i = 0; i < p.length; i += maxChars - overlap) {
          chunks.push(p.slice(i, i + maxChars));
        }
        current = "";
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

export async function indexDocument(opts: {
  companyId: string;
  documentId: string;
  documentName: string;
  text: string;
}): Promise<{ chunkCount: number; error?: string }> {
  await dbConnect();
  await DocChunk.deleteMany({ documentId: opts.documentId });

  const pieces = chunkText(opts.text);
  if (pieces.length === 0) return { chunkCount: 0 };

  let succeeded = 0;
  for (let i = 0; i < pieces.length; i++) {
    try {
      const vec = await embed(pieces[i]);
      await DocChunk.create({
        companyId: opts.companyId,
        documentId: opts.documentId,
        documentName: opts.documentName,
        text: pieces[i],
        position: i,
        embedding: vec,
      });
      succeeded++;
    } catch (e: any) {
      return {
        chunkCount: succeeded,
        error: `Embedding failed at chunk ${i}: ${e?.message ?? e}. Is Ollama running?`,
      };
    }
  }
  return { chunkCount: succeeded };
}

export async function searchDocs(opts: {
  companyId: string;
  query: string;
  limit?: number;
}): Promise<Array<{ documentName: string; text: string; score: number }>> {
  const limit = opts.limit ?? 5;
  await dbConnect();
  const queryVec = await embed(opts.query);
  const chunks = await DocChunk.find({ companyId: opts.companyId }).lean();
  if (!chunks.length) return [];

  const scored = chunks.map((c: any) => ({
    documentName: c.documentName,
    text: c.text,
    score: cosineSim(queryVec, c.embedding),
  }));
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}
