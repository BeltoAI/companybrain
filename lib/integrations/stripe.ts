import { dbConnect } from "@/lib/mongodb";
import { Integration } from "@/models/Integration";
import { decrypt } from "@/lib/encryption";

async function getKey(companyId: string): Promise<string> {
  await dbConnect();
  const integ = await Integration.findOne({ companyId, provider: "stripe" });
  if (!integ?.accessToken) throw new Error("Stripe is not connected");
  return decrypt(integ.accessToken);
}

async function stripe(companyId: string, path: string, init: RequestInit = {}, body?: Record<string, any>) {
  const key = await getKey(companyId);
  const headers: Record<string, string> = {
    ...(init.headers as any),
    Authorization: `Bearer ${key}`,
  };
  let requestBody: string | undefined;
  if (body) {
    headers["Content-Type"] = "application/x-www-form-urlencoded";
    requestBody = encodeForm(body);
  }
  const r = await fetch(`https://api.stripe.com/v1${path}`, {
    ...init,
    headers,
    body: requestBody ?? (init.body as any),
  });
  if (!r.ok) throw new Error(`Stripe ${path} ${r.status}: ${(await r.text()).slice(0, 300)}`);
  return r.json();
}

function encodeForm(obj: Record<string, any>, prefix = ""): string {
  const parts: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}[${k}]` : k;
    if (v === undefined || v === null) continue;
    if (Array.isArray(v)) {
      v.forEach((item, i) => {
        if (typeof item === "object") {
          parts.push(encodeForm(item, `${key}[${i}]`));
        } else {
          parts.push(`${encodeURIComponent(`${key}[${i}]`)}=${encodeURIComponent(item)}`);
        }
      });
    } else if (typeof v === "object") {
      parts.push(encodeForm(v, key));
    } else {
      parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(v)}`);
    }
  }
  return parts.join("&");
}

export async function testToken(token: string) {
  const r = await fetch("https://api.stripe.com/v1/account", {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!r.ok) throw new Error(`Stripe rejected the key: ${r.status} ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  return {
    id: j.id,
    email: j.email,
    businessName: j.business_profile?.name,
    livemode: !token.startsWith("sk_test_"),
  };
}

export async function listCustomers(companyId: string, opts: { limit?: number } = {}) {
  const limit = Math.min(opts.limit ?? 10, 50);
  const data = await stripe(companyId, `/customers?limit=${limit}`);
  return (data.data ?? []).map((c: any) => ({
    id: c.id,
    email: c.email,
    name: c.name,
    created: c.created,
  }));
}

export async function listRecentPayments(companyId: string, opts: { limit?: number } = {}) {
  const limit = Math.min(opts.limit ?? 10, 50);
  const data = await stripe(companyId, `/payment_intents?limit=${limit}`);
  return (data.data ?? []).map((p: any) => ({
    id: p.id,
    amount: p.amount,
    currency: p.currency,
    status: p.status,
    description: p.description,
    customerEmail: p.receipt_email,
    created: p.created,
  }));
}

export async function createPaymentLink(
  companyId: string,
  input: { productName: string; amount: number; currency?: string; description?: string }
) {
  if (!input.productName || !input.amount) throw new Error("productName and amount required");
  const currency = (input.currency ?? "usd").toLowerCase();

  // 1. Create product
  const product = await stripe(companyId, `/products`, { method: "POST" }, {
    name: input.productName,
    description: input.description ?? "",
  });

  // 2. Create price
  const price = await stripe(companyId, `/prices`, { method: "POST" }, {
    product: product.id,
    unit_amount: input.amount, // cents
    currency,
  });

  // 3. Create payment link
  const link = await stripe(companyId, `/payment_links`, { method: "POST" }, {
    line_items: [{ price: price.id, quantity: 1 }],
  });

  return { url: link.url, id: link.id, amount: input.amount, currency };
}
