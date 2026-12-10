import he from './he.json';
import en from './en.json';

export type Locale = 'he' | 'en';
export type StringKey = keyof typeof he;

const tables: Record<Locale, Record<string, string>> = { he, en };

let current: Locale = 'he';

/** Hebrew is the game language; English exists only for dev/debug (?lang=en). */
export function setLocale(locale: Locale): void {
  current = locale;
}

export function getLocale(): Locale {
  return current;
}

export function isRtl(locale: Locale = current): boolean {
  return locale === 'he';
}

/** Translate a key, replacing {name} placeholders. Missing keys return the key itself so they are visible in QA. */
export function t(key: StringKey, params: Record<string, string | number> = {}): string {
  const template = tables[current][key] ?? tables.he[key] ?? key;
  return template.replace(/\{(\w+)\}/g, (m, name: string) => (name in params ? String(params[name]) : m));
}

/** Keys present in one table but not the other (used by a unit test). */
export function missingKeys(): { inEn: string[]; inHe: string[] } {
  const heKeys = Object.keys(he);
  const enKeys = Object.keys(en);
  return {
    inEn: heKeys.filter((k) => !enKeys.includes(k)),
    inHe: enKeys.filter((k) => !heKeys.includes(k)),
  };
}
