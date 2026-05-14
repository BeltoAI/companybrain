interface ResultRow {
  title: string;
  app: string;
  tool: string;
  ok: boolean;
  error?: string;
  result?: any;
}

const PROVIDER_LABELS: Record<string, string> = {
  hubspot: "HubSpot",
  gmail: "Gmail",
  github: "GitHub",
  linear: "Linear",
  notion: "Notion",
  stripe: "Stripe",
};

export default function RightPanel({
  integrations,
  latestResults,
  latestStatus,
}: {
  integrations: { provider: string; accountEmail?: string; accountLabel?: string }[];
  latestResults: ResultRow[];
  latestStatus: "pending" | "approved" | "rejected" | null;
}) {
  return (
    <div className="space-y-4 min-w-0">
      <Box title="Connected">
        {integrations.length === 0 ? (
          <p className="text-sm text-ink/60">No apps connected yet. Open the Apps tab.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {integrations.map((i) => (
              <li key={i.provider} className="flex justify-between gap-2 min-w-0">
                <span className="shrink-0">{PROVIDER_LABELS[i.provider] ?? i.provider}</span>
                <span className="text-ink/60 truncate text-right">
                  {i.accountEmail || i.accountLabel || "Connected"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Box>

      <Box title="Latest edits">
        {latestStatus !== "approved" ? (
          <p className="text-sm text-ink/60">No changes yet</p>
        ) : latestResults.length === 0 ? (
          <p className="text-sm text-ink/60">Approved, no results recorded.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {latestResults.map((r, i) => (
              <li key={i} className="flex justify-between gap-2 min-w-0">
                <span className={`truncate ${r.ok ? "text-ink" : "text-red-600"}`}>
                  {r.ok ? "✓" : "✕"} {r.title}
                </span>
                <span className="text-ink/50 text-xs shrink-0">{r.app}</span>
              </li>
            ))}
          </ul>
        )}
      </Box>
    </div>
  );
}

function Box({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-3xl shadow-softer p-5 min-w-0">
      <h3 className="text-xs uppercase tracking-wider text-ink/50 mb-3">{title}</h3>
      {children}
    </div>
  );
}
