import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/** Pipeline layers shown in the hero diagram. Keep in sync with HeroPipeline. */
export const LAYERS = ['sources', 'kafka', 'spark', 'lake', 'models', 'dashboard'] as const;

/**
 * Projects: one MDX file per language, same filename in each folder.
 *   src/content/projects/en/bvc.mdx  ->  /en/projects/bvc/
 *   src/content/projects/fr/bvc.mdx  ->  /fr/projects/bvc/
 */
const projects = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    tagline: z.string(),
    summary: z.string(),
    context: z.string().optional(), // e.g. "Capstone (PFA)"
    year: z.string().optional(),
    order: z.number().default(99),
    featured: z.boolean().default(false),
    stack: z.array(z.string()),
    layers: z.array(z.enum(LAYERS)).default([]),
    /** Key in src/data/architectures.ts */
    architecture: z.string(),
    /** 3–5 results or design decisions */
    highlights: z.array(z.object({ title: z.string(), body: z.string() })).min(3).max(5),
    links: z
      .object({
        github: z.url().nullable().default(null),
        demo: z.url().nullable().default(null),
      })
      .default({ github: null, demo: null }),
    screenshot: z.string().nullable().default(null),
    screenshotAlt: z.string().optional(),
  }),
});

/**
 * Blog posts: one MDX file per language, same filename for translations.
 */
const blog = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
  }),
});

export const collections = { projects, blog };
