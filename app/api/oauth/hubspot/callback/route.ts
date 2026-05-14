import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { dbConnect } from "@/lib/mongodb";
import { Integration } from "@/models/Integration";
import { ConnectedApp } from "@/models/ConnectedApp";
import { getCurrentContext } from "@/lib/auth";
import { exchangeCode } from "@/lib/integrations/hubspot";
import { encrypt } from "@/lib/encryption";
import { logEvent } from "@/lib/audit";

export async function GET(req: Request) {
  const { user, company } = await getCurrentContext();
  if (!user || !company) {
    return NextResponse.redirect(new URL("/signup", process.env.APP_URL || "http://localhost:3000"));
  }

  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const cookieState = cookies().get("oauth_state_hubspot")?.value;

  if (!code || !state || state !== cookieState) {
    return new NextResponse("Invalid OAuth state. Try connecting again.", { status: 400 });
  }
  cookies().set("oauth_state_hubspot", "", { maxAge: 0, path: "/" });

  try {
    const tokens = await exchangeCode(code);
    await dbConnect();

    await Integration.updateOne(
      { companyId: company._id, provider: "hubspot" },
      {
        $set: {
          companyId: company._id,
          provider: "hubspot",
          accessToken: encrypt(tokens.accessToken),
          refreshToken: encrypt(tokens.refreshToken),
          expiresAt: tokens.expiresAt,
          accountEmail: tokens.accountEmail,
          accountLabel: "OAuth",
        },
      },
      { upsert: true }
    );

    await ConnectedApp.updateOne(
      { companyId: company._id, appName: "HubSpot" },
      { $set: { connected: true, appAccountMode: "existing", status: "connected" } }
    );

    await logEvent({
      companyId: String(company._id),
      userId: String(user._id),
      eventType: "app_connected",
      appName: "HubSpot",
      routingMode: "cloud",
      message: `HubSpot connected (${tokens.accountEmail || "OAuth"})`,
      status: "connected",
    });

    return NextResponse.redirect(
      new URL("/brain/apps?connected=hubspot", process.env.APP_URL || "http://localhost:3000")
    );
  } catch (e: any) {
    console.error("[oauth/hubspot] error:", e);
    return new NextResponse(`HubSpot OAuth failed: ${e.message}`, { status: 500 });
  }
}
