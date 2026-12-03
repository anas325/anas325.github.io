import en from './en.json';
import fr from './fr.json';

export const LOCALES = ['en', 'fr'] as const;
export type Lang = (typeof LOCALES)[number];
export const DEFAULT_LANG: Lang = 'en';

export const LOCALE_TAGS: Record<Lang, string> = { en: 'en-US', fr: 'fr-FR' };
export const OG_LOCALES: Record<Lang, string> = { en: 'en_US', fr: 'fr_FR' };

const dictionaries = { en, fr } as const;
export type Dictionary = typeof en;

export function isLang(value: string | undefined): value is Lang {
  return !!value && (LOCALES as readonly string[]).includes(value);
}

/** Returns the UI string dictionary for a language. */
export function useTranslations(lang: Lang): Dictionary {
  return dictionaries[lang] as Dictionary;
}

/** Static paths helper for src/pages/[lang]/... routes. */
export function langPaths() {
  return LOCALES.map((lang) => ({ params: { lang } }));
}

/** Build a localized path, e.g. localePath('fr', 'projects/bvc') -> /fr/projects/bvc/ */
export function localePath(lang: Lang, path = ''): string {
  const clean = path.replace(/^\/+|\/+$/g, '');
  return clean ? `/${lang}/${clean}/` : `/${lang}/`;
}

/** Swap the language prefix of a pathname, keeping the rest of the path. */
export function switchLangPath(pathname: string, target: Lang): string {
  const parts = pathname.split('/').filter(Boolean);
  if (parts.length && isLang(parts[0])) parts[0] = target;
  else parts.unshift(target);
  return `/${parts.join('/')}/`;
}

export function formatDate(date: Date, lang: Lang): string {
  return new Intl.DateTimeFormat(LOCALE_TAGS[lang], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

/** Splits a content entry id like "en/bvc" into its language and slug. */
export function splitId(id: string): { lang: Lang; slug: string } {
  const [lang, ...rest] = id.split('/');
  if (!isLang(lang)) throw new Error(`Content entry "${id}" must live in an en/ or fr/ folder.`);
  return { lang, slug: rest.join('/') };
}
