/**
 * /knowledge.json — the portfolio assistant's knowledge base.
 *
 * Generated at build time from the same content the site renders (project MDX,
 * experience/KPI/site JSON, published posts) plus src/data/about.md, so the
 * agent can never drift from the site. The Cloudflare Worker fetches this file
 * at runtime and caches it; nothing needs redeploying when content changes.
 */
import type { APIRoute } from 'astro';
import { getPosts, getProjects, isTodo } from '@/lib/content';
import { getExperience, getKpis, getSite } from '@/data';
import { useTranslations } from '@/i18n/utils';
import about from '@/data/about.md?raw';

export interface KnowledgeSource {
  id: string;
  title: string;
  url: string;
  text: string;
}

const LANG = 'en' as const; // the model answers in either language from English facts

/** Strip MDX/JSX noise and placeholders so only real facts remain. */
function cleanBody(body = ''): string {
  return body
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '') // JSX comments
    .replace(/<span class="todo">[\s\S]*?<\/span>/g, '')
    .replace(/<[^>]+>/g, '')
    .split('\n')
    .filter((l) => !/TODO/.test(l))
    .join('\n')
    .replace(/^#+\s*Notes\s*$/gim, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function cleanAbout(md: string): string {
  return md
    .replace(/<!--[\s\S]*?-->/g, '')
    .split('\n')
    .filter((l) => !/TODO/.test(l))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export const GET: APIRoute = async () => {
  const site = getSite();
  const t = useTranslations(LANG);
  const abs = (path: string) => new URL(path, site.url).href;
  const sources: KnowledgeSource[] = [];

  const kpis = getKpis()
    .filter((k) => k.value !== null)
    .map((k) => `- ${t.kpis[k.id]}: ${k.value}${k.suffix}`)
    .join('\n');
  sources.push({
    id: 'profile',
    title: 'Profile',
    url: abs('/en/'),
    text: [
      `Name: ${site.name}`,
      `Location: ${site.location}`,
      `Headline: ${t.hero.pitch.replace(/\*/g, '')}`,
      `Summary: ${t.hero.intro}`,
      `At a glance:\n${kpis}`,
      cleanAbout(about),
    ].join('\n'),
  });

  for (const p of await getProjects(LANG)) {
    const d = p.data;
    const highlights = d.highlights
      .filter((h) => !isTodo(h.body))
      .map((h) => `- ${h.title}: ${h.body}`)
      .join('\n');
    sources.push({
      id: p.slug,
      title: d.title,
      url: abs(p.href),
      text: [
        `Project: ${d.title} — ${d.tagline}`,
        d.context && `Context: ${d.context}`,
        d.year && `Year: ${d.year}`,
        `Summary: ${d.summary}`,
        `Stack: ${d.stack.join(', ')}`,
        highlights && `Design decisions and results:\n${highlights}`,
        d.links.github ? `Source code: ${d.links.github}` : 'Source code: private repository (not public).',
        cleanBody(p.body),
      ]
        .filter(Boolean)
        .join('\n'),
    });
  }

  for (const e of getExperience(LANG)) {
    const period = [e.start, e.end].filter(Boolean).join(' to ');
    sources.push({
      id: `exp-${e.id}`,
      title: `${e.org} — ${e.role}`,
      url: abs('/en/#experience'),
      text: [
        `${e.kind === 'work' ? 'Work experience' : 'Education'}: ${e.role} at ${e.org}`,
        period && `Period: ${period}`,
        e.location && `Location: ${e.location}`,
        ...e.bullets.filter((b): b is string => !!b).map((b) => `- ${b}`),
      ]
        .filter(Boolean)
        .join('\n'),
    });
  }

  for (const post of await getPosts(LANG)) {
    if (post.data.draft) continue;
    sources.push({
      id: `post-${post.slug}`,
      title: post.data.title,
      url: abs(post.href),
      text: `Write-up: ${post.data.title}\n${post.data.description}\n${cleanBody(post.body)}`,
    });
  }

  sources.push({
    id: 'contact',
    title: 'Contact',
    url: abs('/en/#contact'),
    text: [
      t.contact.lead,
      site.email && `Email: ${site.email}`,
      `LinkedIn: ${site.links.linkedin}`,
      `GitHub: ${site.links.github}`,
      site.cvUrl && `CV (PDF): ${abs(site.cvUrl)}`,
    ]
      .filter(Boolean)
      .join('\n'),
  });

  const body = { version: 1, generatedAt: new Date().toISOString(), sources };
  return new Response(JSON.stringify(body, null, 2), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
