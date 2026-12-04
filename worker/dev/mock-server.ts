/**
 * Local mock of the agent for UI work — no Cloudflare account or API key needed.
 * Runs the real Worker handler (validation, CORS, streaming, fallback) with a
 * fake model that streams a canned, cited answer.
 *
 *   cd worker && npm run mock          # http://localhost:8787/chat
 *   MOCK_FAIL=ai   npm run mock        # Workers AI fails -> Groq fallback path
 *   MOCK_FAIL=all  npm run mock        # both fail -> graceful "unavailable"
 *
 * Knowledge is read from the Astro dev/preview server (default http://localhost:4321).
 */
import { createServer } from 'node:http';
import { handle, type Env } from '../src/index.ts';

const PORT = Number(process.env.PORT ?? 8787);
const SITE = process.env.SITE ?? 'http://localhost:4321';
const fail = process.env.MOCK_FAIL ?? '';

const enc = new TextEncoder();
function cannedStream(answer: string, shape: 'workers' | 'openai'): ReadableStream<Uint8Array> {
  const words = answer.match(/\S+\s*/g) ?? [];
  return new ReadableStream({
    async start(c) {
      for (const w of words) {
        await new Promise((r) => setTimeout(r, 35));
        const payload = shape === 'workers' ? { response: w } : { choices: [{ delta: { content: w } }] };
        c.enqueue(enc.encode(`data: ${JSON.stringify(payload)}\n\n`));
      }
      c.enqueue(enc.encode('data: [DONE]\n\n'));
      c.close();
    },
  });
}

function canned(question: string, provider: string): string {
  if (/capital|weather|recipe|poem/i.test(question))
    return "I can only answer questions about Anas and Anas's work. You could ask about the AIS streaming platform instead [[contact]].";
  return `(mock, ${provider}) You asked: "${question.slice(0, 60)}". Anas built a **streaming pipeline** on Kafka and Spark [[ais]], and an LLM system for specification documents [[cdc-refiner]].\n- Danone internship in 2026 [[exp-danone]]\n- Capstone on the Casablanca Stock Exchange [[bvc]]`;
}

const lastQuestion = (input: unknown) => {
  const msgs = (input as { messages: { role: string; content: string }[] }).messages;
  return msgs.filter((m) => m.role === 'user').at(-1)?.content ?? '';
};

const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input instanceof Request ? input.url : input);
  if (url.includes('api.groq.com')) {
    if (fail === 'all') return new Response('mock 429', { status: 429 });
    const body = JSON.parse(String(init?.body));
    return new Response(cannedStream(canned(lastQuestion(body), 'groq'), 'openai'));
  }
  return realFetch(input, init);
}) as typeof fetch;

const env: Env = {
  KNOWLEDGE_URL: `${SITE}/knowledge.json`,
  ALLOWED_ORIGINS: SITE,
  GROQ_API_KEY: 'mock',
  AI: {
    async run(_model, input) {
      if (fail) throw new Error('mock: daily free allocation exceeded');
      return cannedStream(canned(lastQuestion(input), 'workers-ai'), 'workers');
    },
  },
};

createServer(async (req, res) => {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const request = new Request(`http://localhost:${PORT}${req.url}`, {
    method: req.method,
    headers: req.headers as Record<string, string>,
    body: ['GET', 'HEAD', 'OPTIONS'].includes(req.method ?? '') ? undefined : Buffer.concat(chunks),
  });
  const response = await handle(request, env);
  res.writeHead(response.status, Object.fromEntries(response.headers));
  if (response.body) for await (const chunk of response.body) res.write(chunk);
  res.end();
}).listen(PORT, () => console.log(`mock agent on http://localhost:${PORT}/chat (knowledge from ${SITE}, MOCK_FAIL=${fail || 'none'})`));
