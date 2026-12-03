# anas325.github.io

Personal portfolio of Anas Wardi, a Data & AI engineering student. Built with
[Astro](https://astro.build) and deployed to GitHub Pages. It is a static site
with no backend, no tracking and very little client JS (theme toggle and hero
diagram only, both inlined).

- **Bilingual:** `/en/…` and `/fr/…`, and `/` redirects to `/en/`
- **Content:** MDX collections for projects and write-ups, one file per language
- **Data:** `src/data/*.json`, loaded through a single module (`src/data/index.ts`)
- **Design:** plain CSS with design tokens (`src/styles/tokens.css`), dark by default with a light toggle.
  Inter + JetBrains Mono, plus Instrument Serif italic for one accent word per headline

Every unknown is a visible `TODO`. See [CONTENT_TODO.md](CONTENT_TODO.md).

## Run locally

Requires Node 22.23.4+ (Astro 7 minimum; CI uses Node 24).

```sh
npm install
npm run dev        # http://localhost:4321  (dev server, drafts visible)
npm run build      # type-check (astro check) + static build into dist/
npm run preview    # serve dist/ locally
```

`npm run og` regenerates `public/og.png` (the Open Graph image) from `scripts/og.mjs`.

## Project layout

```
.github/workflows/deploy.yml   Build + deploy to GitHub Pages on push to main
public/                        favicon.svg, og.png, robots.txt (copied as-is)
scripts/og.mjs                 OG image generator (sharp)
src/
  content.config.ts            Collection schemas (projects, blog)
  content/projects/{en,fr}/    One MDX per project per language
  content/blog/{en,fr}/        One MDX per post per language
  data/
    index.ts                   ← the only place JSON data is read
    site.json                  name, links, email, CV url
    kpis.json                  hero KPI tiles
    experience.json            timeline entries (EN/FR)
    github.json                reserved for the scheduled data refresh
    architectures.ts           project architecture diagrams
  i18n/{en,fr}.json            every UI string
  i18n/utils.ts                locale helpers
  lib/content.ts               collection queries, reading time, tag slugs
  components/                  HeroPipeline, KpiBoard, StackChart, ArchDiagram, …
  layouts/Base.astro           <html>, head/SEO, header, footer
  pages/
    index.astro                / → /en/ redirect
    404.astro
    [lang]/index.astro         home: hero, KPIs, projects, experience, write-ups, contact
    [lang]/projects/…          list + [slug] case study
    [lang]/blog/…              list, [slug] post, tags/[tag]
    [lang]/rss.xml.ts          RSS per language
  styles/tokens.css            colors, type scale, spacing, motion
  styles/global.css            reset, base, utilities, prose, Shiki dual theme
```

## Add a project

1. Create `src/content/projects/en/<slug>.mdx` and `src/content/projects/fr/<slug>.mdx`.
   Use the **same filename** in both folders, because the language toggle relies on it.
2. Fill in the frontmatter. The schema in `src/content.config.ts` validates it at build time:

   ```yaml
   title: My Project
   tagline: One line shown on cards.
   summary: One paragraph shown at the top of the case study.
   context: Capstone (PFA)          # optional
   year: "2026"                     # optional
   order: 4                         # sort order
   featured: true                   # featured projects (max 3) appear on the home page
   stack: [Python, Kafka, Spark]
   layers: [sources, kafka, spark]  # hero layers: sources kafka spark lake models dashboard
   architecture: my-project         # key in src/data/architectures.ts
   highlights:                      # 3–5 items
     - title: A design decision
       body: Why it was made.
   links: { github: null, demo: null }
   screenshot: null                 # e.g. /screenshots/my-project.png (put the file in public/)
   screenshotAlt: Dashboard showing …
   ```

3. Add the diagram to `src/data/architectures.ts`. Nodes sit on a grid (`col`, `row`, optional
   `colSpan`/`rowSpan`) and edges connect node ids. Any text can be `{ en, fr }`. The build
   prints a warning if a label is likely to overflow its box.
4. Optional: write long-form notes in the MDX body. It is rendered below the screenshot.

A highlight `body` that starts with `TODO` is rendered as a visible placeholder.

## Add a write-up

Create `src/content/blog/en/<slug>.mdx` (and `fr/<slug>.mdx` with the same filename if you translate it):

```yaml
---
title: Title
description: One sentence for lists, RSS and meta description.
pubDate: 2027-01-15
updatedDate: 2027-02-01   # optional
tags: [kafka, spark]
draft: false              # true = only visible in `npm run dev`
---
```

Reading time, tag pages and RSS (`/en/rss.xml`, `/fr/rss.xml`) are generated automatically.
If a post has no translation, the language toggle on that post falls back to the other
language's write-ups index.

## Edit UI text, KPIs, experience

- UI strings: `src/i18n/en.json` and `src/i18n/fr.json` (keep the keys identical).
  Wrap one word in `*asterisks*` in a headline string (hero pitch, section titles) to render it
  in the serif italic accent, e.g. `"Featured *projects*"`. Use it once per headline at most.
- KPIs: `src/data/kpis.json`. Set `value` (number or short string). `null` shows TODO.
- Timeline: `src/data/experience.json`. A `null` bullet or location shows TODO.
- Email / CV: `src/data/site.json` (`email`, `cvUrl`; for the CV, put the PDF in `public/` and set `"/cv.pdf"`).

## Deploy (GitHub Pages)

1. Create a public repo named **`anas325.github.io`** and push this project to `main`:
   ```sh
   git init -b main
   git add .
   git commit -m "Initial portfolio"
   git remote add origin https://github.com/anas325/anas325.github.io.git
   git push -u origin main
   ```
2. In the repo, open **Settings → Pages → Build and deployment** and set **Source** to **GitHub Actions**.
3. Every push to `main` runs `.github/workflows/deploy.yml` (`withastro/action` → `actions/deploy-pages`).
   You can also run it manually from the **Actions** tab (`workflow_dispatch`).

The site is served at `https://anas325.github.io/` (`site` in `astro.config.mjs`, `base: '/'`).

## Later: scheduled data refresh

All build-time data goes through `src/data/index.ts`. To add fresh GitHub stats later:

1. Add a step or workflow that writes `src/data/github.json` (e.g. with the GitHub API),
   then builds and deploys. You can add a `schedule:` cron trigger to `deploy.yml`.
2. Extend `getGithubStats()` in `src/data/index.ts` with the real shape and render it
   (for example as extra KPI tiles).

No component reads JSON directly, so nothing else needs to change.

## Quality checklist

- `npm run build` runs `astro check` (types + content schema) before building.
- Run Lighthouse (Chrome DevTools → Lighthouse) on `/en/` and a project page after deploying.
- Theme: the stored choice wins, then `prefers-color-scheme`, then dark. An inline script sets it before first paint.
- Motion: the particle flow and the status pulse stop under `prefers-reduced-motion`.
