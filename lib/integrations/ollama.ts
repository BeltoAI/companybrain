const HOST = process.env.OLLAMA_HOST || "http://127.0.0.1:11434";
const EMBED_MODEL = process.env.OLLAMA_EMBED_MODEL || "nomic-embed-text";
const CHAT_MODEL = process.env.OLLAMA_CHAT_MODEL || "llama3.2:3b";

export function ollamaModels() {
  return { embed: EMBED_MODEL, chat: CHAT_MODEL };
}

export async function ollamaStatus(): Promise<{
  reachable: boolean;
  embedModel: string;
  chatModel: string;
  hasEmbedModel?: boolean;
  hasChatModel?: boolean;
  installedModels?: string[];
  error?: string;
}> {
  try {
    const r = await fetch(`${HOST}/api/tags`, { signal: AbortSignal.timeout(2000) });
    if (!r.ok) return { reachable: false, embedModel: EMBED_MODEL, chatModel: CHAT_MODEL, error: `${r.status}` };
    const j = await r.json();
    const installed: string[] = (j.models ?? []).map((m: any) => m.name);
    return {
      reachable: true,
      embedModel: EMBED_MODEL,
      chatModel: CHAT_MODEL,
      hasEmbedModel: installed.some((m) => m === EMBED_MODEL || m.startsWith(EMBED_MODEL + ":")),
      hasChatModel: installed.some((m) => m === CHAT_MODEL || m.startsWith(CHAT_MODEL.split(":")[0] + ":")),
      installedModels: installed,
    };
  } catch (e: any) {
    return { reachable: false, embedModel: EMBED_MODEL, chatModel: CHAT_MODEL, error: String(e?.message ?? e) };
  }
}

export async function embed(text: string): Promise<number[]> {
  const r = await fetch(`${HOST}/api/embeddings`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: EMBED_MODEL, prompt: text }),
  });
  if (!r.ok) throw new Error(`Ollama embed failed: ${r.status} ${await r.text()}`);
  const j = await r.json();
  if (!Array.isArray(j.embedding)) throw new Error("Ollama returned no embedding");
  return j.embedding;
}

export async function ollamaChat(
  messages: { role: "system" | "user" | "assistant"; content: string }[],
  opts: { temperature?: number } = {}
): Promise<string> {
  const r = await fetch(`${HOST}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: CHAT_MODEL,
      messages,
      stream: false,
      options: {
        temperature: opts.temperature ?? 0.3,
      },
    }),
  });
  if (!r.ok) throw new Error(`Ollama chat failed: ${r.status} ${await r.text()}`);
  const j = await r.json();
  return j.message?.content ?? "";
}

export function cosineSim(a: number[], b: number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom === 0 ? 0 : dot / denom;
}
