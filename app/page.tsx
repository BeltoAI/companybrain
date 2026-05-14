import { redirect } from "next/navigation";
import { getCurrentContext } from "@/lib/auth";

export default async function Home() {
  const { user, company } = await getCurrentContext();
  if (!user) redirect("/signup");
  if (!company) redirect("/signup");
  switch (company.onboardingStep) {
    case "details":
      redirect("/onboarding/company");
    case "incorporation":
      redirect("/onboarding/incorporation");
    case "apps":
      redirect("/onboarding/apps");
    default:
      redirect("/brain");
  }
}
