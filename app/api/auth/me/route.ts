import { NextResponse } from "next/server";
import { getCurrentContext } from "@/lib/auth";

export async function GET() {
  const { user, company } = await getCurrentContext();
  if (!user) return NextResponse.json({ user: null }, { status: 401 });
  return NextResponse.json({
    user: { id: String(user._id), name: user.name, email: user.email },
    company: company
      ? {
          id: String(company._id),
          name: company.name,
          onboardingStep: company.onboardingStep,
        }
      : null,
  });
}
