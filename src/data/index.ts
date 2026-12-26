/**
 * Single entry point for all static data baked in at build time.
 *
 * Everything in src/data/*.json is read here and nowhere else, so a future
 * scheduled GitHub Action only has to rewrite the JSON files (for example
 * github.json) and trigger a rebuild. Pages import from '@/data'.
 */
import site from './site.json';
import kpis from './kpis.json';
import certifications from './certifications.json';
import experience from './experience.json';
import github from './github.json';
import type { Lang } from '@/i18n/utils';

export { architectures, loc } from './architectures';
export type { Architecture, ArchNode, ArchEdge } from './architectures';

export type Site = typeof site & { email: string | null; cvUrl: string | null };
export const getSite = (): Site => site as Site;

export type KpiId = 'projects' | 'technologies' | 'certifications' | 'years';
export interface Kpi {
  id: KpiId;
  /** null = not filled in yet; the tile is hidden */
  value: number | string | null;
  suffix: string;
}
export const getKpis = (): Kpi[] => kpis.items as Kpi[];

export interface Certification {
  vendor: 'microsoft' | 'oracle' | 'nvidia';
  /** Short text shown on the chip */
  label: string;
  /** Full title */
  name: string;
}
export const getCertifications = (): Certification[] => certifications.items as Certification[];

export interface ExperienceItem {
  id: string;
  kind: 'work' | 'education';
  role: string;
  org: string;
  location: string | null;
  start: string | null;
  end: string | null;
  tags: string[];
  /** Slug of the project page this entry links to, if any */
  project: string | null;
  /** null bullets are hidden */
  bullets: (string | null)[];
}

type RawExperience = {
  id: string;
  kind: string;
  role: Record<Lang, string>;
  org: string;
  location: Record<Lang, string | null>;
  start: string | null;
  end: string | null;
  tags: string[];
  project?: string;
  bullets: Record<Lang, (string | null)[]>;
};

export const getExperience = (lang: Lang): ExperienceItem[] =>
  (experience.items as RawExperience[]).map((item) => ({
    id: item.id,
    kind: item.kind as ExperienceItem['kind'],
    role: item.role[lang],
    org: item.org,
    location: item.location[lang],
    start: item.start,
    end: item.end,
    tags: item.tags,
    project: item.project ?? null,
    bullets: item.bullets[lang],
  }));

export interface GithubStats {
  updatedAt: string | null;
  user: string;
  stats: Record<string, unknown> | null;
}
/** Placeholder for the future scheduled data refresh. */
export const getGithubStats = (): GithubStats => github as GithubStats;
