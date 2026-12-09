# Portfolio assistant (Cloudflare Worker)

The "Ask about Anas" agent. The site publishes `/knowledge.json` at build time; this Worker
loads it, guards the request and streams an answer from Workers AI (Qwen 3.8 27B, thinking off), falling
back to Groq when Workers AI errors, times out or runs out of its free daily quota.
Design notes: `src/content/projects/en/portfolio-agent.mdx`.

```
src/index.ts       HTTP handler: CORS, rate limit, validation, SSE, logs (no message text)
src/providers.ts   Workers AI + Groq behind one interface, fallback before the first token
src/prompt.ts      system prompt and knowledge types
test/              node:test unit tests (no network)
dev/mock-server.ts the real handler with a fake model, for UI work
```

## Local development

```sh
npm test                   # unit tests
cd .. && npm run dev       # site on :4321, widget points at :8787 in dev
cd worker && npm run mock  # fake model; MOCK_FAIL=ai (fallback) or MOCK_FAIL=all (outage)
```

## First deploy (free tiers only)

1. Create a free Cloudflare account, then in this folder: `npm install`, `npx wrangler login`.
   In the dashboard, **AI → AI Gateway → Create gateway** with the id `portfolio`
   (matches `AI_GATEWAY_ID` in `wrangler.toml`; delete that line to skip the gateway).
2. Optional fallback: create a free Groq API key at console.groq.com, then
   `npx wrangler secret put GROQ_API_KEY`.
3. `npx wrangler secret put EVAL_TOKEN` with a long random string (lets the eval skip the rate limit).
4. `npm run deploy`, and note the URL: `https://portfolio-agent.<subdomain>.workers.dev`.
5. In the GitHub repo, **Settings → Secrets and variables → Actions**:
   - variable `AGENT_URL` = `https://portfolio-agent.<subdomain>.workers.dev` (with or without `/chat`)
     (the site build reads it; without it the widget is not rendered)
   - secret `EVAL_TOKEN` (same value as step 3)
   - optional, for CI deploys: secret `CLOUDFLARE_API_TOKEN` (template "Edit Cloudflare Workers"),
     variable `CLOUDFLARE_ACCOUNT_ID`, and secret `GROQ_API_KEY`
6. Push to `main`. The site rebuilds with the widget, and the eval job grades the live agent.
   The eval is optional and non-blocking: a failing eval shows as a warning, never a failed run.
   Set the repo variable `AGENT_EVAL` to `off` to skip it everywhere, or untick `run_eval`
   when starting a workflow by hand.

Run the eval by hand at any time:

```sh
node scripts/eval-agent.mjs --url "$AGENT_URL" --token "$EVAL_TOKEN"
```

## Limits

| Guard | Value |
|---|---|
| Rate limit | 8 questions / minute / IP |
| Question length | 500 characters |
| History sent | last 6 messages, 4,000 characters total |
| Answer length | 450 tokens |
| First-token timeout | 15 s, then next provider |
| Knowledge cache | 10 min (eval requests always refetch) |
| Answer cache (AI Gateway) | identical requests served from cache for 1 h (`AI_CACHE_TTL`); eval requests skip it |
| Prompt-leak guard | first 120 chars held back; a leak retracts the answer |
