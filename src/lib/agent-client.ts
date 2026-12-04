/**
 * Browser client for the portfolio assistant Worker: streaming request + a
 * tiny, escape-first renderer for the model's answer (citations, bold, lists).
 * No dependencies; loaded only when the visitor first interacts with the widget.
 */

export type Role = 'user' | 'assistant';
export interface Message {
  role: Role;
  content: string;
}
export type Sources = Record<string, { title: string; url: string }>;
export type AgentEvent =
  | { type: 'meta'; provider: string; sources: Sources }
  | { type: 'token'; text: string }
  | { type: 'retract'; text: string }
  | { type: 'done'; provider: string; ms: number }
  | { type: 'error'; code: 'unavailable' | 'interrupted' };

export class AgentHttpError extends Error {
  readonly code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

export async function* streamAnswer(
  url: string,
  lang: string,
  messages: Message[],
  signal: AbortSignal,
): AsyncGenerator<AgentEvent> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lang, messages }),
    signal,
  });
  if (!res.ok || !res.body) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new AgentHttpError(res.status === 429 ? 'rate_limited' : res.status === 400 ? 'bad_request' : body.error ?? 'unavailable');
  }
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    let sep: number;
    while ((sep = buffer.indexOf('\n\n')) >= 0) {
      const block = buffer.slice(0, sep);
      buffer = buffer.slice(sep + 2);
      for (const line of block.split('\n')) {
        if (line.startsWith('data: ')) yield JSON.parse(line.slice(6)) as AgentEvent;
      }
    }
  }
}

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ESC[c]);

/** Make a knowledge URL relative to this site and switch it to the page language. */
function localize(url: string, lang: string): string {
  try {
    const u = new URL(url);
    return (u.pathname.replace(/^\/(en|fr)\//, `/${lang}/`) + u.hash) || '/';
  } catch {
    return '#';
  }
}

/**
 * Render streamed model text to safe HTML. Everything is escaped first; only
 * known citation ids become links, so the model cannot inject URLs or markup.
 */
export function renderAnswer(text: string, sources: Sources, lang: string): string {
  const cited = new Set<string>();
  let t = text.replace(/\[\[[^\]]*\]?$/, ''); // hide a citation still being streamed
  t = esc(t);
  t = t.replace(/\s*\[\[([^\]]+)\]\]/g, (_m, ids: string) =>
    ids
      .split(/[,\s]+/)
      .filter((id) => sources[id] && !cited.has(id) && cited.add(id))
      .map((id) => `<a class="cite" href="${esc(localize(sources[id].url, lang))}">${esc(sources[id].title)}</a>`)
      .join(''),
  );
  t = t.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');

  const out: string[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length) out.push(`<ul>${list.map((li) => `<li>${li}</li>`).join('')}</ul>`);
    list = [];
  };
  for (const raw of t.split('\n')) {
    const line = raw.trim();
    const item = line.match(/^[-*•]\s+(.*)$/);
    if (item) list.push(item[1]);
    else {
      flush();
      if (line) out.push(`<p>${line}</p>`);
    }
  }
  flush();
  return out.join('');
}
