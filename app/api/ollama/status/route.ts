import { NextResponse } from "next/server";
import { ollamaStatus } from "@/lib/integrations/ollama";

export async function GET() {
  const s = await ollamaStatus();
  return NextResponse.json(s);
}
