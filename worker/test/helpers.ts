import type { Env } from '../src/index.ts';
import type { Knowledge } from '../src/prompt.ts';

export const KNOWLEDGE: Knowledge = {
  version: 1,
  generatedAt: '2026-12-04T00:00:00Z',
  sources: [
    { id: 'profile', title: 'Profile', url: 'https://example.test/en/', text: 'Name: Anas Wardi' },
    { id: 'ais', title: 'AIS', url: 'https://example.test/en/projects/ais/', text: 'Kafka, Spark' },
    { id: 'contact', title: 'Contact', url: 'https://example.test/en/#contact', text: 'LinkedIn' },
  ],
};

const enc = new TextEncoder();

/** A ReadableStream that emits the given SSE `data:` payloads, split awkwardly across chunks. */
export function sseStream(payloads: string[]): ReadableStream<Uint8Array> {
  const text = payloads.map((p) => `data: ${p}\n\n`).join('') + 'data: [DONE]\n\n';
  const chunks = text.match(/[\s\S]{1,7}/g) ?? [];
  return new ReadableStream({
    start(c) {
      for (const ch of chunks) c.enqueue(enc.encode(ch));
      c.close();
    },
  });
}

export const workersAiChunks = (parts: string[]) => sseStream(parts.map((p) => JSON.stringify({ response: p })));
export const openAiChunks = (parts: string[]) =>
  sseStream(parts.map((p) => JSON.stringify({ choices: [{ delta: { content: p } }] })));

export function baseEnv(over: Partial<Env> = {}): Env {
  return {
    KNOWLEDGE_URL: 'https://example.test/knowledge.json',
    ALLOWED_ORIGINS: 'https://example.test,http://localhost:4321',
    ...over,
  };
}

/** Route global fetch: knowledge.json and the Groq endpoint. */
export function installFetch(opts: { groq?: () => Response; knowledge?: () => Response } = {}) {
  const calls: string[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input instanceof Request ? input.url : input);
    calls.push(url);
    if (url.includes('/knowledge.json')) return opts.knowledge?.() ?? Response.json(KNOWLEDGE);
    if (url.includes('api.groq.com')) return opts.groq?.() ?? new Response(openAiChunks(['From ', 'Groq [[ais]]']));
    return new Response('not found', { status: 404 });
  }) as typeof fetch;
  return calls;
}

export function chatRequest(body: unknown, headers: Record<string, string> = {}) {
  return new Request('https://agent.test/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://example.test', ...headers },
    body: JSON.stringify(body),
  });
}

export const ask = (q = 'What did Anas build?') => ({ lang: 'en', messages: [{ role: 'user', content: q }] });

/** Read the whole SSE response into parsed events. */
export async function events(res: Response): Promise<Record<string, unknown>[]> {
  const text = await res.text();
  return text
    .split('\n')
    .filter((l) => l.startsWith('data: '))
    .map((l) => JSON.parse(l.slice(6)));
}

export const answer = (evts: Record<string, unknown>[]) =>
  evts.filter((e) => e.type === 'token').map((e) => e.text).join('');
