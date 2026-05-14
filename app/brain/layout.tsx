import { redirect } from "next/navigation";
import { getCurrentContext } from "@/lib/auth";
import Sidebar from "@/components/Sidebar";

export default async function BrainLayout({ children }: { children: React.ReactNode }) {
  const { user, company } = await getCurrentContext();
  if (!user || !company) redirect("/signup");
  if (company.onboardingStep !== "done") redirect("/");

  return (
    <div className="min-h-screen flex">
      <Sidebar userName={user.name} companyName={company.name || "Your company"} />
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  );
}
