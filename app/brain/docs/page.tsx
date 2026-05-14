"use client";

import { useEffect, useState } from "react";

interface Doc {
  _id: string;
  name: string;
  type: string;
  chunkCount: number;
  createdAt: string;
}

interface OllamaStatus {
  reachable: boolean;
  embedModel: string;
  chatModel: string;
  hasEmbedModel?: boolean;
  hasChatModel?: boolean;
  error?: string;
}

interface Source {
  index: number;
  documentName: string;
  excerpt: string;
  score: number;
}

export default function BrainDocsPage() {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [ollama, setOllama] = useState<OllamaStatus | null>(null);

  const [query, setQuery] = useState("");
  const [asking, setAsking] = useState(false);
  const [answer, setAnswer] = useState<string | null>(null);
  const [sources, setSources] = useState<Source[]>([]);
  const [askError, setAskError] = useState<string | null>(null);

  async function refresh() {
    const [d, o] = await Promise.all([
      fetch("/api/documents").then((r) => r.json()),
      fetch("/api/ollama/status").then((r) => r.json()),
    ]);
    setDocs(d.docs ?? []);
    setOllama(o);
    setLoading(false);
  }

  useEffect(() => {
    refresh();
  }, []);

  async function upload(file: File) {
    setUploading(true);
    setUploadError(null);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("name", file.name);
    fd.append("type", "general");
    const res = await fetch("/api/documents", { method: "POST", body: fd });
    const j = await res.json();
    setUploading(false);
    if (j.indexError) setUploadError(j.indexError);
    refresh();
  }

  async function remove(id: string) {
    await fetch(`/api/documents/${id}`, { method: "DELETE" });
    refresh();
  }

  async function ask() {
    if (!query.trim() || asking) return;
    setAsking(true);
    setAnswer(null);
    setSources([]);
    setAskError(null);
    const r = await fetch("/api/docs/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: query.trim() }),
    });
    const j = await r.json();
    setAsking(false);
    if (!r.ok) {
      setAskError(j.error ?? "Failed");
      return;
    }
    setAnswer(j.answer);
    setSources(j.sources ?? []);
  }

  const localReady = ollama?.reachable && ollama?.hasEmbedModel && ollama?.hasChatModel;

  return (
    <main className="p-6 md:p-10 max-w-3xl">
      <h1 className="text-2xl md:text-3xl font-medium mb-2">Docs</h1>
      <p className="text-ink/60 mb-6">
        Upload company documents. Belto indexes them locally with Ollama. You can ask questions about them — answers are also generated locally, nothing leaves your machine.
      </p>

      <OllamaBanner status={ollama} />

      {/* Ask the docs */}
      {docs.length > 0 && (
        <div className="bg-white rounded-3xl shadow-soft p-5 mt-6 mb-6">
          <h2 className="text-sm uppercase tracking-wider text-ink/50 mb-3">Ask your docs (local)</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask();
            }}
            className="flex gap-2"
          >
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="What does the document say about…"
              className="flex-1 min-w-0 px-4 py-2.5 rounded-2xl bg-cream border border-ink/10 text-sm focus:border-electric focus:outline-none"
            />
            <button
              type="submit"
              disabled={asking || !query.trim() || !localReady}
              className="bg-electric text-white rounded-2xl px-4 py-2.5 text-sm font-medium hover:opacity-90 disabled:opacity-40 shrink-0"
            >
              {asking ? "Thinking…" : "Ask"}
            </button>
          </form>

          {!localReady && (
            <p className="text-xs text-ink/50 mt-2">
              Local Q&amp;A needs Ollama running with both an embedding model and a chat model.
            </p>
          )}

          {askError && (
            <div className="mt-4 rounded-2xl bg-red-50 border border-red-200 p-4 text-sm text-red-700 whitespace-pre-wrap break-words">
              {askError}
            </div>
          )}

          {answer && (
            <div className="mt-4 space-y-3">
              <div className="rounded-2xl bg-cream px-4 py-3 text-sm text-ink whitespace-pre-wrap break-words">
                {answer}
              </div>
              {sources.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs uppercase tracking-wider text-ink/50">Sources</div>
                  {sources.map((s) => (
                    <details key={s.index} className="text-xs text-ink/70 bg-cream rounded-xl px-3 py-2">
                      <summary className="cursor-pointer">
                        [{s.index}] {s.documentName} <span className="text-ink/40">— {Math.round(s.score * 100)}% match</span>
                      </summary>
                      <p className="mt-2 text-ink/60 break-words whitespace-pre-wrap">{s.excerpt}…</p>
                    </details>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Upload */}
      <label className="inline-block bg-white rounded-3xl shadow-soft p-5 mb-6 cursor-pointer hover:shadow-md transition">
        <span className="block text-sm text-ink/70 mb-2">
          {uploading ? "Uploading & indexing locally…" : "Upload a document (.pdf, .docx, .txt, .md)"}
        </span>
        <input
          type="file"
          className="text-xs text-ink/70"
          disabled={uploading}
          accept=".pdf,.docx,.txt,.md,.csv"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) upload(f);
          }}
        />
      </label>

      {uploadError && (
        <div className="mb-6 rounded-2xl bg-red-50 border border-red-200 p-4 text-sm text-red-700">
          {uploadError}
        </div>
      )}

      {loading ? (
        <p className="text-ink/50 text-sm">Loading…</p>
      ) : docs.length === 0 ? (
        <p className="text-ink/50 text-sm">No documents yet.</p>
      ) : (
        <div className="bg-white rounded-3xl shadow-softer divide-y divide-ink/5">
          {docs.map((d) => (
            <div key={d._id} className="flex items-center justify-between gap-3 px-5 py-4">
              <div className="min-w-0">
                <div className="text-sm text-ink truncate">{d.name}</div>
                <div className="text-xs text-ink/50 mt-0.5">
                  {d.chunkCount > 0
                    ? `${d.chunkCount} chunks indexed locally`
                    : "not indexed (Ollama unavailable when uploaded)"}
                  {" · "}
                  {new Date(d.createdAt).toLocaleDateString()}
                </div>
              </div>
              <button
                onClick={() => remove(d._id)}
                className="text-xs text-ink/50 hover:text-red-600 shrink-0"
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}

function OllamaBanner({ status }: { status: OllamaStatus | null }) {
  if (!status) return null;

  if (!status.reachable) {
    return (
      <div className="rounded-2xl bg-yellow-50 border border-yellow-200 px-4 py-3 text-sm text-yellow-900">
        <p className="font-medium mb-2">Ollama isn't running.</p>
        <pre className="text-xs bg-white p-2 rounded">{`brew install ollama
ollama serve &
ollama pull nomic-embed-text
ollama pull llama3.2:3b`}</pre>
      </div>
    );
  }

  const missing: string[] = [];
  if (!status.hasEmbedModel) missing.push(status.embedModel);
  if (!status.hasChatModel) missing.push(status.chatModel);

  if (missing.length > 0) {
    return (
      <div className="rounded-2xl bg-yellow-50 border border-yellow-200 px-4 py-3 text-sm text-yellow-900">
        <p className="mb-2">Ollama is running, but missing model{missing.length > 1 ? "s" : ""}:</p>
        <pre className="text-xs bg-white p-2 rounded">
          {missing.map((m) => `ollama pull ${m}`).join("\n")}
        </pre>
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-lime/30 px-4 py-3 text-sm">
      ✓ Local stack ready — embeddings: <span className="font-mono">{status.embedModel}</span>, chat:{" "}
      <span className="font-mono">{status.chatModel}</span>
    </div>
  );
}
