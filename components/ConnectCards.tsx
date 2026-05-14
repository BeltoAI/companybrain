"use client";

import { useState } from "react";

interface IntegStatus {
  provider: string;
  accountEmail?: string;
  accountLabel?: string;
}

// ----------- HubSpot (OAuth) -----------

export function HubSpotCard({ status, onChange }: { status: IntegStatus | null; onChange: () => void }) {
  async function disconnect() {
    await fetch("/api/integrations/status", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider: "hubspot" }),
    });
    onChange();
  }
  return (
    <Tile name="HubSpot" routing="cloud" purpose="CRM — read & write contacts and notes.">
      {status ? (
        <ConnectedActions status={status} onDisconnect={disconnect} />
      ) : (
        <a href="/api/oauth/hubspot/start" className="connect-btn">Connect HubSpot</a>
      )}
    </Tile>
  );
}

// ----------- Gmail (IMAP + App Password) -----------

export function GmailCard({ status, onChange }: { status: IntegStatus | null; onChange: () => void }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [appPassword, setAppPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [showHelp, setShowHelp] = useState(false);

  async function connect() {
    setBusy(true);
    setErr(null);
    const r = await fetch("/api/integrations/gmail/connect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim(), appPassword: appPassword.trim() }),
    });
    const j = await r.json();
    setBusy(false);
    if (!r.ok) { setErr(j.error ?? "Failed"); return; }
    setEmail(""); setAppPassword(""); setOpen(false); onChange();
  }

  async function disconnect() {
    await fetch("/api/integrations/gmail/connect", { method: "DELETE" });
    onChange();
  }

  return (
    <Tile name="Gmail" routing="cloud" purpose="Email — read recent + send.">
      {status ? (
        <ConnectedActions status={status} onDisconnect={disconnect} />
      ) : !open ? (
        <button onClick={() => setOpen(true)} className="connect-btn w-full">Connect Gmail</button>
      ) : (
        <div className="space-y-3">
          <input type="email" placeholder="your.email@gmail.com" value={email} onChange={(e) => setEmail(e.target.value)} className="input" />
          <input type="password" placeholder="App password (16 chars)" value={appPassword} onChange={(e) => setAppPassword(e.target.value)} className="input" />
          {err && <p className="text-xs text-red-600">{err}</p>}
          <SaveCancel onSave={connect} onCancel={() => { setOpen(false); setErr(null); }} busy={busy} disabled={!email.trim() || !appPassword.trim()} />
          <button onClick={() => setShowHelp(!showHelp)} className="text-xs text-electric hover:underline">{showHelp ? "Hide" : "How do I get an App Password?"}</button>
          {showHelp && (
            <ol className="help-list">
              <li>Open <a className="help-link" target="_blank" rel="noreferrer" href="https://myaccount.google.com/security">myaccount.google.com/security</a>.</li>
              <li>Turn on <b>2-Step Verification</b> if it's off.</li>
              <li>Go to <a className="help-link" target="_blank" rel="noreferrer" href="https://myaccount.google.com/apppasswords">myaccount.google.com/apppasswords</a> → name it "Belto" → Create → copy the 16-char password.</li>
              <li>Enable IMAP in <a className="help-link" target="_blank" rel="noreferrer" href="https://mail.google.com/mail/u/0/#settings/fwdandpop">Gmail settings</a> → Save.</li>
            </ol>
          )}
        </div>
      )}
    </Tile>
  );
}

// ----------- Generic token card factory -----------

interface TokenCardProps {
  name: string;
  purpose: string;
  endpoint: string;
  placeholder: string;
  helpTitle: string;
  helpSteps: React.ReactNode;
  status: IntegStatus | null;
  onChange: () => void;
}

function TokenCard({ name, purpose, endpoint, placeholder, helpTitle, helpSteps, status, onChange }: TokenCardProps) {
  const [open, setOpen] = useState(false);
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [showHelp, setShowHelp] = useState(false);

  async function connect() {
    setBusy(true); setErr(null);
    const r = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: token.trim() }),
    });
    const j = await r.json();
    setBusy(false);
    if (!r.ok) { setErr(j.error ?? "Failed"); return; }
    setToken(""); setOpen(false); onChange();
  }

  async function disconnect() {
    await fetch(endpoint, { method: "DELETE" });
    onChange();
  }

  return (
    <Tile name={name} routing="cloud" purpose={purpose}>
      {status ? (
        <ConnectedActions status={status} onDisconnect={disconnect} />
      ) : !open ? (
        <button onClick={() => setOpen(true)} className="connect-btn w-full">Connect {name}</button>
      ) : (
        <div className="space-y-3">
          <input type="password" placeholder={placeholder} value={token} onChange={(e) => setToken(e.target.value)} className="input" />
          {err && <p className="text-xs text-red-600 break-words">{err}</p>}
          <SaveCancel onSave={connect} onCancel={() => { setOpen(false); setErr(null); setToken(""); }} busy={busy} disabled={!token.trim()} />
          <button onClick={() => setShowHelp(!showHelp)} className="text-xs text-electric hover:underline">{showHelp ? "Hide" : helpTitle}</button>
          {showHelp && <ol className="help-list">{helpSteps}</ol>}
        </div>
      )}
    </Tile>
  );
}

// ----------- GitHub -----------

export function GitHubCard({ status, onChange }: { status: IntegStatus | null; onChange: () => void }) {
  return (
    <TokenCard
      name="GitHub"
      purpose="Read repos & issues, open issues, comment."
      endpoint="/api/integrations/github/connect"
      placeholder="ghp_… (Personal Access Token)"
      helpTitle="How do I get a PAT?"
      helpSteps={
        <>
          <li>Open <a className="help-link" target="_blank" rel="noreferrer" href="https://github.com/settings/tokens/new">github.com/settings/tokens/new</a>.</li>
          <li>Note: "Belto". Expiration: your choice.</li>
          <li>Scopes: check <span className="font-mono">repo</span> (full).</li>
          <li>Bottom of page → <b>Generate token</b> → copy and paste above.</li>
        </>
      }
      status={status}
      onChange={onChange}
    />
  );
}

// ----------- Linear -----------

export function LinearCard({ status, onChange }: { status: IntegStatus | null; onChange: () => void }) {
  return (
    <TokenCard
      name="Linear"
      purpose="Read & create issues, list teams."
      endpoint="/api/integrations/linear/connect"
      placeholder="lin_api_… (API key)"
      helpTitle="How do I get a Linear API key?"
      helpSteps={
        <>
          <li>Open <a className="help-link" target="_blank" rel="noreferrer" href="https://linear.app/settings/api">linear.app/settings/api</a>.</li>
          <li>"Personal API keys" → <b>Create new API key</b>.</li>
          <li>Label: "Belto" → <b>Create</b>.</li>
          <li>Copy the key shown and paste above.</li>
        </>
      }
      status={status}
      onChange={onChange}
    />
  );
}

// ----------- Notion -----------

export function NotionCard({ status, onChange }: { status: IntegStatus | null; onChange: () => void }) {
  return (
    <TokenCard
      name="Notion"
      purpose="Search pages, create new pages under a parent."
      endpoint="/api/integrations/notion/connect"
      placeholder="secret_… (Integration token)"
      helpTitle="How do I get a Notion token?"
      helpSteps={
        <>
          <li>Open <a className="help-link" target="_blank" rel="noreferrer" href="https://www.notion.so/profile/integrations">notion.so/profile/integrations</a>.</li>
          <li><b>New integration</b> → type: Internal → name: "Belto" → Save.</li>
          <li>Copy the <b>Internal Integration Token</b> (starts with <span className="font-mono">secret_</span>) and paste above.</li>
          <li>Important: in your Notion workspace, open any page you want Belto to access → top-right <b>•••</b> → <b>Connect to → Belto</b>.</li>
        </>
      }
      status={status}
      onChange={onChange}
    />
  );
}

// ----------- Stripe -----------

export function StripeCard({ status, onChange }: { status: IntegStatus | null; onChange: () => void }) {
  return (
    <TokenCard
      name="Stripe"
      purpose="Customers, payments, create payment links."
      endpoint="/api/integrations/stripe/connect"
      placeholder="sk_test_… or sk_live_… (Secret key)"
      helpTitle="How do I get my Stripe key?"
      helpSteps={
        <>
          <li>Open <a className="help-link" target="_blank" rel="noreferrer" href="https://dashboard.stripe.com/test/apikeys">dashboard.stripe.com/test/apikeys</a> (for test mode).</li>
          <li>Find "Secret key" → click <b>Reveal test key</b> → copy (starts with <span className="font-mono">sk_test_</span>).</li>
          <li>For live payments use <a className="help-link" target="_blank" rel="noreferrer" href="https://dashboard.stripe.com/apikeys">production keys</a> (starts with <span className="font-mono">sk_live_</span>) — caution: real money.</li>
        </>
      }
      status={status}
      onChange={onChange}
    />
  );
}

// ----------- Shared bits -----------

function Tile({ name, routing, purpose, children }: { name: string; routing: "local" | "cloud"; purpose: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-4xl shadow-soft p-6 flex flex-col">
      <div className="flex items-center justify-between mb-1">
        <h3 className="text-lg font-medium">{name}</h3>
        <span className={`text-[10px] uppercase tracking-wider px-2 py-1 rounded-full ${routing === "local" ? "bg-lime/40 text-ink" : "bg-electric/10 text-electric"}`}>
          {routing}
        </span>
      </div>
      <p className="text-sm text-ink/60 mb-5">{purpose}</p>
      <div className="mt-auto">{children}</div>
      <style jsx>{`
        :global(.connect-btn) {
          display: block;
          width: 100%;
          text-align: center;
          background: #1647ff;
          color: white;
          border-radius: 1rem;
          padding: 0.625rem 1rem;
          font-size: 0.875rem;
        }
        :global(.connect-btn:hover) { opacity: 0.9; }
        :global(.input) {
          width: 100%;
          padding: 0.625rem 0.75rem;
          border-radius: 1rem;
          background: #f7f1df;
          border: 1px solid rgba(16,16,16,0.1);
          font-size: 0.875rem;
        }
        :global(.input:focus) { border-color: #1647ff; outline: none; }
        :global(.help-list) {
          font-size: 0.75rem;
          color: rgba(16,16,16,0.7);
          padding-left: 1rem;
          list-style-type: decimal;
          margin-top: 0.5rem;
          display: flex;
          flex-direction: column;
          gap: 0.375rem;
        }
        :global(.help-link) {
          color: #1647ff;
          text-decoration: underline;
        }
      `}</style>
    </div>
  );
}

function ConnectedActions({ status, onDisconnect }: { status: IntegStatus; onDisconnect: () => void }) {
  const label = status.accountEmail || status.accountLabel || "Connected";
  return (
    <div className="space-y-2">
      <div className="rounded-2xl bg-lime/30 px-3 py-2 text-sm truncate">✓ {label}</div>
      <button onClick={onDisconnect} className="w-full rounded-2xl py-2 text-sm bg-cream border border-ink/10 hover:border-ink/30 text-ink/70">
        Disconnect
      </button>
    </div>
  );
}

function SaveCancel({ onSave, onCancel, busy, disabled }: { onSave: () => void; onCancel: () => void; busy: boolean; disabled: boolean }) {
  return (
    <div className="flex gap-2">
      <button onClick={onSave} disabled={busy || disabled} className="flex-1 rounded-2xl py-2 text-sm bg-electric text-white hover:opacity-90 disabled:opacity-50">
        {busy ? "Checking…" : "Save"}
      </button>
      <button onClick={onCancel} className="rounded-2xl px-3 py-2 text-sm bg-cream border border-ink/10 hover:border-ink/30 text-ink/70">
        Cancel
      </button>
    </div>
  );
}
