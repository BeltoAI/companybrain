import { dbConnect } from "@/lib/mongodb";
import { Integration } from "@/models/Integration";
import { decrypt, encrypt } from "@/lib/encryption";

export const HUBSPOT_SCOPES = [
  "crm.objects.contacts.read",
  "crm.objects.contacts.write",
  "oauth",
];

function appUrl() {
  return process.env.APP_URL || "http://localhost:3000";
}

export function hubspotRedirectUri() {
  return `${appUrl()}/api/oauth/hubspot/callback`;
}

export function getAuthUrl(state: string) {
  const id = process.env.HUBSPOT_CLIENT_ID;
  if (!id) throw new Error("HUBSPOT_CLIENT_ID not set");
  const params = new URLSearchParams({
    client_id: id,
    redirect_uri: hubspotRedirectUri(),
    scope: HUBSPOT_SCOPES.join(" "),
    state,
  });
  return `https://app.hubspot.com/oauth/authorize?${params.toString()}`;
}

export async function exchangeCode(code: string) {
  const id = process.env.HUBSPOT_CLIENT_ID;
  const secret = process.env.HUBSPOT_CLIENT_SECRET;
  if (!id || !secret) throw new Error("HUBSPOT credentials not set");

  const body = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: id,
    client_secret: secret,
    redirect_uri: hubspotRedirectUri(),
    code,
  });

  const r = await fetch("https://api.hubapi.com/oauth/v1/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!r.ok) throw new Error(`HubSpot token exchange failed: ${await r.text()}`);
  const tokens = await r.json();

  let accountEmail = "";
  try {
    const infoRes = await fetch(
      `https://api.hubapi.com/oauth/v1/access-tokens/${tokens.access_token}`
    );
    if (infoRes.ok) {
      const info = await infoRes.json();
      accountEmail = info.user ?? "";
    }
  } catch { /* non-fatal */ }

  return {
    accessToken: tokens.access_token as string,
    refreshToken: tokens.refresh_token as string,
    expiresAt: new Date(Date.now() + (tokens.expires_in as number) * 1000),
    accountEmail,
  };
}

async function refreshAccessToken(refreshToken: string) {
  const id = process.env.HUBSPOT_CLIENT_ID;
  const secret = process.env.HUBSPOT_CLIENT_SECRET;
  if (!id || !secret) throw new Error("HUBSPOT credentials not set");
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    client_id: id,
    client_secret: secret,
    refresh_token: refreshToken,
  });
  const r = await fetch("https://api.hubapi.com/oauth/v1/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!r.ok) throw new Error(`HubSpot refresh failed: ${await r.text()}`);
  return r.json();
}

async function getAccessToken(companyId: string): Promise<string> {
  await dbConnect();
  const integ = await Integration.findOne({ companyId, provider: "hubspot" });
  if (!integ?.accessToken) throw new Error("HubSpot is not connected");

  if (integ.expiresAt && integ.expiresAt.getTime() < Date.now() + 60_000 && integ.refreshToken) {
    const fresh = await refreshAccessToken(decrypt(integ.refreshToken));
    integ.accessToken = encrypt(fresh.access_token);
    if (fresh.refresh_token) integ.refreshToken = encrypt(fresh.refresh_token);
    integ.expiresAt = new Date(Date.now() + fresh.expires_in * 1000);
    await integ.save();
  }

  return decrypt(integ.accessToken);
}

async function hs(companyId: string, path: string, init: RequestInit = {}) {
  const token = await getAccessToken(companyId);
  const r = await fetch(`https://api.hubapi.com${path}`, {
    ...init,
    headers: {
      ...(init.headers || {}),
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });
  if (!r.ok) {
    const txt = await r.text();
    throw new Error(`HubSpot ${path} ${r.status}: ${txt.slice(0, 200)}`);
  }
  return r.json();
}

export async function listContacts(companyId: string, opts: { limit?: number } = {}) {
  const limit = Math.min(opts.limit ?? 10, 50);
  const data = await hs(
    companyId,
    `/crm/v3/objects/contacts?limit=${limit}&properties=email,firstname,lastname,company,phone`
  );
  return (data.results ?? []).map((c: any) => ({
    id: c.id,
    email: c.properties.email,
    firstName: c.properties.firstname,
    lastName: c.properties.lastname,
    company: c.properties.company,
    phone: c.properties.phone,
  }));
}

export async function findContactByEmail(companyId: string, email: string) {
  const data = await hs(companyId, `/crm/v3/objects/contacts/search`, {
    method: "POST",
    body: JSON.stringify({
      filterGroups: [
        { filters: [{ propertyName: "email", operator: "EQ", value: email }] },
      ],
      properties: ["email", "firstname", "lastname", "company", "phone"],
      limit: 1,
    }),
  });
  const c = (data.results ?? [])[0];
  if (!c) return null;
  return {
    id: c.id,
    email: c.properties.email,
    firstName: c.properties.firstname,
    lastName: c.properties.lastname,
    company: c.properties.company,
    phone: c.properties.phone,
  };
}

export async function createContact(
  companyId: string,
  input: { email: string; firstName?: string; lastName?: string; company?: string; phone?: string }
) {
  if (!input.email) throw new Error("email is required");
  const existing = await findContactByEmail(companyId, input.email);
  if (existing) return { ...existing, alreadyExisted: true };

  const properties: Record<string, string> = { email: input.email };
  if (input.firstName) properties.firstname = input.firstName;
  if (input.lastName) properties.lastname = input.lastName;
  if (input.company) properties.company = input.company;
  if (input.phone) properties.phone = input.phone;

  const created = await hs(companyId, `/crm/v3/objects/contacts`, {
    method: "POST",
    body: JSON.stringify({ properties }),
  });
  return {
    id: created.id,
    email: created.properties.email,
    firstName: created.properties.firstname,
    lastName: created.properties.lastname,
    alreadyExisted: false,
  };
}

export async function addNote(
  companyId: string,
  input: { contactEmail: string; body: string }
) {
  if (!input.contactEmail || !input.body) throw new Error("contactEmail and body are required");

  let contact = await findContactByEmail(companyId, input.contactEmail);
  if (!contact) {
    contact = await createContact(companyId, { email: input.contactEmail });
  }

  const note = await hs(companyId, `/crm/v3/objects/notes`, {
    method: "POST",
    body: JSON.stringify({
      properties: {
        hs_note_body: input.body,
        hs_timestamp: new Date().toISOString(),
      },
      associations: [
        {
          to: { id: contact.id },
          types: [
            {
              associationCategory: "HUBSPOT_DEFINED",
              associationTypeId: 202,
            },
          ],
        },
      ],
    }),
  });

  return { noteId: note.id, contactId: contact.id, contactEmail: contact.email };
}
