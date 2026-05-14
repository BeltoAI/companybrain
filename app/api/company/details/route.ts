import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongodb";
import { Company } from "@/models/Company";
import { getCurrentContext } from "@/lib/auth";
import { companyDetailsSchema } from "@/lib/validation";
import { logEvent } from "@/lib/audit";

export async function POST(req: Request) {
  const { user, company } = await getCurrentContext();
  if (!user || !company) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = companyDetailsSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  await dbConnect();
  await Company.updateOne(
    { _id: company._id },
    {
      $set: {
        name: parsed.data.name,
        description: parsed.data.description,
        customers: parsed.data.customers,
        firstJob: parsed.data.firstJob,
        onboardingStep: "incorporation",
      },
    }
  );

  await logEvent({
    companyId: String(company._id),
    userId: String(user._id),
    eventType: "company_details_saved",
    message: `Saved company details for ${parsed.data.name}`,
  });

  return NextResponse.json({ ok: true });
}
