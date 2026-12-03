import { getCollection, type CollectionEntry } from 'astro:content';
import { localePath, splitId, type Lang } from '@/i18n/utils';

export type Project = CollectionEntry<'projects'> & { lang: Lang; slug: string; href: string };
export type Post = CollectionEntry<'blog'> & { lang: Lang; slug: string; href: string; minutes: number };

/** ~220 wpm, ignoring code fences and MDX/HTML tags. */
export function readingTime(body = ''): number {
  const text = body
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#>*_`|\-[\]()]/g, ' ');
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

export async function getProjects(lang?: Lang): Promise<Project[]> {
  const all = await getCollection('projects');
  return all
    .map((p) => {
      const { lang: l, slug } = splitId(p.id);
      return { ...p, lang: l, slug, href: localePath(l, `projects/${slug}`) };
    })
    .filter((p) => !lang || p.lang === lang)
    .sort((a, b) => a.data.order - b.data.order);
}

export async function getPosts(lang?: Lang): Promise<Post[]> {
  const all = await getCollection('blog', ({ data }) => import.meta.env.DEV || !data.draft);
  return all
    .map((p) => {
      const { lang: l, slug } = splitId(p.id);
      return { ...p, lang: l, slug, href: localePath(l, `blog/${slug}`), minutes: readingTime(p.body) };
    })
    .filter((p) => !lang || p.lang === lang)
    .sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());
}

export const slugifyTag = (tag: string) =>
  tag
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** "TODO…" strings coming from frontmatter are rendered as visible placeholders. */
export const isTodo = (s: string | null | undefined) => !s || /^TODO\b/.test(s.trim());
