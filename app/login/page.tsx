"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import BrainGraphic from "@/components/BrainGraphic";

export default function LoginPage() {
  const router = useRouter();
  const [form, setForm] = useState({ email: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (!res.ok) {
      setError("Invalid email or password");
      setLoading(false);
      return;
    }
    router.push("/");
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-5xl grid md:grid-cols-2 gap-6">
        <section className="bg-white rounded-4xl shadow-soft p-10 md:p-12">
          <div className="flex items-center gap-2 mb-10">
            <div className="w-2.5 h-2.5 rounded-full bg-electric" />
            <span className="text-sm tracking-wide text-ink/70">Belto</span>
          </div>
          <h1 className="text-3xl md:text-4xl font-medium leading-tight mb-2">Welcome back</h1>
          <p className="text-ink/60 mb-8">Sign in to your Company Brain.</p>

          <form onSubmit={onSubmit} className="space-y-4">
            <label className="block">
              <span className="block text-sm text-ink/70 mb-1.5">Email</span>
              <input
                required
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-4 py-3 rounded-2xl bg-cream border border-ink/10 focus:border-electric"
              />
            </label>
            <label className="block">
              <span className="block text-sm text-ink/70 mb-1.5">Password</span>
              <input
                required
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full px-4 py-3 rounded-2xl bg-cream border border-ink/10 focus:border-electric"
              />
            </label>

            {error && <p className="text-sm text-red-600">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 bg-electric text-white rounded-2xl py-3.5 font-medium hover:opacity-90 disabled:opacity-50 transition"
            >
              {loading ? "Signing in…" : "Sign in"}
            </button>
          </form>

          <p className="text-sm text-ink/60 mt-6">
            No account?{" "}
            <Link href="/signup" className="text-electric hover:underline">Create one</Link>
          </p>
        </section>

        <section className="hidden md:flex items-center justify-center bg-white rounded-4xl shadow-soft p-6">
          <div className="w-full aspect-square max-w-md">
            <BrainGraphic />
          </div>
        </section>
      </div>
    </main>
  );
}
