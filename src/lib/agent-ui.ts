/**
 * Conversation UI for the "Ask about Anas" widget (see AskAgent.astro).
 * Imported lazily on first interaction, so it costs nothing on page load.
 */
import { AgentHttpError, renderAnswer, streamAnswer, type Message, type Sources } from './agent-client';

export interface AgentStrings {
  you: string;
  thinking: string;
  errors: Record<'rate_limited' | 'unavailable' | 'network' | 'interrupted' | 'bad_request', string>;
  fallbackLinks: string;
}

const MAX_HISTORY = 6; // messages sent back for context (3 exchanges)

export function mount(root: HTMLElement) {
  const url = root.dataset.url!;
  const lang = root.dataset.lang ?? 'en';
  const strings = JSON.parse(root.dataset.i18n ?? '{}') as AgentStrings;
  const panel = root.querySelector<HTMLElement>('.ask__panel')!;
  const log = root.querySelector<HTMLElement>('.ask__log')!;
  const clear = root.querySelector<HTMLButtonElement>('.ask__clear')!;

  let history: Message[] = [];
  let controller: AbortController | null = null;

  const scrollToEnd = () => {
    log.scrollTop = log.scrollHeight;
  };

  function bubble(kind: 'user' | 'assistant'): HTMLElement {
    const el = document.createElement('div');
    el.className = `msg msg--${kind}`;
    log.append(el);
    return el;
  }

  function showError(el: HTMLElement, code: keyof AgentStrings['errors']) {
    el.classList.add('msg--error');
    const extra = code === 'unavailable' || code === 'network' ? ` ${strings.fallbackLinks}` : '';
    el.innerHTML = `<p>${strings.errors[code] ?? strings.errors.unavailable}${extra}</p>`;
  }

  async function ask(question: string) {
    const q = question.trim().slice(0, 500);
    if (!q) return;
    controller?.abort();
    controller = new AbortController();
    const { signal } = controller;

    panel.hidden = false;
    const user = bubble('user');
    user.textContent = q;
    const answer = bubble('assistant');
    answer.innerHTML = `<span class="typing" aria-label="${strings.thinking}"><i></i><i></i><i></i></span>`;
    log.setAttribute('aria-busy', 'true');
    scrollToEnd();

    const messages: Message[] = [...history, { role: 'user', content: q }];
    let text = '';
    let sources: Sources = {};
    let ok = false;
    try {
      for await (const evt of streamAnswer(url, lang, messages, signal)) {
        if (evt.type === 'meta') sources = evt.sources;
        else if (evt.type === 'token') {
          text += evt.text;
          answer.innerHTML = renderAnswer(text, sources, lang);
          scrollToEnd();
        } else if (evt.type === 'retract') {
          text = evt.text;
          answer.innerHTML = renderAnswer(text, {}, lang);
        } else if (evt.type === 'error') {
          if (evt.code === 'interrupted' && text) answer.insertAdjacentHTML('beforeend', `<p class="msg__note">${strings.errors.interrupted}</p>`);
          else showError(answer, evt.code);
        } else if (evt.type === 'done') ok = !!text;
      }
    } catch (err) {
      if (signal.aborted) return;
      showError(answer, err instanceof AgentHttpError ? (err.code as keyof AgentStrings['errors']) : 'network');
    } finally {
      if (!signal.aborted) log.setAttribute('aria-busy', 'false');
    }
    if (ok) history = [...messages, { role: 'assistant' as const, content: text }].slice(-MAX_HISTORY);
    scrollToEnd();
  }

  clear.addEventListener('click', () => {
    controller?.abort();
    history = [];
    log.replaceChildren();
    log.setAttribute('aria-busy', 'false');
    panel.hidden = true;
    root.querySelector<HTMLInputElement>('input')?.focus();
  });

  return { ask };
}
