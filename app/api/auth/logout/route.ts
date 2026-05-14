import { NextResponse } from "next/server";
import { destroySessionCookie } from "@/lib/session";

export async function POST() {
  destroySessionCookie();
  return NextResponse.json({ ok: true });
}
