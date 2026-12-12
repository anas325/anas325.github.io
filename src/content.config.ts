import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/** Pipeline layers shown in the hero diagram. Keep in sync with HeroPipeline. */
export const LAYERS = ['sources', 'kafka', 'spark', 'lake', 'models', 'dashboard'] as const;

/** 2–4 headline figures shown on a showcase panel. */
const metrics = z.array(z.object({ value: z.string(), label: z.string() })).max(4).default([]);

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
    /** Extra hand-drawn diagram shown under the architecture one. */
    graph: z.enum(['cdc']).nullable().default(null),
    /** 3–5 results or design decisions */
    highlights: z.array(z.object({ title: z.string(), body: z.string() })).min(3).max(5),
    links: z
      .object({
        github: z.url().nullable().default(null),
        demo: z.url().nullable().default(null),
      })
      .default({ github: null, demo: null }),
    /**
     * Something visitors can use right now, shown as a LIVE panel on the
     * project page and a LIVE badge on its card.
     * - dashboard: an external dashboard. `embeddable` stays false until its
     *   server allows framing (Grafana allow_embedding + CSP frame-ancestors);
     *   until then the panel opens it in a new tab.
     * - agent: the site's own assistant, embedded in the panel.
     */
    live: z
      .discriminatedUnion('kind', [
        z.object({
          kind: z.literal('dashboard'),
          url: z.url(),
          embeddable: z.boolean().default(false),
          stat: z.string().optional(),
          metrics,
        }),
        z.object({
          kind: z.literal('agent'),
          stat: z.string().optional(),
          description: z.string(),
          metrics,
          suggestions: z.array(z.string()).max(4).default([]),
        }),
      ])
      .nullable()
      .default(null),
    /**
     * An animated, illustrative replay of one run, for projects with no public
     * demo. Always labelled as a replay; `caption` says what it is and isn't.
     */
    replay: z
      .object({
        stat: z.string().optional(),
        description: z.string(),
        caption: z.string(),
        metrics,
        nodes: z.array(z.object({ id: z.string(), label: z.string() })).min(2).max(7),
        steps: z.array(z.object({ node: z.string(), text: z.string() })).min(2).max(20),
      })
      .refine((r) => r.steps.every((st) => r.nodes.some((n) => n.id === st.node)), {
        message: 'every replay step must use a node id from replay.nodes',
      })
      .nullable()
      .default(null),
    /**
     * Headline figures next to a decorative animation, for projects with
     * neither `live` nor `replay`. `caption` says the visual is not real data.
     */
    spotlight: z
      .object({
        visual: z.enum(['news-prices']),
        title: z.string(),
        description: z.string(),
        caption: z.string(),
        metrics,
      })
      .nullable()
      .default(null),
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
