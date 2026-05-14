"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import BrainGraphic from "@/components/BrainGraphic";

export default function CompanyDetailsPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: "",
    description: "",
    customers: "",
    firstJob: "Set up my sales workflow and draft a launch post.",
  });
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await fetch("/api/company/details", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) router.push("/onboarding/incorporation");
    else setLoading(false);
  }

  return (
    <main className="min-h-screen p-6 md:p-10">
      <Header step={1} />
      <div className="max-w-5xl mx-auto grid md:grid-cols-[1.2fr_1fr] gap-6 mt-8">
        <section className="bg-white rounded-4xl shadow-soft p-8 md:p-10">
          <h1 className="text-2xl md:text-3xl font-medium mb-2">Tell Belto about your company</h1>
          <p className="text-ink/60 mb-8">Short answers are fine.</p>

          <form onSubmit={onSubmit} className="space-y-4">
            <Field label="Company name">
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="input"
              />
            </Field>
            <Field label="What does the company do?">
              <textarea
                required
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="input"
              />
            </Field>
            <Field label="Who are your customers?">
              <textarea
                required
                rows={2}
                value={form.customers}
                onChange={(e) => setForm({ ...form, customers: e.target.value })}
                className="input"
              />
            </Field>
            <Field label="What should Belto help with first?">
              <textarea
                required
                rows={2}
                value={form.firstJob}
                onChange={(e) => setForm({ ...form, firstJob: e.target.value })}
                className="input"
              />
            </Field>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 bg-electric text-white rounded-2xl px-6 py-3 font-medium hover:opacity-90 disabled:opacity-50"
            >
              {loading ? "Saving…" : "Continue"}
            </button>
          </form>
        </section>

        <aside className="hidden md:flex flex-col gap-4">
          <div className="bg-white rounded-4xl shadow-soft p-4 aspect-square">
            <BrainGraphic />
          </div>
          <div className="bg-white rounded-4xl shadow-soft p-6">
            <p className="text-sm text-ink/60">
              Belto uses these answers to prepare your first actions across HubSpot, Slack and your docs.
            </p>
          </div>
        </aside>
      </div>

      <style jsx>{`
        .input {
          width: 100%;
          padding: 0.85rem 1rem;
          border-radius: 1rem;
          background: #f7f1df;
          border: 1px solid rgba(16, 16, 16, 0.08);
        }
        .input:focus { border-color: #1647ff; outline: none; }
      `}</style>
    </main>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-sm text-ink/70 mb-1.5">{label}</span>
      {children}
    </label>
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
