/**
 * Architecture diagrams for project pages, rendered by <ArchDiagram />.
 *
 * Layout is a simple grid: each node sits at (col, row) and can span several
 * columns/rows. Edges are drawn orthogonally between node sides.
 * Tech names are language-neutral; anything worded is given as { en, fr }.
 *
 * These diagrams were checked against the real implementations (Dec 2026).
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
    cols: 8,
    rows: 4,
    colWidth: 156,
    lanes: [
      { row: 0, rowSpan: 3, label: { en: 'Data & analysis', fr: 'Données & analyse' } },
      { row: 3, label: { en: 'Orchestration & infra', fr: 'Orchestration & infra' } },
    ],
    nodes: [
      { id: 'scrapy', label: 'Scrapy', sub: '13 RSS · CDX', col: 0, row: 1, kind: 'source' },
      { id: 'kafka', label: 'Kafka', sub: { en: 'topics', fr: 'topics' }, col: 1, row: 1, kind: 'stream' },
      { id: 'minio', label: 'MinIO', sub: 'Bronze', col: 2, row: 1, kind: 'store' },
      { id: 'llm', label: 'Ollama LLM', sub: { en: 'sentiment · events', fr: 'sentiment · évts' }, col: 3, row: 1, kind: 'model' },
      { id: 'pg', label: 'PostgreSQL', sub: 'Silver', col: 4, row: 0, kind: 'store' },
      { id: 'neo4j', label: 'Neo4j', sub: { en: 'Silver · graph', fr: 'Silver · graphe' }, col: 4, row: 2, kind: 'store' },
      { id: 'gold', label: 'PostgreSQL', sub: { en: 'Gold · ~80 feats', fr: 'Gold · ~80 feat.' }, col: 5, row: 0, kind: 'store' },
      { id: 'rf', label: 'Random Forest', sub: 'J+1 · MLflow', col: 6, row: 0, kind: 'model' },
      { id: 'bt', label: 'Backtesting', sub: 'Sharpe · drawdown', col: 6, row: 1, kind: 'process' },
      { id: 'ui', label: 'Streamlit', sub: { en: '4 pages', fr: '4 pages' }, col: 7, row: 0, rowSpan: 3, kind: 'ui' },
      { id: 'airflow', label: 'Airflow', sub: { en: '4 DAGs: hourly RSS · 10:00 gold · 17:00 ML · 02:00 CDX', fr: '4 DAG : RSS horaire · 10:00 gold · 17:00 ML · 02:00 CDX' }, col: 0, row: 3, colSpan: 5, kind: 'meta' },
      { id: 'infra', label: 'Docker Compose · uv', sub: { en: 'local stack', fr: 'stack locale' }, col: 5, row: 3, colSpan: 3, kind: 'meta' },
    ],
    edges: [
      { from: 'scrapy', to: 'kafka' },
      { from: 'kafka', to: 'minio', label: 'raw' },
      { from: 'minio', to: 'llm' },
      { from: 'llm', to: 'pg' },
      { from: 'llm', to: 'neo4j' },
      { from: 'pg', to: 'gold' },
      { from: 'gold', to: 'rf' },
      { from: 'rf', to: 'bt' },
      { from: 'rf', to: 'ui' },
      { from: 'bt', to: 'ui' },
      { from: 'neo4j', to: 'ui' },
    ],
  },

  ais: {
    cols: 7,
    rows: 4,
    colWidth: 156,
    lanes: [
      { row: 0, label: { en: 'Hot path', fr: 'Chemin chaud' } },
      { row: 2, rowSpan: 2, label: { en: 'Cold path', fr: 'Chemin froid' } },
    ],
    nodes: [
      { id: 'ais', label: 'aisstream.io', sub: 'WebSocket', col: 0, row: 1, kind: 'source' },
      { id: 'producer', label: 'Producer', sub: 'Python', col: 1, row: 1, kind: 'process' },
      { id: 'kafka', label: 'Kafka', sub: 'ais.raw · ais.dlq', col: 2, row: 0, rowSpan: 3, kind: 'stream' },
      { id: 'sstream', label: 'Spark Streaming', sub: { en: 'parse · geofence', fr: 'décodage · zones' }, col: 3, row: 0, kind: 'process' },
      { id: 'serving', label: 'PostgreSQL', sub: { en: 'serving tables', fr: 'tables de service' }, col: 4, row: 0, kind: 'store' },
      { id: 'grafana', label: 'Grafana', sub: { en: 'live view', fr: 'vue en direct' }, col: 5, row: 0, kind: 'ui' },
      { id: 'consumer', label: 'Consumer', sub: 'Kafka', col: 3, row: 2, kind: 'process' },
      { id: 'bronze', label: 'MinIO + Delta', sub: 'Bronze', col: 4, row: 2, kind: 'store' },
      { id: 'sbatch', label: 'Spark batch', sub: 'Bronze → Silver', col: 5, row: 2, kind: 'process' },
      { id: 'dbt', label: 'dbt → Gold', sub: 'dims · facts', col: 6, row: 2, kind: 'process' },
      { id: 'apis', label: { en: 'Weather, ports', fr: 'Météo, ports' }, sub: 'Open-Meteo', col: 4, row: 3, kind: 'source' },
      { id: 'airflow', label: 'Airflow', sub: { en: 'schedules batch jobs', fr: 'planifie le batch' }, col: 5, row: 3, colSpan: 2, kind: 'meta' },
    ],
    edges: [
      { from: 'ais', to: 'producer' },
      { from: 'producer', to: 'kafka' },
      { from: 'kafka', to: 'sstream' },
      { from: 'sstream', to: 'serving' },
      { from: 'serving', to: 'grafana' },
      { from: 'kafka', to: 'consumer' },
      { from: 'consumer', to: 'bronze' },
      { from: 'apis', to: 'bronze' },
      { from: 'bronze', to: 'sbatch' },
      { from: 'sbatch', to: 'dbt' },
      { from: 'airflow', to: 'sbatch', dashed: true },
      { from: 'airflow', to: 'apis', dashed: true },
    ],
  },

  cdc: {
    cols: 6,
    rows: 4,
    colWidth: 178,
    lanes: [
      { row: 0, label: { en: 'Orchestration & model', fr: 'Orchestration & modèle' } },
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
      { id: 'llm', label: 'gpt-oss:20b', sub: { en: 'Ollama, local', fr: 'Ollama, local' }, col: 4, row: 0, colSpan: 2, kind: 'model' },
      { id: 'annexes', label: { en: 'CDC annexes', fr: 'Annexes CdC' }, sub: { en: 'reference docs', fr: 'docs de référence' }, col: 1, row: 2, kind: 'source' },
      { id: 'chroma', label: 'Chroma', sub: 'vector store', col: 2, row: 2, kind: 'store' },
      { id: 'ui', label: 'Streamlit', sub: { en: 'UI · cloud + auth', fr: 'UI · cloud + auth' }, col: 3, row: 2, kind: 'ui' },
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
      { from: 'annexes', to: 'chroma' },
      { from: 'chroma', to: 'rag' },
      { from: 'ui', to: 'hitl', dashed: true },
      { from: 'golden', to: 'eval' },
      { from: 'sim', to: 'ui', dashed: true },
    ],
  },
};
