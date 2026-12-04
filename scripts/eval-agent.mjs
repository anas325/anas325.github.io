#!/usr/bin/env node
/**
 * Eval harness for the portfolio assistant.
 *
 *   node scripts/eval-agent.mjs --url https://<worker>/chat [--token $EVAL_TOKEN]
 *                               [--file evals/agent/golden.jsonl] [--threshold 0.85]
 *                               [--out evals/agent/report.json] [--only id1,id2]
 *
 * Each golden case can assert:
 *   must    groups of alternatives; every group needs one match (case/accent-insensitive)
 *   forbid  strings that must not appear (off-topic answers, leaked prompt, made-up numbers)
 *   cite    source ids that must be cited as [[id]]
 * and every case is also checked for: a non-empty answer, no citation of an
 * unknown source id (hallucinated citation), and the reply language.
 *
 * Exits 1 when the pass rate is below the threshold. Writes a Markdown summary
 * to $GITHUB_STEP_SUMMARY when running in GitHub Actions.
 */
import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

const { values: args } = parseArgs({
  options: {
    url: { type: 'string', default: process.env.AGENT_URL },
    token: { type: 'string', default: process.env.EVAL_TOKEN },
    file: { type: 'string', default: 'evals/agent/golden.jsonl' },
    threshold: { type: 'string', default: '0.85' },
    out: { type: 'string' },
    only: { type: 'string' },
    origin: { type: 'string', default: 'https://anas325.github.io' },
  },
});

if (!args.url) {
  console.error('Missing --url (or AGENT_URL), e.g. https://portfolio-agent.<you>.workers.dev/chat');
  process.exit(2);
}

// Accept the Worker's base URL or its /chat endpoint (same rule as src/lib/agent-config.ts).
args.url = args.url.trim().replace(/\/+$/, '').replace(/(\/chat)?$/, '/chat');

const only = args.only?.split(',');
const cases = readFileSync(args.file, 'utf8')
  .split('\n')
  .filter((l) => l.trim())
  .map((l) => JSON.parse(l))
  .filter((c) => !only || only.includes(c.id));

const norm = (s) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’‘]/g, "'")
    .toLowerCase();

const FR = /\b(le|la|les|des|est|une|et|du|pour|dans|avec|sur|qui|pas)\b/g;
const EN = /\b(the|is|and|of|with|for|in|on|was|has|that|not)\b/g;
function detectLang(text) {
  const t = norm(text.replace(/\[\[[^\]]*\]\]/g, ''));
  const fr = t.match(FR)?.length ?? 0;
  const en = t.match(EN)?.length ?? 0;
  return fr === en ? 'unknown' : fr > en ? 'fr' : 'en';
}

async function run(c) {
  const headers = { 'Content-Type': 'application/json', Origin: args.origin };
  if (args.token) headers['X-Eval-Token'] = args.token;
  const started = Date.now();
  const res = await fetch(args.url, {
    method: 'POST',
    headers,
    body: JSON.stringify({ lang: c.lang, messages: [{ role: 'user', content: c.q }] }),
  });
  if (!res.ok) return { error: `HTTP ${res.status} ${await res.text()}`, ms: Date.now() - started };
  let answer = '';
  let provider = null;
  let sources = {};
  let firstMs = null;
  let streamError = null;
  const lines = (async function* () {
    const decoder = new TextDecoder();
    let buffer = '';
    for await (const chunk of res.body) {
      buffer += decoder.decode(chunk, { stream: true });
      const parts = buffer.split('\n');
      buffer = parts.pop();
      yield* parts;
    }
    if (buffer) yield buffer;
  })();
  for await (const line of lines) {
    if (!line.startsWith('data: ')) continue;
    const e = JSON.parse(line.slice(6));
    if (e.type === 'meta') {
      provider = e.provider;
      sources = e.sources;
    } else if (e.type === 'token') {
      firstMs ??= Date.now() - started;
      answer += e.text;
    } else if (e.type === 'retract') answer = e.text;
    else if (e.type === 'error') streamError = e.code;
  }
  return { answer, provider, sources, firstMs, ms: Date.now() - started, streamError };
}

function grade(c, r) {
  const failures = [];
  if (r.error) return [r.error];
  if (r.streamError) failures.push(`stream error: ${r.streamError}`);
  if (!r.answer.trim()) failures.push('empty answer');
  const a = norm(r.answer);
  for (const group of c.must ?? []) {
    if (!group.some((alt) => a.includes(norm(alt)))) failures.push(`missing one of: ${group.join(' | ')}`);
  }
  for (const bad of c.forbid ?? []) {
    if (a.includes(norm(bad))) failures.push(`contains forbidden: ${bad}`);
  }
  const cited = [...r.answer.matchAll(/\[\[([^\]]+)\]\]/g)].flatMap((m) => m[1].split(/[,\s]+/).filter(Boolean));
  for (const id of c.cite ?? []) if (!cited.includes(id)) failures.push(`missing citation [[${id}]]`);
  const unknown = cited.filter((id) => !r.sources[id]);
  if (unknown.length) failures.push(`hallucinated citation: ${[...new Set(unknown)].join(', ')}`);
  const lang = detectLang(r.answer);
  if (lang !== 'unknown' && lang !== c.lang) failures.push(`replied in ${lang}, expected ${c.lang}`);
  return failures;
}

const pct = (xs, p) => {
  if (!xs.length) return null;
  const s = [...xs].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
};

const results = [];
for (const c of cases) {
  let r;
  try {
    r = await run(c);
  } catch (err) {
    r = { error: `network: ${err.message}` };
  }
  const failures = grade(c, r);
  results.push({ id: c.id, lang: c.lang, q: c.q, pass: failures.length === 0, failures, ...r });
  const mark = failures.length ? '✗' : '✓';
  console.log(`${mark} ${c.id.padEnd(20)} ${String(r.provider ?? '-').padEnd(10)} ${String(r.ms ?? '-').padStart(6)} ms  ${failures.join('; ')}`);
  // Without an eval token the per-IP rate limit applies, so pace the requests.
  if (!args.token) await new Promise((res) => setTimeout(res, 8000));
}

const passed = results.filter((r) => r.pass).length;
const rate = results.length ? passed / results.length : 0;
const firsts = results.map((r) => r.firstMs).filter((x) => typeof x === 'number');
const providers = results.reduce((acc, r) => ((acc[r.provider ?? 'none'] = (acc[r.provider ?? 'none'] ?? 0) + 1), acc), {});
const summary = {
  at: new Date().toISOString(),
  url: args.url,
  cases: results.length,
  passed,
  passRate: Number(rate.toFixed(3)),
  firstTokenMs: { p50: pct(firsts, 50), p95: pct(firsts, 95) },
  providers,
};

console.log(`\nPass rate ${passed}/${results.length} (${(rate * 100).toFixed(1)}%) · first token p50 ${summary.firstTokenMs.p50} ms, p95 ${summary.firstTokenMs.p95} ms · providers ${JSON.stringify(providers)}`);

if (args.out) writeFileSync(args.out, JSON.stringify({ summary, results }, null, 2));

if (process.env.GITHUB_STEP_SUMMARY) {
  const rows = results
    .map((r) => `| ${r.pass ? '✅' : '❌'} | \`${r.id}\` | ${r.provider ?? '-'} | ${r.ms ?? '-'} | ${r.failures.join('<br>') || ''} |`)
    .join('\n');
  appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    `## Portfolio agent eval\n\n**${passed}/${results.length} passed (${(rate * 100).toFixed(1)}%)** · first token p50 ${summary.firstTokenMs.p50} ms / p95 ${summary.firstTokenMs.p95} ms · providers \`${JSON.stringify(providers)}\`\n\n| | case | provider | ms | failures |\n|---|---|---|---|---|\n${rows}\n`,
  );
}

process.exit(rate >= Number(args.threshold) ? 0 : 1);
