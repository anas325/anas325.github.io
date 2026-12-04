/**
 * Where the portfolio assistant Worker lives.
 * - Production: set PUBLIC_AGENT_URL at build time (GitHub repo variable AGENT_URL,
 *   passed in .github/workflows/deploy.yml). Unset = the widget is not rendered.
 * - `npm run dev`: defaults to the local mock (`cd worker && npm run mock`).
 * Accepts the Worker's base URL or its /chat endpoint.
 */
export const toChatUrl = (url: string) => (url ? url.trim().replace(/\/+$/, '').replace(/(\/chat)?$/, '/chat') : '');

export const AGENT_URL: string = toChatUrl(
  import.meta.env.PUBLIC_AGENT_URL || (import.meta.env.DEV ? 'http://localhost:8787/chat' : ''),
);
