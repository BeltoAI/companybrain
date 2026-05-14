"use client";

import { useEffect, useState } from "react";
import { GmailCard, HubSpotCard, GitHubCard, LinearCard, NotionCard, StripeCard } from "@/components/ConnectCards";

interface Integ {
  provider: string;
  accountEmail?: string;
  accountLabel?: string;
}

export default function BrainAppsPage() {
  const [integs, setIntegs] = useState<Integ[]>([]);

  async function refresh() {
    const r = await fetch("/api/integrations/status").then((x) => x.json());
    setIntegs(r.integrations ?? []);
  }
  useEffect(() => { refresh(); }, []);

  const by = (p: string) => integs.find((i) => i.provider === p) ?? null;

  return (
    <main className="p-6 md:p-10 max-w-5xl">
      <h1 className="text-2xl md:text-3xl font-medium mb-2">Apps</h1>
      <p className="text-ink/60 mb-8">Connect what you use. The agent automatically uses connected apps.</p>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <HubSpotCard status={by("hubspot")} onChange={refresh} />
        <GmailCard status={by("gmail")} onChange={refresh} />
        <GitHubCard status={by("github")} onChange={refresh} />
        <LinearCard status={by("linear")} onChange={refresh} />
        <NotionCard status={by("notion")} onChange={refresh} />
        <StripeCard status={by("stripe")} onChange={refresh} />
      </div>
    </main>
  );
}
