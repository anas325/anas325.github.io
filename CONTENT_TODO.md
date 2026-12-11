# Content TODO

Everything still open. This file is not part of the site, and unfinished content is hidden from
visitors: the sections below appear on their own once filled in.

## Files to add

- [ ] **CV**: add `public/cv-anas-wardi.pdf`, then set `cvUrl` in `src/data/site.json` to `/cv-anas-wardi.pdf`.
- [ ] **Screenshots**: add `bvc.png`, `ais.png`, `cdc-refiner.png`, `portfolio-agent.png` (16:9) to
      `public/screenshots/`, then set `screenshot` and `screenshotAlt` in
      `src/content/projects/{en,fr}/<name>.mdx`.

## Project pages

- [ ] **BVC results** (EN + FR): Random Forest accuracy or F1, backtest return vs. buy-and-hold, Sharpe,
      max drawdown, period covered. Add as the last highlight in `src/content/projects/{en,fr}/bvc.mdx`:

      - title: Results      # FR: Résultats
        body: ...

      Then update the `bvc-results` question in `evals/agent/golden.jsonl`, which expects "not published".
- [ ] **AIS coverage**: the site says Tanger Med and Gibraltar, but the live dashboard's busiest ports are
      Amsterdam, Rotterdam and Piraeus. Align the text or the feed area.
- [ ] **Portfolio Assistant score**: the page says 28/29; the newer figure given was 27/30, but the eval has
      29 questions. Confirm which is right.
- [ ] **Demo links** (optional): bvc, cdc-refiner, portfolio-agent. **GitHub links** (optional): bvc, ais.

## Assistant knowledge (`src/data/about.md`, under "Personal")

- [ ] Interests outside work
- [ ] Problems or teams wanted next

## First write-up

The write-ups page and RSS feed stay unpublished until there is a post. Create
`src/content/blog/{en,fr}/ais-hot-cold-path.mdx`:

- EN title: Hot path, cold path: streaming live ship traffic around the Strait of Gibraltar
- EN description: How the AIS pipeline splits a single Kafka stream into a low-latency live view and an Airflow + dbt batch lake.
- FR title: Chemin chaud, chemin froid : le trafic maritime en direct autour du détroit de Gibraltar
- FR description: Comment le pipeline AIS sépare un flux Kafka en une vue temps réel et un lac de données batch avec Airflow et dbt.

Outline:

- [ ] The problem: why live and historical ship traffic need different pipelines
- [ ] From AIS websocket to Kafka: aisstream.io feed, producer, one topic
- [ ] Hot path: Spark Structured Streaming, PostgreSQL, Grafana, ~8 s latency
- [ ] Cold path: Bronze, Airflow-scheduled batch Spark with weather and port APIs, Silver, dbt, Gold
- [ ] Trade-offs: what the split costs and what it buys
- [ ] Numbers: throughput, vessels tracked, latency
- [ ] What's next: planned improvements

## Checks

- [ ] Re-read `hero.*`, `contact.lead`, `meta.siteDescription` in `src/i18n/{en,fr}.json`
- [ ] Run Lighthouse on `/en/`, `/fr/` and a project page
- [ ] Optional: submit `https://anas325.github.io/sitemap-index.xml` in Google Search Console
- [ ] Optional: GitHub stats refresh (`src/data/github.json`, not shown anywhere)
