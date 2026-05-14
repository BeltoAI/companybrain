import { NextResponse } from "next/server";
import crypto from "crypto";
import { cookies } from "next/headers";
import { getAuthUrl } from "@/lib/integrations/hubspot";
import { getCurrentContext } from "@/lib/auth";

export async function GET() {
  const { user, company } = await getCurrentContext();
  if (!user || !company) {
    return NextResponse.redirect(new URL("/signup", process.env.APP_URL || "http://localhost:3000"));
  }
  try {
    const state = crypto.randomBytes(16).toString("hex");
    cookies().set("oauth_state_hubspot", state, {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 600,
      path: "/",
    });
    return NextResponse.redirect(getAuthUrl(state));
  } catch (e: any) {
    return new NextResponse(
      `HubSpot OAuth not configured: ${e.message}. Set HUBSPOT_CLIENT_ID and HUBSPOT_CLIENT_SECRET in .env.local then restart.`,
      { status: 500 }
    );
  }
}
