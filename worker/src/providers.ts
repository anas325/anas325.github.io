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
}

export interface Provider {
  name: ProviderName;
  stream(messages: ChatMessage[], opts: GenOptions): Promise<AsyncGenerator<string>>;
}

export interface AiBinding {
  run(model: string, input: unknown): Promise<unknown>;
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

export function workersAI(ai: AiBinding | undefined, model: string): Provider | null {
  if (!ai) return null;
  return {
    name: 'workers-ai',
    async stream(messages, opts) {
      let out: unknown;
      try {
        out = await ai.run(model, {
          messages,
          stream: true,
          max_tokens: opts.maxTokens,
          temperature: opts.temperature,
        });
      } catch (err) {
        // Includes the "daily free allocation exceeded" error once the quota is used up.
        throw new ProviderError('workers-ai', String((err as Error)?.message ?? err).slice(0, 200));
      }
      if (!(out instanceof ReadableStream)) throw new ProviderError('workers-ai', 'expected a stream');
      return textDeltas(out as ReadableStream<Uint8Array>);
    },
  };
}

export function groq(
  apiKey: string | undefined,
  model: string,
  fetchImpl: typeof fetch = fetch,
): Provider | null {
  if (!apiKey) return null;
  return {
    name: 'groq',
    async stream(messages, opts) {
      const res = await fetchImpl('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          messages,
          stream: true,
          max_tokens: opts.maxTokens,
          temperature: opts.temperature,
        }),
      });
      if (!res.ok || !res.body) throw new ProviderError('groq', `HTTP ${res.status}`);
      return textDeltas(res.body);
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
