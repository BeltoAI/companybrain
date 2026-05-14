import { dbConnect } from "@/lib/mongodb";
import { Integration } from "@/models/Integration";
import { decrypt } from "@/lib/encryption";

const NOTION_VERSION = "2022-06-28";

async function getToken(companyId: string): Promise<string> {
  await dbConnect();
  const integ = await Integration.findOne({ companyId, provider: "notion" });
  if (!integ?.accessToken) throw new Error("Notion is not connected");
  return decrypt(integ.accessToken);
}

async function notion(companyId: string, path: string, init: RequestInit = {}) {
  const token = await getToken(companyId);
  const r = await fetch(`https://api.notion.com/v1${path}`, {
    ...init,
    headers: {
      ...(init.headers || {}),
      Authorization: `Bearer ${token}`,
      "Notion-Version": NOTION_VERSION,
      "Content-Type": "application/json",
    },
  });
  if (!r.ok) throw new Error(`Notion ${path} ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.json();
}

export async function testToken(token: string) {
  const r = await fetch("https://api.notion.com/v1/users/me", {
    headers: { Authorization: `Bearer ${token}`, "Notion-Version": NOTION_VERSION },
  });
  if (!r.ok) throw new Error(`Notion rejected the token: ${r.status} ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  return { name: j.name as string, type: j.type as string };
}

export async function search(companyId: string, input: { query: string; limit?: number }) {
  const limit = Math.min(input.limit ?? 10, 25);
  const data = await notion(companyId, `/search`, {
    method: "POST",
    body: JSON.stringify({ query: input.query, page_size: limit }),
  });
  return (data.results ?? []).map((r: any) => ({
    id: r.id,
    object: r.object,
    title:
      r.properties?.title?.title?.[0]?.plain_text ??
      r.properties?.Name?.title?.[0]?.plain_text ??
      r.child_page?.title ??
      "(untitled)",
    url: r.url,
    lastEditedTime: r.last_edited_time,
  }));
}

export async function createPage(
  companyId: string,
  input: { parentPageId: string; title: string; content?: string }
) {
  if (!input.parentPageId || !input.title) throw new Error("parentPageId and title required");
  const blocks = input.content
    ? input.content
        .split("\n\n")
        .filter(Boolean)
        .map((p) => ({
          object: "block",
          type: "paragraph",
          paragraph: { rich_text: [{ type: "text", text: { content: p } }] },
        }))
    : [];

  const data = await notion(companyId, `/pages`, {
    method: "POST",
    body: JSON.stringify({
      parent: { page_id: input.parentPageId },
      properties: {
        title: [{ type: "text", text: { content: input.title } }],
      },
      children: blocks,
    }),
  });
  return { id: data.id, url: data.url };
}
