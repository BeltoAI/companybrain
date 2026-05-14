"use client";

import { useEffect, useState } from "react";

interface Log {
  _id: string;
  eventType: string;
  message: string;
  appName?: string;
  routingMode?: "local" | "cloud" | "";
  status?: string;
  createdAt: string;
}

const LABELS: Record<string, string> = {
  signup: "Sign up",
  company_details_saved: "Company details saved",
  incorporation_saved: "Incorporation answer saved",
  onboarding_completed: "Entered Company Brain",
  document_uploaded: "Document uploaded",
  app_connected: "App connected",
  app_setup_requested: "Account setup requested",
  prompt_submitted: "Prompt submitted",
  actions_proposed: "Actions proposed",
  actions_approved: "Actions approved",
  actions_rejected: "Actions rejected",
  simulated_edit_completed: "Edit completed (simulated)",
};

export default function BrainAuditPage() {
  const [logs, setLogs] = useState<Log[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const r = await fetch("/api/audit");
      const j = await r.json();
      setLogs(j.logs ?? []);
      setLoading(false);
    })();
  }, []);

  return (
    <main className="p-6 md:p-10">
      <h1 className="text-2xl md:text-3xl font-medium mb-2">Audit</h1>
      <p className="text-ink/60 mb-8">Everything Belto did, in order.</p>

      {loading ? (
        <p className="text-ink/50 text-sm">Loading…</p>
      ) : logs.length === 0 ? (
        <p className="text-ink/50 text-sm">No events yet.</p>
      ) : (
        <ol className="space-y-3 max-w-3xl">
          {logs.map((l) => (
            <li key={l._id} className="bg-white rounded-2xl shadow-softer px-5 py-4">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-sm text-ink">
                    {LABELS[l.eventType] ?? l.eventType}
                  </div>
                  {l.message && (
                    <div className="text-xs text-ink/60 mt-1 break-words">{l.message}</div>
                  )}
                  <div className="text-[11px] text-ink/40 mt-1.5">
                    {new Date(l.createdAt).toLocaleString()}
                    {l.appName ? ` · ${l.appName}` : ""}
                  </div>
                </div>
                {l.routingMode && (
                  <span
                    className={`shrink-0 text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full h-fit ${
                      l.routingMode === "local"
                        ? "bg-lime/40 text-ink"
                        : "bg-electric/10 text-electric"
                    }`}
                  >
                    {l.routingMode}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </main>
  );
}
