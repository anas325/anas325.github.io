import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getPosts } from '@/lib/content';
import { langPaths, useTranslations, type Lang } from '@/i18n/utils';

// Not published until there is at least one non-draft post.
export const getStaticPaths = async () => ((await getPosts()).length ? langPaths() : []);

export async function GET(context: APIContext) {
  const lang = context.params.lang as Lang;
  const t = useTranslations(lang);
  const posts = await getPosts(lang);
  return rss({
    title: t.blog.rssTitle,
    description: t.meta.blogDescription,
    site: context.site!,
    items: posts.map((p) => ({
      title: p.data.title,
      description: p.data.description,
      pubDate: p.data.pubDate,
      link: p.href,
      categories: p.data.tags,
    })),
    customData: `<language>${lang}</language>`,
  });
}
