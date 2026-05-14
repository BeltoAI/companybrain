# Belto Company Brain

AI company brain. Real Claude agent with tool use across Gmail, HubSpot, GitHub, Linear, Notion, Stripe + local doc search via Ollama. Approval-gated.

---

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in your values
npm run dev
```

Open <http://localhost:3000>. Use `/dev` to create a test account quickly.

### Optional: local doc search

If you want documents indexed and queryable from your laptop (zero cloud):

```bash
brew install ollama
ollama serve &
ollama pull nomic-embed-text
ollama pull llama3.2:3b
```

Then upload docs in the Docs tab. When you ask a question about a doc in the main Brain chat, generation happens on your Mac — the green "Local" badge confirms it.

---

## Deploy to Vercel

### 1. Push to GitHub

```bash
git init
git add .
git commit -m "first commit"
git branch -M main
git remote add origin https://github.com/YOUR_ORG/YOUR_REPO.git
git push -u origin main
```

`.env.local` is in `.gitignore`, so your secrets won't be pushed.

### 2. Create the Vercel project

1. <https://vercel.com/new> → import the GitHub repo
2. Framework preset: **Next.js** (auto-detected)
3. **Environment Variables** — paste these in:

```
DATABASE_URL              = mongodb+srv://...
AUTH_SECRET               = (long random string — DIFFERENT from your local dev one)
ANTHROPIC_API_KEY         = sk-ant-...
APP_URL                   = https://YOUR-PROJECT.vercel.app
HUBSPOT_CLIENT_ID         = your hubspot oauth client id
HUBSPOT_CLIENT_SECRET     = your hubspot oauth client secret
```

4. Deploy.

### 3. Update HubSpot redirect URI

Your HubSpot OAuth app needs to know the new redirect URL. In your HubSpot Developer app's **Auth** tab:

- Add a Redirect URL: `https://YOUR-PROJECT.vercel.app/api/oauth/hubspot/callback`
- Keep the localhost one too if you want to develop and prod-deploy from the same app
- Save

### 4. MongoDB Atlas — allow Vercel IPs

Atlas → Network Access → Add IP Address → **Allow access from anywhere** (`0.0.0.0/0`).

Or, if you want stricter security, [Vercel's egress IPs](https://vercel.com/docs/edge-network/regions) — but `0.0.0.0/0` is fine to start.

---

## What works on Vercel vs. local

| Feature | Local | Vercel |
|---|---|---|
| Auth, MongoDB | ✅ | ✅ |
| Claude agent + tool use | ✅ | ✅ |
| HubSpot (OAuth) | ✅ | ✅ |
| Gmail (IMAP App Password) | ✅ | ✅ |
| GitHub, Linear, Notion, Stripe | ✅ | ✅ |
| Web search via Claude | ✅ | ✅ |
| Document upload + storage | ✅ | ✅ |
| **Document indexing (local embeddings)** | ✅ | ❌ |
| **Document Q&A (local LLM)** | ✅ | ❌ |
| **Local routing of doc questions** | ✅ | ❌ |

The Ollama-dependent features degrade gracefully on Vercel — the Docs page shows a banner explaining local indexing is unavailable. Uploads still work, just no indexing or semantic search.

If you want doc Q&A on Vercel later, swap the Ollama embedding/chat for a cloud provider (Voyage AI, OpenAI embeddings, Anthropic) — same retrieval/RAG architecture.

---

## After deploy: rotate any secrets used during dev

Every credential you used while testing should be rotated before going to real users:

- MongoDB user password → Atlas → Database Access
- Anthropic API key → console.anthropic.com → API keys
- HubSpot client secret → HubSpot developer portal → Auth tab → rotate
- Generate a fresh `AUTH_SECRET` for production

---

## Tech

Next.js 14 App Router · TypeScript · MongoDB Atlas · Mongoose · Tailwind · `@anthropic-ai/sdk` for the agent · `imapflow` + `nodemailer` for Gmail · token-based clients for HubSpot/GitHub/Linear/Notion/Stripe · `imapflow`+`pdf-parse`+`mammoth` for ingestion · Ollama for local embeddings and generation.
