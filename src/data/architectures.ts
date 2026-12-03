/**
 * Architecture diagrams for project pages, rendered by <ArchDiagram />.
 *
 * Layout is a simple grid: each node sits at (col, row) and can span several
 * columns/rows. Edges are drawn orthogonally between node sides.
 * Tech names are language-neutral; anything worded is given as { en, fr }.
 *
 * NOTE: these diagrams follow the project briefs. Double-check every arrow
 * against your real implementation (tracked in CONTENT_TODO.md).
 */
import type { Lang } from '@/i18n/utils';

export type Localized = string | Record<Lang, string>;
export type NodeKind = 'source' | 'stream' | 'process' | 'store' | 'model' | 'ui' | 'meta';

export interface ArchNode {
  id: string;
  label: Localized;
  sub?: Localized;
  col: number;
  row: number;
  colSpan?: number;
  rowSpan?: number;
  kind?: NodeKind;
}

export interface ArchEdge {
  from: string;
  to: string;
  label?: Localized;
  /** Dashed = control/orchestration or human loop rather than data flow. */
  dashed?: boolean;
}

export interface Architecture {
  cols: number;
  rows: number;
  colWidth?: number;
  rowHeight?: number;
  lanes?: { row: number; rowSpan?: number; label: Localized }[];
  nodes: ArchNode[];
  edges: ArchEdge[];
}

export function loc(value: Localized | undefined, lang: Lang): string {
  if (value === undefined) return '';
  return typeof value === 'string' ? value : value[lang];
}

export const architectures: Record<string, Architecture> = {
  bvc: {
    cols: 7,
    rows: 4,
    colWidth: 162,
    lanes: [
      { row: 0, rowSpan: 3, label: { en: 'Data & analysis', fr: 'Données & analyse' } },
      { row: 3, label: { en: 'Orchestration & infra', fr: 'Orchestration & infra' } },
    ],
    nodes: [
      { id: 'scrapy', label: 'Scrapy', sub: { en: 'news · prices', fr: 'actus · cours' }, col: 0, row: 1, kind: 'source' },
      { id: 'kafka', label: 'Kafka', sub: { en: 'topics', fr: 'topics' }, col: 1, row: 1, kind: 'stream' },
      { id: 'minio', label: 'MinIO', sub: 'Bronze·Silver·Gold', col: 2, row: 1, kind: 'store' },
      { id: 'spark', label: 'PySpark', sub: { en: 'transform', fr: 'transformations' }, col: 3, row: 1, kind: 'process' },
      { id: 'pg', label: 'PostgreSQL', sub: { en: 'prices · features', fr: 'cours · features' }, col: 4, row: 0, kind: 'store' },
      { id: 'neo4j', label: 'Neo4j', sub: { en: 'news ↔ tickers', fr: 'actus ↔ valeurs' }, col: 4, row: 2, kind: 'store' },
      { id: 'llm', label: { en: 'LLM sentiment', fr: 'Sentiment LLM' }, sub: { en: 'Ollama, local', fr: 'Ollama, local' }, col: 5, row: 0, kind: 'model' },
      { id: 'rf', label: 'Random Forest', sub: { en: '+ backtesting', fr: '+ backtesting' }, col: 5, row: 1, kind: 'model' },
      { id: 'ui', label: 'Streamlit', sub: 'dashboard', col: 6, row: 1, kind: 'ui' },
      { id: 'airflow', label: 'Airflow', sub: { en: 'DAGs schedule every stage', fr: 'les DAG planifient chaque étape' }, col: 0, row: 3, colSpan: 4, kind: 'meta' },
      { id: 'infra', label: 'Docker Compose · uv', sub: { en: 'local stack', fr: 'stack locale' }, col: 4, row: 3, colSpan: 3, kind: 'meta' },
    ],
    edges: [
      { from: 'scrapy', to: 'kafka' },
      { from: 'kafka', to: 'minio', label: 'raw' },
      { from: 'minio', to: 'spark' },
      { from: 'spark', to: 'pg' },
      { from: 'spark', to: 'neo4j' },
      { from: 'pg', to: 'llm' },
      { from: 'llm', to: 'rf' },
      { from: 'rf', to: 'ui' },
      { from: 'neo4j', to: 'ui' },
    ],
  },

  ais: {
    cols: 8,
    rows: 4,
    colWidth: 150,
    lanes: [
      { row: 0, label: { en: 'Streaming path', fr: 'Chemin streaming' } },
      { row: 2, rowSpan: 2, label: { en: 'Batch path', fr: 'Chemin batch' } },
    ],
    nodes: [
      { id: 'ais', label: 'AIS feed', sub: 'websocket', col: 0, row: 1, kind: 'source' },
      { id: 'producer', label: 'Producer', sub: 'Python', col: 1, row: 1, kind: 'process' },
      { id: 'kafka', label: 'Kafka', sub: { en: 'positions', fr: 'positions' }, col: 2, row: 0, rowSpan: 3, kind: 'stream' },
      { id: 'sstream', label: 'Spark Streaming', sub: { en: 'windows', fr: 'fenêtres' }, col: 3, row: 0, kind: 'process' },
      { id: 'consumer', label: 'Consumer', sub: 'Kafka', col: 3, row: 2, kind: 'process' },
      { id: 'bronze', label: 'Bronze', sub: { en: 'raw lake', fr: 'lake brut' }, col: 4, row: 2, kind: 'store' },
      { id: 'airflow', label: 'Airflow', sub: { en: 'schedules', fr: 'planifie' }, col: 5, row: 1, kind: 'meta' },
      { id: 'sbatch', label: 'Spark batch', sub: { en: 'enrichment', fr: 'enrichissement' }, col: 5, row: 2, kind: 'process' },
      { id: 'apis', label: { en: 'Weather, port', fr: 'Météo, port' }, sub: 'APIs', col: 6, row: 2, kind: 'source' },
      { id: 'silver', label: 'Silver', sub: { en: 'enriched', fr: 'enrichi' }, col: 5, row: 3, kind: 'store' },
      { id: 'dbt', label: 'dbt → Gold', sub: { en: 'marts', fr: 'marts' }, col: 6, row: 3, kind: 'process' },
      { id: 'dash', label: 'Dashboard', sub: { en: 'live + history', fr: 'live + histo.' }, col: 7, row: 0, rowSpan: 4, kind: 'ui' },
    ],
    edges: [
      { from: 'ais', to: 'producer' },
      { from: 'producer', to: 'kafka' },
      { from: 'kafka', to: 'sstream' },
      { from: 'sstream', to: 'dash', label: 'live' },
      { from: 'kafka', to: 'consumer' },
      { from: 'consumer', to: 'bronze' },
      { from: 'bronze', to: 'sbatch' },
      { from: 'apis', to: 'sbatch' },
      { from: 'airflow', to: 'sbatch', dashed: true },
      { from: 'sbatch', to: 'silver' },
      { from: 'silver', to: 'dbt' },
      { from: 'dbt', to: 'dash' },
    ],
  },

  cdc: {
    cols: 6,
    rows: 4,
    colWidth: 178,
    lanes: [
      { row: 0, label: { en: 'Orchestration', fr: 'Orchestration' } },
      { row: 1, rowSpan: 2, label: { en: 'Agent workflow', fr: 'Workflow des agents' } },
      { row: 3, label: { en: 'Evaluation & tooling', fr: 'Évaluation & outillage' } },
    ],
    nodes: [
      { id: 'graph', label: 'LangGraph', sub: { en: 'multi-agent state graph', fr: 'graphe d’états multi-agents' }, col: 1, row: 0, colSpan: 3, kind: 'meta' },
      { id: 'doc', label: { en: 'Spec document', fr: 'Cahier des charges' }, sub: { en: 'input', fr: 'entrée' }, col: 0, row: 1, kind: 'source' },
      { id: 'gap', label: { en: 'Gap detection', fr: 'Détection' }, sub: { en: 'agent', fr: 'agent · lacunes' }, col: 1, row: 1, kind: 'process' },
      { id: 'rag', label: { en: 'RAG resolution', fr: 'Résolution RAG' }, sub: 'agent', col: 2, row: 1, kind: 'process' },
      { id: 'hitl', label: { en: 'Clarification', fr: 'Clarification' }, sub: 'human-in-the-loop', col: 3, row: 1, kind: 'ui' },
      { id: 'spec', label: { en: 'Refined spec', fr: 'CdC affiné' }, col: 4, row: 1, kind: 'store' },
      { id: 'export', label: { en: 'Export', fr: 'Export' }, sub: 'Quarto · Word', col: 5, row: 1, kind: 'ui' },
      { id: 'llm', label: 'gpt-oss:20b', sub: { en: 'Ollama, local', fr: 'Ollama, local' }, col: 1, row: 2, colSpan: 2, kind: 'model' },
      { id: 'ui', label: 'Streamlit', sub: 'UI', col: 3, row: 2, kind: 'ui' },
      { id: 'golden', label: { en: 'Golden tests', fr: 'Tests golden' }, sub: 'JSONL', col: 0, row: 3, kind: 'store' },
      { id: 'eval', label: { en: 'Eval harness', fr: 'Banc d’évaluation' }, sub: { en: 'precision / recall', fr: 'précision / rappel' }, col: 1, row: 3, kind: 'process' },
      { id: 'sim', label: { en: 'Stakeholder sim', fr: 'Simulateur MOA' }, sub: { en: 'answers questions', fr: 'répond aux questions' }, col: 2, row: 3, kind: 'model' },
      { id: 'trace', label: 'Trace Scope', sub: { en: 'HTML trace viewer', fr: 'visualiseur de traces' }, col: 3, row: 3, colSpan: 2, kind: 'meta' },
    ],
    edges: [
      { from: 'doc', to: 'gap' },
      { from: 'gap', to: 'rag' },
      { from: 'rag', to: 'hitl' },
      { from: 'hitl', to: 'spec' },
      { from: 'spec', to: 'export' },
      { from: 'ui', to: 'hitl', dashed: true },
      { from: 'golden', to: 'eval' },
      { from: 'sim', to: 'ui', dashed: true },
    ],
  },
};
