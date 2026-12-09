/**
 * Metro-map stations. Layout lives here; every visible string (name, skills,
 * line names, non-collection project names) lives in the i18n dictionaries
 * under `metro.*`, keyed by `id`.
 *
 * `projects` entries are either a content-collection slug (title and link come
 * from the project itself) or a key of `metro.projects` (plain, unlinked chip).
 */
export type LineId = 'data' | 'ai' | 'hub' | 'branch';

export interface Station {
  id: string;
  line: LineId;
  /** Wide layout (viewBox 0 0 680 310). */
  x: number;
  y: number;
  labelPos: 'above' | 'below' | 'right';
  /** Narrow layout (viewBox 0 0 360 440): lines run top to bottom. */
  tall: { x: number; y: number; labelPos: 'left' | 'right' | 'below' | 'inside' };
  projects: string[];
}

/** Slugs that exist in src/content/projects. */
export const COLLECTION_SLUGS = ['ais', 'bvc', 'cdc-refiner'] as const;

const dX = 96; // data column, narrow layout
const aX = 264; // AI column, narrow layout

export const STATIONS: Station[] = [
  // Data engineering (reading order: left to right)
  { id: 'sources', line: 'data', x: 60, y: 80, labelPos: 'above', tall: { x: dX, y: 40, labelPos: 'left' }, projects: ['ais', 'bvc'] },
  { id: 'kafka', line: 'data', x: 145, y: 80, labelPos: 'above', tall: { x: dX, y: 96, labelPos: 'left' }, projects: ['ais'] },
  { id: 'spark', line: 'data', x: 230, y: 80, labelPos: 'above', tall: { x: dX, y: 152, labelPos: 'left' }, projects: ['ais', 'bvc'] },
  { id: 'dbt', line: 'data', x: 470, y: 80, labelPos: 'above', tall: { x: dX, y: 290, labelPos: 'left' }, projects: ['ais'] },
  { id: 'dashboards', line: 'data', x: 610, y: 80, labelPos: 'above', tall: { x: dX, y: 346, labelPos: 'left' }, projects: ['bvc', 'dairy'] },
  // AI engineering
  { id: 'documents', line: 'ai', x: 60, y: 200, labelPos: 'below', tall: { x: aX, y: 40, labelPos: 'right' }, projects: ['cdc-refiner'] },
  { id: 'embeddings', line: 'ai', x: 145, y: 200, labelPos: 'below', tall: { x: aX, y: 96, labelPos: 'right' }, projects: ['cdc-refiner', 'bvc'] },
  { id: 'retrieval', line: 'ai', x: 230, y: 200, labelPos: 'below', tall: { x: aX, y: 152, labelPos: 'right' }, projects: ['cdc-refiner', 'bvc'] },
  { id: 'ml', line: 'ai', x: 430, y: 200, labelPos: 'below', tall: { x: aX, y: 290, labelPos: 'right' }, projects: ['housing', 'crops'] },
  { id: 'agents', line: 'ai', x: 520, y: 200, labelPos: 'below', tall: { x: aX, y: 346, labelPos: 'right' }, projects: ['cdc-refiner'] },
  { id: 'evals', line: 'ai', x: 610, y: 200, labelPos: 'below', tall: { x: aX, y: 402, labelPos: 'right' }, projects: ['cdc-refiner'] },
  // Interchange + branch
  { id: 'lakehouse', line: 'hub', x: 330, y: 140, labelPos: 'above', tall: { x: 180, y: 224, labelPos: 'inside' }, projects: ['ais', 'bvc'] },
  { id: 'vision', line: 'branch', x: 330, y: 284, labelPos: 'right', tall: { x: 180, y: 316, labelPos: 'below' }, projects: ['fleet', 'tables'] },
];
