"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface Action {
  title: string;
  tool: string;
  input: any;
  app: string;
  requiresApproval: boolean;
}

interface Plan {
  summary: string;
  sourcesUsed: string[];
  routing: { source: string; mode: "Local" | "Cloud" }[];
  actions: Action[];
  requiresApproval: boolean;
  done?: boolean;
}

interface ExecResult {
  title: string;
  app: string;
  tool: string;
  ok: boolean;
  result?: any;
  error?: string;
}

interface Message {
  role: "user" | "assistant" | "system";
  content: string;
  plan?: Plan;
  approvalId?: string;
  approvalStatus?: "pending" | "approved" | "rejected";
  results?: ExecResult[];
  error?: string;
  source?: "local" | "agent";
  localSources?: { index: number; documentName: string; excerpt: string; score: number }[];
}

const MAX_AUTO_BATCHES = 6;

export default function ChatPanel({ defaultPrompt }: { defaultPrompt: string }) {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  const [autoMode, setAutoMode] = useState(false);
  const [taskGoal, setTaskGoal] = useState<string | null>(null);
  const [stopRequested, setStopRequested] = useState(false);

  function appendAssistant(plan: Plan, approvalId?: string) {
    setMessages((m) => [
      ...m,
      {
        role: "assistant",
        content: plan.summary || "Ready.",
        plan,
        approvalId,
        approvalStatus: approvalId ? "pending" : undefined,
      },
    ]);
  }

  async function submit(text: string) {
    if (!text.trim() || busy) return;
    setBusy(true);
    setStopRequested(false);
    setTaskGoal(autoMode ? text : null);
    setMessages((m) => [...m, { role: "user", content: text }]);
    setPrompt("");

    const res = await fetch("/api/chat/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: text }),
    });
    const j = await res.json();
    setBusy(false);

    if (!res.ok) {
      setMessages((m) => [...m, { role: "assistant", content: "", error: j.error ?? "Failed" }]);
      return;
    }

    if (j.source === "local") {
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          content: j.answer ?? "",
          source: "local",
          localSources: j.sources,
        },
      ]);
      return;
    }

    appendAssistant(j.plan, j.approvalId);
  }

  async function syncGmail() {
    if (busy) return;
    setBusy(true);
    setMessages((m) => [
      ...m,
      { role: "system", content: "Syncing Gmail and proposing HubSpot actions…" },
    ]);

    const res = await fetch("/api/integrations/gmail/sync", { method: "POST" });
    const j = await res.json();
    setBusy(false);

    if (!res.ok) {
      setMessages((m) => [...m, { role: "assistant", content: "", error: j.error ?? "Sync failed" }]);
      return;
    }
    appendAssistant(j.plan, j.approvalId);
  }

  async function decide(approvalId: string, decision: "approved" | "rejected", batchNum = 1) {
    setBusy(true);
    const res = await fetch(`/api/approvals/${approvalId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        decision,
        continueTask: decision === "approved" && autoMode && !!taskGoal && !stopRequested && batchNum < MAX_AUTO_BATCHES,
        originalGoal: taskGoal ?? undefined,
      }),
    });
    const j = await res.json();
    setBusy(false);

    if (!res.ok) {
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          content: "",
          error: `Approval request failed: ${j.error ?? res.statusText}`,
        },
      ]);
      return;
    }

    setMessages((m) =>
      m.map((msg) =>
        msg.approvalId === approvalId
          ? { ...msg, approvalStatus: decision, results: j.results ?? [] }
          : msg
      )
    );
    router.refresh();

    if (decision === "approved" && j.nextPlan) {
      appendAssistant(j.nextPlan, j.nextApprovalId ?? undefined);
      if (j.nextPlan.done || !j.nextApprovalId) {
        setTaskGoal(null);
        return;
      }
      // Auto-approve loop is not auto — user still clicks Approve on next batch.
      // (If we wanted fully unattended runs, this is where it'd loop.)
    }
  }

  function stopTask() {
    setStopRequested(true);
    setTaskGoal(null);
    setMessages((m) => [...m, { role: "system", content: "Task stopped." }]);
  }

  return (
    <div className="flex flex-col gap-6 min-w-0 min-h-[calc(100vh-7rem)]">
      <div className="flex items-center justify-between gap-3 flex-wrap sticky top-0 -mt-2 pt-2 pb-2 bg-cream z-10">
        <label className="flex items-center gap-2 text-sm text-ink/70 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={autoMode}
            onChange={(e) => setAutoMode(e.target.checked)}
            className="rounded accent-electric"
          />
          Autonomous task mode
        </label>
        <div className="flex gap-2">
          {taskGoal && (
            <button
              onClick={stopTask}
              className="rounded-full bg-red-100 text-red-700 px-4 py-1.5 text-sm hover:bg-red-200"
            >
              Stop task
            </button>
          )}
          <button
            onClick={syncGmail}
            disabled={busy}
            className="rounded-full bg-ink text-cream px-4 py-1.5 text-sm hover:opacity-90 disabled:opacity-50"
          >
            Sync Gmail → HubSpot
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {messages.length === 0 && (
          <div className="bg-white rounded-4xl shadow-soft p-6">
            <p className="text-ink/70 mb-3">Try this:</p>
            <button
              onClick={() => submit(defaultPrompt)}
              className="rounded-2xl bg-cream border border-ink/10 hover:border-electric px-4 py-3 text-left w-full"
            >
              {defaultPrompt}
            </button>
            <p className="text-xs text-ink/50 mt-3">
              Turn on <b>Autonomous task mode</b> to give a longer goal — agent will keep proposing
              batches of work for you to approve until done.
            </p>
          </div>
        )}

        {messages.map((m, i) => {
          // Compute the approval card's batch number (1-indexed) among assistants with approvalId
          const batchNum = messages.slice(0, i + 1).filter((x) => x.approvalId).length;
          return (
            <div key={i} className="min-w-0">
              {m.role === "user" ? (
                <div className="flex justify-end">
                  <div className="bg-ink text-cream rounded-3xl rounded-br-md px-5 py-3 max-w-[80%] break-words">
                    {m.content}
                  </div>
                </div>
              ) : m.role === "system" ? (
                <div className="text-center text-xs text-ink/50">{m.content}</div>
              ) : (
                <div className="space-y-3 min-w-0">
                  {m.error ? (
                    <div className="bg-red-50 border border-red-200 rounded-3xl px-5 py-4 max-w-full text-sm text-red-700 whitespace-pre-wrap break-words">
                      {m.error}
                    </div>
                  ) : (
                    <>
                      <div className="bg-white rounded-3xl rounded-bl-md shadow-softer px-5 py-4 max-w-full">
                        {m.source === "local" ? (
                          <div className="flex items-center gap-1.5 mb-2">
                            <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-lime/40 text-ink">
                              Local
                            </span>
                            <span className="text-[10px] text-ink/40">on your Mac, via Ollama</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 mb-2">
                            <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-electric/10 text-electric">
                              Cloud
                            </span>
                            <span className="text-[10px] text-ink/40">Claude with tools</span>
                          </div>
                        )}
                        <p className="text-ink break-words whitespace-pre-wrap">{m.content}</p>
                        {m.plan && m.plan.sourcesUsed?.length > 0 && (
                          <div className="mt-3 text-xs text-ink/60">
                            Sources: {m.plan.sourcesUsed.join(", ")}
                          </div>
                        )}
                        {m.localSources && m.localSources.length > 0 && (
                          <div className="mt-3 space-y-1.5">
                            {m.localSources.map((s) => (
                              <details key={s.index} className="text-xs text-ink/70 bg-cream rounded-xl px-3 py-2">
                                <summary className="cursor-pointer">
                                  [{s.index}] {s.documentName}{" "}
                                  <span className="text-ink/40">— {Math.round(s.score * 100)}% match</span>
                                </summary>
                                <p className="mt-2 text-ink/60 break-words whitespace-pre-wrap">{s.excerpt}…</p>
                              </details>
                            ))}
                          </div>
                        )}
                      </div>
                      {m.plan && m.approvalId && (
                        <ApprovalCard
                          plan={m.plan}
                          status={m.approvalStatus ?? "pending"}
                          results={m.results}
                          onDecide={(d) => decide(m.approvalId!, d, batchNum)}
                        />
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {busy && (
          <div className="text-center text-xs text-ink/40">Agent working…</div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(prompt);
        }}
        className="bg-white rounded-4xl shadow-soft p-2 flex items-center gap-2 min-w-0 sticky bottom-4 mt-auto z-10"
      >
        <input
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={autoMode ? "Give the agent a goal…" : "Ask Belto to prepare work…"}
          className="flex-1 min-w-0 px-4 py-3 bg-transparent text-ink placeholder:text-ink/40"
        />
        <button
          type="submit"
          disabled={busy || !prompt.trim()}
          className="bg-electric text-white rounded-3xl px-5 py-2.5 font-medium hover:opacity-90 disabled:opacity-40 shrink-0"
        >
          {busy ? "Thinking…" : autoMode ? "Start task" : "Send"}
        </button>
      </form>
    </div>
  );
}

function ApprovalCard({
  plan,
  status,
  results,
  onDecide,
}: {
  plan: Plan;
  status: "pending" | "approved" | "rejected";
  results?: ExecResult[];
  onDecide: (d: "approved" | "rejected") => void;
}) {
  if (plan.done && plan.actions.length === 0) {
    return (
      <div className="bg-lime/30 rounded-3xl px-5 py-4 max-w-full text-sm">
        ✓ Task complete — {plan.summary}
      </div>
    );
  }

  // Find result for an action by index/title match
  const resultForAction = (title: string, idx: number): ExecResult | undefined => {
    if (!results) return undefined;
    return results[idx] ?? results.find((r) => r.title === title);
  };

  const anyFailed = results?.some((r) => !r.ok) ?? false;
  const allSucceeded = results && results.length > 0 && results.every((r) => r.ok);

  return (
    <div className="bg-white border border-ink/5 rounded-4xl shadow-soft p-6 max-w-full min-w-0">
      <div className="flex items-center justify-between mb-1 gap-2">
        <h3 className="text-lg font-medium">
          {status === "approved" ? (allSucceeded ? "Done" : anyFailed ? "Partially done" : "Approve changes") : "Approve changes"}
        </h3>
        <span
          className={`text-[10px] uppercase tracking-wider px-2 py-1 rounded-full shrink-0 ${
            status === "approved" && allSucceeded
              ? "bg-lime/40"
              : status === "approved" && anyFailed
              ? "bg-yellow-100 text-yellow-800"
              : status === "rejected"
              ? "bg-red-100 text-red-700"
              : "bg-electric/10 text-electric"
          }`}
        >
          {status === "approved" && anyFailed ? "had errors" : status}
        </span>
      </div>
      <p className="text-sm text-ink/60 mb-4">
        {status === "pending" ? "Nothing changes until you approve." : "Execution results below."}
      </p>

      <ul className="space-y-2 mb-5">
        {plan.actions.length === 0 ? (
          <li className="text-sm text-ink/50">No actions proposed.</li>
        ) : (
          plan.actions.map((a, i) => {
            const r = resultForAction(a.title, i);
            return (
              <li key={i} className="rounded-2xl bg-cream px-4 py-3 min-w-0">
                <div className="flex items-start justify-between gap-3 min-w-0">
                  <span className="text-sm break-words min-w-0 flex items-start gap-2">
                    {r ? (
                      <span className={r.ok ? "text-green-700" : "text-red-700"}>
                        {r.ok ? "✓" : "✕"}
                      </span>
                    ) : null}
                    <span>{a.title}</span>
                  </span>
                  <span className="text-[11px] text-ink/50 shrink-0">{a.app}</span>
                </div>

                {/* Action input (pre-approval preview) */}
                {!r && a.tool === "send_email" && a.input ? (
                  <div className="mt-2 space-y-1.5 text-xs min-w-0">
                    <div className="break-words"><span className="text-ink/50">To: </span><span className="text-ink">{a.input.to}</span></div>
                    {a.input.cc && <div className="break-words"><span className="text-ink/50">Cc: </span><span className="text-ink">{a.input.cc}</span></div>}
                    <div className="break-words"><span className="text-ink/50">Subject: </span><span className="text-ink">{a.input.subject}</span></div>
                    <div className="mt-1.5 whitespace-pre-wrap break-words text-ink/80 bg-white rounded-xl p-3 border border-ink/5">
                      {a.input.body}
                    </div>
                  </div>
                ) : !r && a.input && Object.keys(a.input).length > 0 ? (
                  <pre className="mt-2 text-[10px] text-ink/50 overflow-x-auto whitespace-pre-wrap break-words">
                    {JSON.stringify(a.input, null, 2)}
                  </pre>
                ) : null}

                {/* Post-execution result */}
                {r && (
                  <div className="mt-2 text-xs">
                    {r.ok ? (
                      <details>
                        <summary className="cursor-pointer text-green-700/70">Done — see details</summary>
                        <pre className="mt-1 text-[10px] text-ink/60 overflow-x-auto whitespace-pre-wrap break-words bg-white rounded-xl p-2">
                          {JSON.stringify(r.result, null, 2)}
                        </pre>
                      </details>
                    ) : (
                      <div className="text-red-700 break-words whitespace-pre-wrap bg-red-50 border border-red-200 rounded-xl p-2">
                        {r.error}
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })
        )}
      </ul>

      {status === "pending" && plan.actions.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          <button
            onClick={() => onDecide("approved")}
            className="bg-electric text-white rounded-2xl px-5 py-2.5 font-medium hover:opacity-90"
          >
            Approve & run
          </button>
          <button
            onClick={() => onDecide("rejected")}
            className="bg-cream border border-ink/10 rounded-2xl px-5 py-2.5 hover:border-ink/30 text-ink/80"
          >
            Reject
          </button>
        </div>
      )}
    </div>
  );
}
