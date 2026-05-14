"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Status = "yes" | "not_yet" | "skip" | null;

export default function IncorporationPage() {
  const router = useRouter();
  const [status, setStatus] = useState<Status>(null);
  const [uploading, setUploading] = useState(false);
  const [uploaded, setUploaded] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  async function saveStatus(s: Exclude<Status, null>) {
    setStatus(s);
    await fetch("/api/company/incorporation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: s }),
    });
  }

  async function onUpload(type: string, file: File | null) {
    if (!file) return;
    setUploading(true);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("type", type);
    fd.append("name", file.name);
    const res = await fetch("/api/documents", { method: "POST", body: fd });
    if (res.ok) setUploaded((p) => [...p, `${type}: ${file.name}`]);
    setUploading(false);
  }

  async function onContinue() {
    setSaving(true);
    // Status already saved; just advance step server-side via incorporation endpoint
    await fetch("/api/company/incorporation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: status ?? "skip", advance: true }),
    });
    router.push("/onboarding/apps");
  }

  return (
    <main className="min-h-screen p-6 md:p-10">
      <Header step={2} />

      <div className="max-w-3xl mx-auto mt-8 bg-white rounded-4xl shadow-soft p-8 md:p-10">
        <h1 className="text-2xl md:text-3xl font-medium mb-2">Is your company already incorporated?</h1>
        <p className="text-ink/60 mb-8">Pick one. You can change this later.</p>

        <div className="grid sm:grid-cols-3 gap-3 mb-8">
          <Choice active={status === "yes"} onClick={() => saveStatus("yes")} label="Yes" />
          <Choice active={status === "not_yet"} onClick={() => saveStatus("not_yet")} label="Not yet" />
          <Choice active={status === "skip"} onClick={() => saveStatus("skip")} label="Skip" />
        </div>

        {status === "yes" && (
          <div className="space-y-4">
            <p className="text-sm text-ink/70">Upload documents. <span className="text-ink/50">Legal docs stay local.</span></p>
            <div className="grid sm:grid-cols-3 gap-3">
              <UploadField label="Articles" onChange={(f) => onUpload("articles", f)} />
              <UploadField label="EIN" onChange={(f) => onUpload("ein", f)} />
              <UploadField label="Founder docs" onChange={(f) => onUpload("founder_docs", f)} />
            </div>
            {uploaded.length > 0 && (
              <ul className="text-sm text-ink/70 space-y-1 mt-2">
                {uploaded.map((u, i) => (
                  <li key={i}>✓ {u} <span className="text-ink/40">— Local only</span></li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="mt-10 flex justify-end">
          <button
            onClick={onContinue}
            disabled={status === null || saving || uploading}
            className="bg-electric text-white rounded-2xl px-6 py-3 font-medium hover:opacity-90 disabled:opacity-40"
          >
            {saving ? "Saving…" : "Continue"}
          </button>
        </div>
      </div>
    </main>
  );
}

function Choice({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-2xl py-4 border transition text-center ${
        active ? "bg-ink text-cream border-ink" : "bg-cream border-ink/10 hover:border-ink/30"
      }`}
    >
      {label}
    </button>
  );
}

function UploadField({ label, onChange }: { label: string; onChange: (f: File | null) => void }) {
  return (
    <label className="block rounded-2xl bg-cream border border-ink/10 p-4 cursor-pointer hover:border-ink/30">
      <span className="block text-sm text-ink/70 mb-2">{label}</span>
      <input
        type="file"
        className="text-xs text-ink/70"
        onChange={(e) => onChange(e.target.files?.[0] ?? null)}
      />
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
