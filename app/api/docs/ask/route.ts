import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentContext } from "@/lib/auth";
import { searchDocs } from "@/lib/docs";
import { ollamaChat } from "@/lib/integrations/ollama";
import { logEvent } from "@/lib/audit";

const schema = z.object({
  query: z.string().min(1).max(2000),
});

export async function POST(req: Request) {
  const { user, company } = await getCurrentContext();
  if (!user || !company) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid query" }, { status: 400 });

  try {
    const chunks = await searchDocs({
      companyId: String(company._id),
      query: parsed.data.query,
      limit: 5,
    });

    if (chunks.length === 0) {
      return NextResponse.json({
        answer:
          "I couldn't find anything in your uploaded documents. Upload a relevant document first, or check the Docs tab to confirm it's indexed.",
        sources: [],
      });
    }

    const context = chunks
      .map((c, i) => `[${i + 1}] ${c.documentName}\n${c.text}`)
      .join("\n\n---\n\n");

    const messages = [
      {
        role: "system" as const,
        content:
          "You answer questions strictly using the provided document excerpts. Cite the source by [number]. If the excerpts don't contain the answer, say so plainly. Keep the answer short and direct.",
      },
      {
        role: "user" as const,
        content: `Document excerpts:\n\n${context}\n\nQuestion: ${parsed.data.query}`,
      },
    ];

    const answer = await ollamaChat(messages, { temperature: 0.2 });

    await logEvent({
      companyId: String(company._id),
      userId: String(user._id),
      eventType: "docs_asked_locally",
      routingMode: "local",
      message: `Asked docs locally: ${parsed.data.query.slice(0, 120)}`,
    });

    return NextResponse.json({
      answer,
      sources: chunks.map((c, i) => ({
        index: i + 1,
        documentName: c.documentName,
        excerpt: c.text.slice(0, 240),
        score: Math.round(c.score * 100) / 100,
      })),
    });
  } catch (e: any) {
    console.error("[docs/ask] error:", e);
    return NextResponse.json(
      {
        error:
          (e?.message ?? "").includes("ECONNREFUSED") ||
          (e?.message ?? "").includes("fetch failed")
            ? "Ollama isn't running. Start it with `ollama serve` in your terminal."
            : String(e?.message ?? e),
      },
      { status: 500 }
    );
  }
}
