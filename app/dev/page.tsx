"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function DevPage() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ email?: string; password?: string; error?: string } | null>(null);

  async function seed() {
    setBusy(true);
    setResult(null);
    const res = await fetch("/api/dev/seed", { method: "POST" });
    const j = await res.json();
    setBusy(false);
    if (!res.ok) {
      setResult({ error: j.error ?? "Failed" });
      return;
    }
    setResult({ email: j.email, password: j.password });
  }

  return (
    <main className="min-h-screen p-10 flex items-center justify-center">
      <div className="bg-white rounded-4xl shadow-soft p-10 max-w-md w-full">
        <div className="flex items-center gap-2 mb-8">
          <div className="w-2.5 h-2.5 rounded-full bg-electric" />
          <span className="text-sm tracking-wide text-ink/70">Belto dev tools</span>
        </div>

        <h1 className="text-2xl font-medium mb-2">Create a test account</h1>
        <p className="text-ink/60 text-sm mb-8">
          Builds a fully onboarded admin account, seeds the 3 apps, and signs you in. Dev only.
        </p>

        <button
          onClick={seed}
          disabled={busy}
          className="w-full bg-electric text-white rounded-2xl py-3.5 font-medium hover:opacity-90 disabled:opacity-50"
        >
          {busy ? "Seeding…" : "Create & sign in"}
        </button>

        {result?.error && (
          <div className="mt-6 rounded-2xl bg-red-50 border border-red-200 p-4 text-sm text-red-700">
            {result.error}
          </div>
        )}

        {result?.email && (
          <div className="mt-6 rounded-2xl bg-cream p-4 text-sm space-y-2">
            <div><span className="text-ink/60">Email:</span> <span className="font-mono">{result.email}</span></div>
            <div><span className="text-ink/60">Password:</span> <span className="font-mono">{result.password}</span></div>
            <button
              onClick={() => router.push("/brain")}
              className="mt-2 w-full bg-ink text-cream rounded-2xl py-2.5 font-medium hover:opacity-90"
            >
              Open Company Brain →
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
