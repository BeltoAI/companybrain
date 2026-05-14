import { dbConnect } from "@/lib/mongodb";
import { Integration } from "@/models/Integration";
import { decrypt } from "@/lib/encryption";

async function getToken(companyId: string): Promise<string> {
  await dbConnect();
  const integ = await Integration.findOne({ companyId, provider: "github" });
  if (!integ?.accessToken) throw new Error("GitHub is not connected");
  return decrypt(integ.accessToken);
}

async function gh(companyId: string, path: string, init: RequestInit = {}) {
  const token = await getToken(companyId);
  const r = await fetch(`https://api.github.com${path}`, {
    ...init,
    headers: {
      ...(init.headers || {}),
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  if (!r.ok) {
    const txt = await r.text();
    throw new Error(`GitHub ${path} ${r.status}: ${txt.slice(0, 200)}`);
  }
  return r.json();
}

export async function testToken(token: string) {
  const r = await fetch("https://api.github.com/user", {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
    },
  });
  if (!r.ok) throw new Error(`GitHub rejected the token: ${r.status} ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  return { login: j.login as string, name: j.name as string | null };
}

export async function listRepos(companyId: string, opts: { limit?: number } = {}) {
  const limit = Math.min(opts.limit ?? 10, 50);
  const data = await gh(companyId, `/user/repos?per_page=${limit}&sort=updated`);
  return data.map((r: any) => ({
    fullName: r.full_name,
    private: r.private,
    description: r.description,
    updatedAt: r.updated_at,
  }));
}

export async function listIssues(
  companyId: string,
  input: { repo: string; state?: "open" | "closed" | "all"; limit?: number }
) {
  const limit = Math.min(input.limit ?? 10, 30);
  const state = input.state ?? "open";
  const data = await gh(
    companyId,
    `/repos/${input.repo}/issues?state=${state}&per_page=${limit}`
  );
  return (data ?? []).map((i: any) => ({
    number: i.number,
    title: i.title,
    state: i.state,
    user: i.user?.login,
    url: i.html_url,
    body: (i.body ?? "").slice(0, 500),
  }));
}

export async function createIssue(
  companyId: string,
  input: { repo: string; title: string; body?: string; labels?: string[] }
) {
  if (!input.repo || !input.title) throw new Error("repo and title required");
  const data = await gh(companyId, `/repos/${input.repo}/issues`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: input.title,
      body: input.body ?? "",
      labels: input.labels,
    }),
  });
  return { number: data.number, url: data.html_url };
}

export async function commentOnIssue(
  companyId: string,
  input: { repo: string; number: number; body: string }
) {
  if (!input.repo || !input.number || !input.body) throw new Error("repo, number, body required");
  const data = await gh(
    companyId,
    `/repos/${input.repo}/issues/${input.number}/comments`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: input.body }),
    }
  );
  return { id: data.id, url: data.html_url };
}
