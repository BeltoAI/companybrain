"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { GmailCard, HubSpotCard, GitHubCard, LinearCard, NotionCard, StripeCard } from "@/components/ConnectCards";

interface Integ {
  provider: string;
  accountEmail?: string;
  accountLabel?: string;
}

export default function OnboardingAppsPage() {
  const router = useRouter();
  const [integs, setIntegs] = useState<Integ[]>([]);
  const [loading, setLoading] = useState(true);
  const [advancing, setAdvancing] = useState(false);

  async function refresh() {
    const r = await fetch("/api/integrations/status").then((x) => x.json());
    setIntegs(r.integrations ?? []);
    setLoading(false);
  }
  useEffect(() => { refresh(); }, []);

  async function enterBrain() {
    setAdvancing(true);
    await fetch("/api/company/incorporation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ finishOnboarding: true }),
    });
    router.push("/brain");
  }

  const by = (p: string) => integs.find((i) => i.provider === p) ?? null;

  return (
    <main className="min-h-screen p-6 md:p-10">
      <Header step={3} />
      <div className="max-w-5xl mx-auto mt-8">
        <h1 className="text-2xl md:text-3xl font-medium mb-2">Connect your apps</h1>
        <p className="text-ink/60 mb-8">Skip any you don't have — you can connect later.</p>

        {loading ? (
          <div className="text-ink/50">Loading…</div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <HubSpotCard status={by("hubspot")} onChange={refresh} />
            <GmailCard status={by("gmail")} onChange={refresh} />
            <GitHubCard status={by("github")} onChange={refresh} />
            <LinearCard status={by("linear")} onChange={refresh} />
            <NotionCard status={by("notion")} onChange={refresh} />
            <StripeCard status={by("stripe")} onChange={refresh} />
          </div>
        )}

        <div className="mt-10 flex justify-end">
          <button onClick={enterBrain} disabled={advancing} className="bg-electric text-white rounded-2xl px-6 py-3 font-medium hover:opacity-90 disabled:opacity-50">
            {advancing ? "Opening…" : "Enter Company Brain"}
          </button>
        </div>
      </div>
    </main>
  );
}

function Header({ step }: { step: number }) {
  return (
    <header className="max-w-5xl mx-auto flex items-center justify-between">
      <div className="flex items-center gap-2">
        <div className="w-2.5 h-2.5 rounded-full bg-electric" />
        <span className="text-sm tracking-wide text-ink/70">Belto</span>
      </div>
      <div className="text-sm text-ink/60">Step {step} of 3</div>
    </header>
  );
}
