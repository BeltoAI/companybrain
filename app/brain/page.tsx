import { Approval } from "@/models/Approval";
import { Integration } from "@/models/Integration";
import { dbConnect } from "@/lib/mongodb";
import { requireContext } from "@/lib/auth";
import ChatPanel from "@/components/ChatPanel";
import RightPanel from "@/components/RightPanel";

export const dynamic = "force-dynamic";

export default async function BrainPage() {
  const { company } = await requireContext();
  await dbConnect();

  const integs = await Integration.find({ companyId: company._id }).lean();
  const latestApproval = await Approval.findOne({ companyId: company._id }).sort({ createdAt: -1 }).lean();

  const integrations = integs.map((i: any) => ({
    provider: i.provider,
    accountEmail: i.accountEmail,
  }));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] min-h-screen">
      <section className="p-6 md:p-10 min-w-0">
        <header className="mb-8">
          <h1 className="text-3xl md:text-4xl font-medium leading-tight">Belto Company Brain</h1>
          <p className="text-ink/60 mt-1">Ask. Review. Approve.</p>
        </header>
        <ChatPanel defaultPrompt={company.firstJob || "Set up my sales workflow and draft a launch post."} />
      </section>

      <aside className="border-l border-ink/5 p-6 bg-white/40 min-w-0 sticky top-0 h-screen overflow-y-auto self-start">
        <RightPanel
          integrations={integrations}
          latestStatus={(latestApproval?.status as any) ?? null}
          latestResults={(latestApproval as any)?.results ?? []}
        />
      </aside>
    </div>
  );
}
