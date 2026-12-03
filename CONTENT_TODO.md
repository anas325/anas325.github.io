# Content TODO

Every placeholder that is still on the site. Each one is rendered as a visible
amber `TODO` marker. Search the repo for `TODO` or `null` to find them.

## Identity and links: `src/data/site.json`

- [ ] `email`: your email address (`null` → Contact shows TODO, no mailto link)
- [ ] `cvUrl`: put your CV PDF in `public/` (e.g. `public/cv-anas-wardi.pdf`) and set `"/cv-anas-wardi.pdf"`
- [ ] Check the LinkedIn URL: `https://www.linkedin.com/in/anas-wardi-011b43319/`

## Hero KPIs: `src/data/kpis.json`

Set `value` for each tile (number or short string such as `"10+"`; optional `suffix`):

- [ ] `projects`: projects shipped
- [ ] `technologies`: technologies used
- [ ] `certifications`: certifications earned
- [ ] `years`: years building / coding

(The "Stack frequency" chart next to them is computed from project frontmatter and needs no input.)

## Experience: `src/data/experience.json`

Each `null` bullet renders a TODO. Fill both `en` and `fr`, and add or remove bullets freely.

- [ ] **Danone, AI Engineer Intern** (Jul–Sep 2026): 3 bullets × EN/FR
- [ ] **Anailynis, Data Engineer Intern** (2025):
  - [ ] exact months for `start` / `end` (currently just `"2025"`)
  - [ ] `location` (EN/FR), e.g. city · remote/on-site
  - [ ] 3 bullets × EN/FR
- [ ] **EMSI Casablanca** (2022–2027): 2 bullets × EN/FR (e.g. major, relevant coursework, clubs), or delete them
- [ ] Optional: `tags` per entry (not rendered yet)

## Projects: `src/content/projects/{en,fr}/*.mdx`

For **each** of `bvc.mdx`, `ais.mdx` and `cdc-refiner.mdx`, in both languages:

- [ ] `links.github`: repository URL (button shows TODO while `null`)
- [ ] `links.demo`: demo/video URL, or leave `null` (button shows TODO)
- [ ] `screenshot` + `screenshotAlt`: add an image in `public/screenshots/` and set e.g. `/screenshots/bvc.png`
- [ ] **Results** highlight (the last item starts with `TODO`). Add a real metric:
  - [ ] BVC: model metric (accuracy / F1), backtest result vs. buy-and-hold, period covered
  - [ ] AIS: messages per day, vessels tracked, live-view latency
  - [ ] CDC Refiner: gap-detection precision / recall and the size of the annotated set
- [ ] `## Notes` body: optional long-form write-up, or delete the section
- [ ] Optional: `year`, and `context` for AIS and CDC Refiner (e.g. "Personal project", "Course project")

Review these. They were written from your brief, so confirm they match what you built:

- [ ] The 3–4 design-decision highlights per project (the rationale is my wording, not yours)
- [ ] The architecture diagrams in `src/data/architectures.ts`. Check every arrow, especially:
  - BVC: PostgreSQL → LLM sentiment → Random Forest; Neo4j → Streamlit
  - AIS: which dashboard tool you used (the stack chips have no dashboard tool yet); where weather/port enrichment happens
  - CDC Refiner: what the RAG step retrieves from (add a vector store node if you have one)
- [ ] Stack chips (e.g. AIS lists "Data lake" generically; name the storage, such as MinIO or Parquet on disk)
- [ ] Hero layer mapping (`layers:` in frontmatter). Controls which projects light up on hover.

## Write-ups: `src/content/blog/{en,fr}/hello-pipeline.mdx`

- [ ] Replace the placeholder post (title, description, body, tags, date), or set `draft: true`
- [ ] Optional: rename the file (the URL slug); keep the same name in `en/` and `fr/`

## Site copy: `src/i18n/{en,fr}.json`

Not placeholders, but worth a read in your own voice:

- [ ] `hero.pitch`, `hero.intro`, `hero.eyebrow`
- [ ] `contact.lead`
- [ ] `meta.siteDescription` (used by search engines and link previews)

## Assets

- [ ] `public/og.png`: generated social preview. Edit `scripts/og.mjs` and run `npm run og` if you change the pitch.
- [ ] Optional: replace `public/favicon.svg`

## After first deploy

- [ ] Enable Pages: repo **Settings → Pages → Source: GitHub Actions**
- [ ] Run Lighthouse on `/en/`, `/fr/`, and a project page
- [ ] Submit `https://anas325.github.io/sitemap-index.xml` in Google Search Console (optional)
