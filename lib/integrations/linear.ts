import { dbConnect } from "@/lib/mongodb";
import { Integration } from "@/models/Integration";
import { decrypt } from "@/lib/encryption";

async function getToken(companyId: string): Promise<string> {
  await dbConnect();
  const integ = await Integration.findOne({ companyId, provider: "linear" });
  if (!integ?.accessToken) throw new Error("Linear is not connected");
  return decrypt(integ.accessToken);
}

async function lq(companyId: string, query: string, variables: any = {}) {
  const token = await getToken(companyId);
  const r = await fetch("https://api.linear.app/graphql", {
    method: "POST",
    headers: { Authorization: token, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  if (!r.ok) throw new Error(`Linear ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  if (j.errors) throw new Error(`Linear: ${JSON.stringify(j.errors).slice(0, 200)}`);
  return j.data;
}

export async function testToken(token: string) {
  const r = await fetch("https://api.linear.app/graphql", {
    method: "POST",
    headers: { Authorization: token, "Content-Type": "application/json" },
    body: JSON.stringify({ query: "{ viewer { id name email } }" }),
  });
  if (!r.ok) throw new Error(`Linear rejected the token: ${r.status} ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  if (j.errors) throw new Error(`Linear: ${JSON.stringify(j.errors).slice(0, 200)}`);
  return { name: j.data.viewer.name, email: j.data.viewer.email };
}

export async function listTeams(companyId: string) {
  const d = await lq(companyId, `{ teams { nodes { id key name } } }`);
  return d.teams.nodes;
}

export async function listIssues(companyId: string, input: { teamKey?: string; limit?: number } = {}) {
  const limit = Math.min(input.limit ?? 10, 30);
  const filter = input.teamKey ? `(first: ${limit}, filter: { team: { key: { eq: "${input.teamKey}" } } })` : `(first: ${limit})`;
  const d = await lq(
    companyId,
    `{ issues${filter} { nodes { id identifier title state { name } assignee { name } updatedAt url } } }`
  );
  return d.issues.nodes.map((i: any) => ({
    id: i.identifier,
    title: i.title,
    state: i.state?.name,
    assignee: i.assignee?.name,
    url: i.url,
    updatedAt: i.updatedAt,
  }));
}

export async function createIssue(
  companyId: string,
  input: { teamKey: string; title: string; description?: string }
) {
  if (!input.teamKey || !input.title) throw new Error("teamKey and title required");
  // Look up team ID from key
  const teams = await lq(
    companyId,
    `{ teams(filter: { key: { eq: "${input.teamKey}" } }) { nodes { id } } }`
  );
  const teamId = teams.teams.nodes[0]?.id;
  if (!teamId) throw new Error(`No Linear team with key "${input.teamKey}"`);

  const d = await lq(
    companyId,
    `mutation($input: IssueCreateInput!) {
      issueCreate(input: $input) {
        success
        issue { identifier url }
      }
    }`,
    { input: { teamId, title: input.title, description: input.description ?? "" } }
  );
  if (!d.issueCreate.success) throw new Error("Linear issueCreate returned success=false");
  return { id: d.issueCreate.issue.identifier, url: d.issueCreate.issue.url };
}
