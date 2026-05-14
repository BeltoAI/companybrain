import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import nodemailer from "nodemailer";
import { dbConnect } from "@/lib/mongodb";
import { Integration } from "@/models/Integration";
import { decrypt } from "@/lib/encryption";

async function getClient(companyId: string) {
  await dbConnect();
  const integ = await Integration.findOne({ companyId, provider: "gmail" });
  if (!integ) throw new Error("Gmail is not connected");

  return new ImapFlow({
    host: integ.imapHost || "imap.gmail.com",
    port: integ.imapPort || 993,
    secure: true,
    auth: {
      user: integ.imapUser,
      pass: decrypt(integ.imapPassword),
    },
    logger: false,
  });
}

export async function testConnection(opts: {
  imapHost: string;
  imapPort: number;
  imapUser: string;
  imapPassword: string;
}) {
  const client = new ImapFlow({
    host: opts.imapHost,
    port: opts.imapPort,
    secure: true,
    auth: { user: opts.imapUser, pass: opts.imapPassword },
    logger: false,
  });
  await client.connect();
  await client.logout();
}

export async function listRecentEmails(
  companyId: string,
  opts: { limit?: number; days?: number } = {}
) {
  const limit = Math.min(opts.limit ?? 10, 25);
  const days = opts.days ?? 7;

  const client = await getClient(companyId);
  await client.connect();

  try {
    const lock = await client.getMailboxLock("INBOX");
    try {
      const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
      const uids = (await client.search({ since })) || [];
      const latest = uids.slice(-limit).reverse();

      const out: Array<{
        id: string;
        from: string;
        subject: string;
        date: string;
        snippet: string;
      }> = [];

      for (const uid of latest) {
        const msg = await client.fetchOne(
          String(uid),
          { envelope: true, bodyStructure: true, source: false },
          { uid: true }
        );
        if (!msg) continue;
        const env = msg.envelope;
        const from = env?.from?.[0]
          ? `${env.from[0].name ?? ""} <${env.from[0].address ?? ""}>`.trim()
          : "";
        out.push({
          id: String(uid),
          from,
          subject: env?.subject ?? "(no subject)",
          date: env?.date ? new Date(env.date).toISOString() : "",
          snippet: "",
        });
      }
      return out;
    } finally {
      lock.release();
    }
  } finally {
    await client.logout();
  }
}

export async function getEmail(companyId: string, id: string) {
  const client = await getClient(companyId);
  await client.connect();
  try {
    const lock = await client.getMailboxLock("INBOX");
    try {
      const msg = await client.fetchOne(id, { source: true, envelope: true }, { uid: true });
      if (!msg || !msg.source) throw new Error("Email not found");
      const parsed = await simpleParser(msg.source);
      const fromObj = parsed.from?.value?.[0];
      const from = fromObj
        ? `${fromObj.name ?? ""} <${fromObj.address ?? ""}>`.trim()
        : "";
      return {
        id,
        from,
        to: Array.isArray(parsed.to) ? parsed.to.map((t) => t.text).join(", ") : parsed.to?.text || "",
        subject: parsed.subject ?? "",
        date: parsed.date?.toISOString() ?? "",
        snippet: (parsed.text || "").slice(0, 200),
        body: (parsed.text || "").slice(0, 8000),
      };
    } finally {
      lock.release();
    }
  } finally {
    await client.logout();
  }
}

export function parseFromHeader(from: string): { name?: string; email?: string } {
  const m = from.match(/^(.*?)<([^>]+)>$/);
  if (m) {
    return {
      name: m[1].trim().replace(/^"|"$/g, "") || undefined,
      email: m[2].trim(),
    };
  }
  if (from.includes("@")) return { email: from.trim() };
  return {};
}

export async function sendEmail(
  companyId: string,
  opts: { to: string; subject: string; body: string; cc?: string; bcc?: string }
) {
  await dbConnect();
  const integ = await Integration.findOne({ companyId, provider: "gmail" });
  if (!integ?.imapUser) throw new Error("Gmail is not connected");

  const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: {
      user: integ.imapUser,
      pass: decrypt(integ.imapPassword),
    },
  });

  const info = await transporter.sendMail({
    from: integ.imapUser,
    to: opts.to,
    cc: opts.cc,
    bcc: opts.bcc,
    subject: opts.subject,
    text: opts.body,
  });

  return {
    messageId: info.messageId,
    from: integ.imapUser,
    to: opts.to,
    accepted: info.accepted,
    rejected: info.rejected,
  };
}
