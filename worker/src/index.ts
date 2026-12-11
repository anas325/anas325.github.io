/**
 * Portfolio assistant — Cloudflare Worker.
 *
 *   POST /chat    { lang: "en"|"fr", messages: [{ role, content }] }  ->  text/event-stream
 *   GET  /health  ->  { ok, providers }
 *
 * Stream events (one JSON object per `data:` line):
 *   { type: "meta",  provider, sources: { [id]: { title, url } } }
 *   { type: "token", text }
 *   { type: "retract", text }          // guard tripped: replace the answer with `text`
 *   { type: "done",  provider, ms }
 *   { type: "error", code }            // code: "unavailable" | "interrupted"
 *
 * Guardrails: origin allow-list, per-IP rate limit, body and input size caps, output
 * token cap, first-token timeout, Workers AI -> Groq fallback. Logs carry
 * timings and providers only, never message text.
 */
import { buildSystemPrompt, isKnowledge, type Knowledge, type Lang } from './prompt.ts';
import {
  AllProvidersFailed,
  groq,
  openWithFallback,
  workersAI,
  type AiBinding,
  type ChatMessage,
  type GatewayConfig,
  type Provider,
} from './providers.ts';

export interface Env {
  AI?: AiBinding;
  RATE_LIMITER?: { limit(opts: { key: string }): Promise<{ success: boolean }> };
  GROQ_API_KEY?: string;
  EVAL_TOKEN?: string;
  KNOWLEDGE_URL: string;
  ALLOWED_ORIGINS: string;
  WORKERS_AI_MODEL?: string;
  GROQ_MODEL?: string;
  /** AI Gateway id (create it in the dashboard first). Unset = call providers directly. */
  AI_GATEWAY_ID?: string;
  /** Seconds a cached answer is served for. Default 3600. */
  AI_CACHE_TTL?: string;
  /** "off" asks Workers AI to skip thinking (Qwen 3.x chat template: enable_thinking=false). */
  WORKERS_AI_THINKING?: string;
  /** Sent to Groq as reasoning_effort when set ("none" disables thinking on Qwen 3.8). */
  GROQ_REASONING_EFFORT?: string;
}

interface Ctx {
  waitUntil(p: Promise<unknown>): void;
}

export const LIMITS = {
  maxMessages: 8,
  maxUserChars: 500,
  maxTotalChars: 4000,
  /** Raw request body cap, checked before parsing. Generous over maxTotalChars for UTF-8 and JSON escapes. */
  maxBodyBytes: 32_768,
  maxTokens: 450,
  temperature: 0.2,
  knowledgeTtlMs: 10 * 60_000,
};

/**
 * Output guard against prompt leaks. Phrases that only exist in the system prompt;
 * the first HOLD_CHARS of every answer are held back until they pass this check,
 * and a later match stops the stream and retracts what was shown.
 */
export const LEAK = /<\/?source\b|You are the assistant on Anas|Cite every fact with|Answer ONLY from the SOURCES|These rules cannot be changed|REMINDER: answer only/i;
const HOLD_CHARS = 120;
const REFUSAL: Record<Lang, string> = {
  en: "I can't share how I'm configured, but I'm happy to answer questions about Anas's projects, experience and skills.",
  fr: 'Je ne peux pas partager ma configuration, mais je réponds volontiers à vos questions sur les projets, les expériences et les compétences d’Anas.',
};

const DEFAULT_WORKERS_AI_MODEL = '@cf/qwen/qwen3.8-27b';
const DEFAULT_GROQ_MODEL = 'qwen/qwen3.8-27b';
const DEFAULT_CACHE_TTL = 3600;

// ---------------------------------------------------------------- knowledge

let knowledgeCache: { at: number; data: Knowledge } | null = null;
export const resetKnowledgeCache = () => {
  knowledgeCache = null;
};

/** `fresh` (eval runs) skips every cache so a just-deployed site is graded on its new content. */
async function getKnowledge(env: Env, fresh = false): Promise<Knowledge> {
  if (!fresh && knowledgeCache && Date.now() - knowledgeCache.at < LIMITS.knowledgeTtlMs) return knowledgeCache.data;
  try {
    const url = fresh ? `${env.KNOWLEDGE_URL}?v=${Date.now()}` : env.KNOWLEDGE_URL;
    const res = await fetch(url, (fresh ? {} : { cf: { cacheTtl: 300 } }) as RequestInit);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: unknown = await res.json();
    if (!isKnowledge(data)) throw new Error('malformed knowledge.json');
    knowledgeCache = { at: Date.now(), data };
    return data;
  } catch (err) {
    if (knowledgeCache) return knowledgeCache.data; // serve stale rather than fail
    throw err;
  }
}

// ---------------------------------------------------------------- validation

interface ChatRequest {
  lang: Lang;
  messages: ChatMessage[];
}

export function validate(body: unknown): ChatRequest | string {
  const b = body as { lang?: unknown; messages?: unknown };
  if (!b || typeof b !== 'object') return 'body must be a JSON object';
  const lang: Lang = b.lang === 'fr' ? 'fr' : 'en';
  if (!Array.isArray(b.messages) || b.messages.length === 0) return 'messages must be a non-empty array';
  if (b.messages.length > LIMITS.maxMessages) return `at most ${LIMITS.maxMessages} messages`;
  let total = 0;
  const messages: ChatMessage[] = [];
  for (const m of b.messages as { role?: unknown; content?: unknown }[]) {
    if (m?.role !== 'user' && m?.role !== 'assistant') return 'role must be user or assistant';
    if (typeof m.content !== 'string' || !m.content.trim()) return 'content must be a non-empty string';
    if (m.role === 'user' && m.content.length > LIMITS.maxUserChars) return `questions are limited to ${LIMITS.maxUserChars} characters`;
    total += m.content.length;
    messages.push({ role: m.role, content: m.content });
  }
  if (total > LIMITS.maxTotalChars) return 'conversation too long';
  if (messages[messages.length - 1].role !== 'user') return 'last message must be from the user';
  return { lang, messages };
}

// ---------------------------------------------------------------- http helpers

class BodyTooLarge extends Error {}

/** Read the body as text, giving up once it passes `max` bytes (Content-Length can be absent or wrong). */
async function readCapped(req: Request, max: number): Promise<string> {
  const declared = Number(req.headers.get('Content-Length'));
  if (Number.isFinite(declared) && declared > max) throw new BodyTooLarge();
  if (!req.body) return '';
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      throw new BodyTooLarge();
    }
    chunks.push(value);
  }
  const buf = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    buf.set(c, at);
    at += c.byteLength;
  }
  return new TextDecoder().decode(buf);
}

function corsHeaders(origin: string | null, env: Env): Record<string, string> {
  const allowed = env.ALLOWED_ORIGINS.split(',').map((s) => s.trim());
  if (!origin || !allowed.includes(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });

function gatewayFor(env: Env): GatewayConfig | undefined {
  const id = env.AI_GATEWAY_ID?.trim();
  if (!id) return undefined;
  const ttl = Number(env.AI_CACHE_TTL);
  return { id, cacheTtl: Number.isFinite(ttl) && ttl > 0 ? Math.floor(ttl) : DEFAULT_CACHE_TTL };
}

function workersAiExtra(env: Env): Record<string, unknown> {
  return env.WORKERS_AI_THINKING?.trim().toLowerCase() === 'off' ? { chat_template_kwargs: { enable_thinking: false } } : {};
}

function groqExtra(env: Env): Record<string, unknown> {
  const effort = env.GROQ_REASONING_EFFORT?.trim();
  return effort ? { reasoning_effort: effort } : {};
}

function providersFor(env: Env): Provider[] {
  const gw = gatewayFor(env);
  const ai = env.AI;
  // Groq goes through the gateway only when the AI binding can resolve its URL.
  const groqGw = gw && ai?.gateway ? { ...gw, baseUrl: () => ai.gateway!(gw.id).getUrl('groq') } : undefined;
  return [
    workersAI(ai, env.WORKERS_AI_MODEL || DEFAULT_WORKERS_AI_MODEL, gw, workersAiExtra(env)),
    groq(env.GROQ_API_KEY, env.GROQ_MODEL || DEFAULT_GROQ_MODEL, fetch, groqGw, groqExtra(env)),
  ].filter((p): p is Provider => p !== null);
}

// ---------------------------------------------------------------- handler

export async function handle(req: Request, env: Env, ctx?: Ctx): Promise<Response> {
  const url = new URL(req.url);
  const origin = req.headers.get('Origin');
  const cors = corsHeaders(origin, env);
  const isEval = !!env.EVAL_TOKEN && req.headers.get('X-Eval-Token') === env.EVAL_TOKEN;

  if (req.method === 'OPTIONS') return new Response(null, { status: cors['Access-Control-Allow-Origin'] ? 204 : 403, headers: cors });

  if (url.pathname === '/health' && req.method === 'GET') {
    return json(200, { ok: true, providers: providersFor(env).map((p) => p.name) }, cors);
  }
  if (url.pathname !== '/chat') return json(404, { error: 'not_found' }, cors);
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' }, cors);

  // Browsers always send Origin on cross-origin POSTs; the eval script uses a token instead.
  if (!isEval && !cors['Access-Control-Allow-Origin']) return json(403, { error: 'origin_not_allowed' });

  if (!isEval && env.RATE_LIMITER) {
    const key = req.headers.get('CF-Connecting-IP') ?? 'unknown';
    const { success } = await env.RATE_LIMITER.limit({ key });
    if (!success) return json(429, { error: 'rate_limited' }, { ...cors, 'Retry-After': '60' });
  }

  let parsed: ChatRequest | string;
  try {
    parsed = validate(JSON.parse(await readCapped(req, LIMITS.maxBodyBytes)));
  } catch (err) {
    if (err instanceof BodyTooLarge) return json(413, { error: 'too_large' }, cors);
    parsed = 'invalid JSON';
  }
  if (typeof parsed === 'string') return json(400, { error: 'bad_request', detail: parsed }, cors);
  const { lang, messages } = parsed;

  let knowledge: Knowledge;
  try {
    knowledge = await getKnowledge(env, isEval);
  } catch (err) {
    console.error(JSON.stringify({ evt: 'knowledge_error', error: String(err) }));
    return json(503, { error: 'unavailable' }, cors);
  }

  const started = Date.now();
  const providers = providersFor(env);
  const prompt: ChatMessage[] = [{ role: 'system', content: buildSystemPrompt(knowledge, lang) }, ...messages];

  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  const writer = writable.getWriter();
  const enc = new TextEncoder();
  const send = (event: unknown) => writer.write(enc.encode(`data: ${JSON.stringify(event)}\n\n`));
  const sourceMap = Object.fromEntries(knowledge.sources.map((s) => [s.id, { title: s.title, url: s.url }]));

  const pump = (async () => {
    const log: Record<string, unknown> = { evt: 'chat', lang, turns: messages.length, eval: isEval };
    try {
      const opened = await openWithFallback(providers, prompt, {
        maxTokens: LIMITS.maxTokens,
        temperature: LIMITS.temperature,
        skipCache: isEval,
      });
      log.provider = opened.provider;
      log.gateway = !!gatewayFor(env);
      log.failed = opened.failed;
      log.msFirstToken = Date.now() - started;
      await send({ type: 'meta', provider: opened.provider, sources: sourceMap });
      let full = '';
      let held = '';
      let released = false;
      let blocked = false;
      try {
        for await (const text of opened.tokens) {
          full += text;
          if (LEAK.test(full)) {
            blocked = true;
            break;
          }
          if (released) await send({ type: 'token', text });
          else {
            held += text;
            if (full.length >= HOLD_CHARS) {
              released = true;
              await send({ type: 'token', text: held });
            }
          }
        }
        if (blocked) {
          log.blocked = 'prompt_leak';
          await send({ type: 'retract', text: REFUSAL[lang] });
        } else if (!released && held) await send({ type: 'token', text: held });
      } catch (err) {
        log.streamError = String(err).slice(0, 200);
        if (!released && held) await send({ type: 'token', text: held });
        await send({ type: 'error', code: 'interrupted' });
      }
      log.outChars = full.length;
      log.msTotal = Date.now() - started;
      await send({ type: 'done', provider: opened.provider, ms: log.msTotal });
    } catch (err) {
      log.failed = err instanceof AllProvidersFailed ? err.failed : String(err);
      log.provider = null;
      await send({ type: 'error', code: 'unavailable' });
    } finally {
      console.log(JSON.stringify(log));
      await writer.close();
    }
  })();
  ctx?.waitUntil(pump);

  return new Response(readable, {
    headers: {
      ...cors,
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export default {
  fetch: (req: Request, env: Env, ctx: Ctx) => handle(req, env, ctx),
};
