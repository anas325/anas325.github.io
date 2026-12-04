# Content TODO

What is still open. Placeholders render as amber `TODO` markers; search the repo for `TODO`.

## Files to add

- [ ] `public/cv-anas-wardi.pdf`: `cvUrl` already points here, so the CV link 404s until it exists
- [ ] Screenshots: add images in `public/screenshots/` and set `screenshot` + `screenshotAlt`
      in `src/content/projects/{en,fr}/{bvc,ais,cdc-refiner}.mdx`
- [ ] `public/og.png` (edit `scripts/og.mjs`, run `npm run og`) and optionally `public/favicon.svg`

## Project Results metrics (last highlight in each project, EN + FR)

- [ ] **BVC**: J+1 direction classifier accuracy/F1 from MLflow; Sharpe, max drawdown and
      cumulative return vs buy-and-hold from the backtest page
- [ ] **AIS**: msgs/day (`position_history`, last 24 h), vessels tracked (`count(DISTINCT mmsi)`
      on `vessel_latest`), live-view latency (~10–20 s with the 10 s trigger; check `stream_metrics`)
- [ ] **CDC Refiner**: run `evals/run_benchmark.py` over the full annotated set (k≥3) and publish
      the averaged precision/recall plus the set size. Don't publish the single-run numbers.

## Portfolio assistant

- [ ] Fill the `TODO` lines in `src/data/about.md` (availability date, languages, pronouns, interests).
      Lines containing TODO are left out of the agent's knowledge until you replace them.
- [ ] Deploy the Worker and set `AGENT_URL`: see `worker/README.md`. Until then the widget stays hidden.
- [ ] After the first eval run, add the pass rate to the Portfolio Assistant page if you want a Results line.

## Optional

- [ ] `## Notes` long-form section in each project, or delete it
- [ ] First real write-up (replaces `hello-pipeline.mdx`, currently `draft: true`).
      Idea: why the AIS pipeline separates the hot and cold paths
- [ ] Re-read `hero.*`, `contact.lead`, `meta.siteDescription` in `src/i18n/{en,fr}.json`

## After first deploy

- [ ] Enable Pages: repo **Settings → Pages → Source: GitHub Actions**
- [ ] Run Lighthouse on `/en/`, `/fr/`, and a project page
- [ ] Submit `https://anas325.github.io/sitemap-index.xml` in Google Search Console (optional)
