import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { dbConnect } from "@/lib/mongodb";
import { User } from "@/models/User";
import { Company } from "@/models/Company";
import { createSessionCookie } from "@/lib/session";
import { signupSchema } from "@/lib/validation";
import { logEvent } from "@/lib/audit";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    }
    const { name, email, password } = parsed.data;

    await dbConnect();
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return NextResponse.json({ error: "Email already in use" }, { status: 409 });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email: email.toLowerCase(), passwordHash });
    const company = await Company.create({ ownerId: user._id, onboardingStep: "details" });

    createSessionCookie(String(user._id));
    await logEvent({
      companyId: String(company._id),
      userId: String(user._id),
      eventType: "signup",
      message: `User ${email} signed up`,
    });

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    console.error("[signup] error:", e);
    return NextResponse.json(
      {
        error:
          process.env.NODE_ENV === "development"
            ? String(e?.message ?? e)
            : "Server error",
      },
      { status: 500 }
    );
  }
}
