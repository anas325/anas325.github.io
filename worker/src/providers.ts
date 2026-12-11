/**
 * LLM providers behind one interface, plus the fallback chain.
 *
 * Each provider returns an async generator of text deltas. A provider counts as
 * failed only if it errors or times out BEFORE its first token; once tokens are
 * flowing we are committed to it (switching mid-answer would duplicate text).
 */

export type Role = 'system' | 'user' | 'assistant';
export interface ChatMessage {
  role: Role;
  content: string;
}
export type ProviderName = 'workers-ai' | 'groq';

export interface GenOptions {
  maxTokens: number;
  temperature: number;
  /** Bypass the AI Gateway response cache (eval runs grade fresh answers). */
  skipCache?: boolean;
}

/**
 * Cloudflare AI Gateway settings. Identical requests (same model, system prompt,
 * history and question) are answered from the gateway cache for `cacheTtl` seconds.
 * The system prompt embeds knowledge.json, so a content deploy changes every key.
 */
export interface GatewayConfig {
  id: string;
  cacheTtl: number;
}

export interface Provider {
  name: ProviderName;
  stream(messages: ChatMessage[], opts: GenOptions): Promise<AsyncGenerator<string>>;
}

export interface AiBinding {
  run(model: string, input: unknown, options?: { gateway?: { id: string; skipCache?: boolean; cacheTtl?: number } }): Promise<unknown>;
  /** Present on the real binding: resolves a provider's AI Gateway base URL without hard-coding the account id. */
  gateway?(id: string): { getUrl(provider?: string): Promise<string> };
}

export class ProviderError extends Error {
  readonly provider: ProviderName;
  readonly reason: string;
  constructor(provider: ProviderName, reason: string) {
    super(`${provider}: ${reason}`);
    this.provider = provider;
    this.reason = reason;
  }
}

/** Parse a text/event-stream body into its `data:` payloads. Stops at [DONE]. */
export async function* sseData(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let nl: number;
      while ((nl = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, nl).trim();
        buffer = buffer.slice(nl + 1);
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (data === '[DONE]') return;
        if (data) yield data;
      }
    }
  } finally {
    reader.releaseLock();
  }
}

/** Pull the text delta out of either Workers AI or OpenAI-style chunks. */
function deltaOf(json: string): string {
  const j = JSON.parse(json) as { response?: string; choices?: { delta?: { content?: string } }[] };
  return j.response ?? j.choices?.[0]?.delta?.content ?? '';
}

async function* textDeltas(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  for await (const data of sseData(body)) {
    const text = deltaOf(data);
    if (text) yield text;
  }
}

/**
 * Drop `<think>…</think>` blocks from a text stream, even when a tag is split across
 * chunks. A safety net for reasoning models whose thinking leaks into the answer text.
 */
export async function* stripThinking(src: AsyncIterable<string>): AsyncGenerator<string> {
  const OPEN = '<think>';
  const CLOSE = '</think>';
  let buf = '';
  let inside = false;
  for await (const chunk of src) {
    buf += chunk;
    while (true) {
      const tag = inside ? CLOSE : OPEN;
      const at = buf.indexOf(tag);
      if (at >= 0) {
        if (!inside && at > 0) yield buf.slice(0, at);
        buf = buf.slice(at + tag.length);
        inside = !inside;
        continue;
      }
      // Keep a tail that could be the start of a split tag; emit the rest.
      let keep = 0;
      for (let k = Math.min(tag.length - 1, buf.length); k > 0; k--) {
        if (tag.startsWith(buf.slice(-k))) {
          keep = k;
          break;
        }
      }
      if (!inside && buf.length > keep) yield buf.slice(0, buf.length - keep);
      buf = buf.slice(buf.length - keep);
      break;
    }
  }
  if (!inside && buf) yield buf;
}

/** Extra request fields per provider, e.g. to switch a reasoning model's thinking off. */
export type ExtraInput = Record<string, unknown>;

export function workersAI(
  ai: AiBinding | undefined,
  model: string,
  gateway?: GatewayConfig,
  extra: ExtraInput = {},
): Provider | null {
  if (!ai) return null;
  return {
    name: 'workers-ai',
    async stream(messages, opts) {
      let out: unknown;
      try {
        out = await ai.run(
          model,
          { ...extra, messages, stream: true, max_tokens: opts.maxTokens, temperature: opts.temperature },
          gateway ? { gateway: { id: gateway.id, skipCache: !!opts.skipCache, cacheTtl: gateway.cacheTtl } } : undefined,
        );
      } catch (err) {
        // Includes the "daily free allocation exceeded" error once the quota is used up.
        throw new ProviderError('workers-ai', String((err as Error)?.message ?? err).slice(0, 200));
      }
      if (!(out instanceof ReadableStream)) throw new ProviderError('workers-ai', 'expected a stream');
      return stripThinking(textDeltas(out as ReadableStream<Uint8Array>));
    },
  };
}

const GROQ_DIRECT = 'https://api.groq.com/openai/v1/chat/completions';

/**
 * Groq, optionally through AI Gateway. `gateway.baseUrl` resolves the gateway's Groq base
 * URL (e.g. https://gateway.ai.cloudflare.com/v1/<account>/<id>/groq).
 */
export function groq(
  apiKey: string | undefined,
  model: string,
  fetchImpl: typeof fetch = fetch,
  gateway?: GatewayConfig & { baseUrl: () => Promise<string> },
  extra: ExtraInput = {},
): Provider | null {
  if (!apiKey) return null;
  return {
    name: 'groq',
    async stream(messages, opts) {
      const baseHeaders: Record<string, string> = { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' };
      const body = JSON.stringify({
        ...extra,
        model,
        messages,
        stream: true,
        max_completion_tokens: opts.maxTokens,
        temperature: opts.temperature,
      });
      const post = (url: string, headers: Record<string, string>) => fetchImpl(url, { method: 'POST', headers, body });

      let res: Response | undefined;
      let gatewayFailure: string | undefined;
      if (gateway) {
        try {
          const url = `${(await gateway.baseUrl()).replace(/\/+$/, '')}/chat/completions`;
          const headers: Record<string, string> = { ...baseHeaders, 'cf-aig-cache-ttl': String(gateway.cacheTtl) };
          if (opts.skipCache) headers['cf-aig-skip-cache'] = 'true';
          res = await post(url, headers);
          if (!res.ok || !res.body) {
            gatewayFailure = `gateway HTTP ${res.status}`;
            res = undefined;
          }
        } catch (err) {
          gatewayFailure = `gateway ${String((err as Error)?.message ?? err).slice(0, 80)}`;
        }
      }
      // No gateway, or the gateway path failed: call Groq directly so a gateway problem never costs us the fallback.
      if (!res) {
        try {
          res = await post(GROQ_DIRECT, baseHeaders);
        } catch (err) {
          throw new ProviderError('groq', `${gatewayFailure ? `${gatewayFailure}; ` : ''}direct ${String((err as Error)?.message ?? err).slice(0, 80)}`);
        }
      }
      if (!res.ok || !res.body) {
        let detail = '';
        try {
          detail = (await res.text()).replace(/\s+/g, ' ').slice(0, 120);
        } catch {
          /* body unreadable: status alone is enough */
        }
        throw new ProviderError('groq', `${gatewayFailure ? `${gatewayFailure}; ` : ''}HTTP ${res.status}${detail ? ` ${detail}` : ''}`);
      }
      return stripThinking(textDeltas(res.body));
    },
  };
}

function withTimeout<T>(p: Promise<T>, ms: number, provider: ProviderName): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new ProviderError(provider, `no first token after ${ms} ms`)), ms);
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
}

export interface OpenedStream {
  provider: ProviderName;
  /** Providers that failed before this one answered, in order. */
  failed: { provider: ProviderName; reason: string }[];
  tokens: AsyncGenerator<string>;
}

/**
 * Try providers in order until one produces a first token.
 * Throws an AggregateError-like ProviderError list if all fail.
 */
export async function openWithFallback(
  providers: Provider[],
  messages: ChatMessage[],
  opts: GenOptions,
  firstTokenTimeoutMs = 15_000,
): Promise<OpenedStream> {
  const failed: OpenedStream['failed'] = [];
  for (const p of providers) {
    try {
      const gen = await withTimeout(p.stream(messages, opts), firstTokenTimeoutMs, p.name);
      const first = await withTimeout(gen.next(), firstTokenTimeoutMs, p.name);
      if (first.done) throw new ProviderError(p.name, 'empty response');
      async function* replay(): AsyncGenerator<string> {
        yield first.value;
        yield* gen;
      }
      return { provider: p.name, failed, tokens: replay() };
    } catch (err) {
      const reason = err instanceof ProviderError ? err.reason : String((err as Error)?.message ?? err);
      failed.push({ provider: p.name, reason: reason.slice(0, 200) });
    }
  }
  throw new AllProvidersFailed(failed);
}

export class AllProvidersFailed extends Error {
  readonly failed: OpenedStream['failed'];
  constructor(failed: OpenedStream['failed']) {
    super(`all providers failed: ${failed.map((f) => `${f.provider} (${f.reason})`).join('; ') || 'none configured'}`);
    this.failed = failed;
  }
}
