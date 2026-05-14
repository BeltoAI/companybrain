"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import BrainGraphic from "@/components/BrainGraphic";

export default function SignupPage() {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      setError(j.error ?? "Could not sign up");
      setLoading(false);
      return;
    }
    router.push("/onboarding/company");
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-5xl grid md:grid-cols-2 gap-6">
        {/* Form card */}
        <section className="bg-white rounded-4xl shadow-soft p-10 md:p-12">
          <div className="flex items-center gap-2 mb-10">
            <div className="w-2.5 h-2.5 rounded-full bg-electric" />
            <span className="text-sm tracking-wide text-ink/70">Belto</span>
          </div>
          <h1 className="text-3xl md:text-4xl font-medium leading-tight mb-2">
            Create your Company Brain
          </h1>
          <p className="text-ink/60 mb-8">Company brain that runs your business.</p>

          <form onSubmit={onSubmit} className="space-y-4">
            <Field label="Name">
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="input"
                placeholder="Jane Founder"
              />
            </Field>
            <Field label="Work email">
              <input
                required
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="input"
                placeholder="jane@company.com"
              />
            </Field>
            <Field label="Password">
              <input
                required
                type="password"
                minLength={8}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="input"
                placeholder="At least 8 characters"
              />
            </Field>

            {error && <p className="text-sm text-red-600">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 bg-electric text-white rounded-2xl py-3.5 font-medium hover:opacity-90 disabled:opacity-50 transition"
            >
              {loading ? "Creating…" : "Create Company Brain"}
            </button>
          </form>

          <p className="text-sm text-ink/60 mt-6">
            Already have one?{" "}
            <Link href="/login" className="text-electric hover:underline">Log in</Link>
          </p>
        </section>

        {/* Visual */}
        <section className="hidden md:flex items-center justify-center bg-white rounded-4xl shadow-soft p-6">
          <div className="w-full aspect-square max-w-md">
            <BrainGraphic />
          </div>
        </section>
      </div>

      <style jsx>{`
        .input {
          width: 100%;
          padding: 0.85rem 1rem;
          border-radius: 1rem;
          background: #f7f1df;
          border: 1px solid rgba(16, 16, 16, 0.08);
          color: #101010;
        }
        .input:focus { border-color: #1647ff; }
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
