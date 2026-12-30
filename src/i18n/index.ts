/**
 * The game's languages. The English text in the code is also its key, and src/i18n/es has the Spanish one:
 *
 *   tr('Follow')                     'Seguir'
 *   tr`+${n} skips on every target`  key '+{0} skips on every target' → '+{0} saltos en cada objetivo'
 *
 * The language is set once, before any other module of the game loads (index.ts), so a text can also be in a constant.
 * Changing it (Settings) starts the app again. A text with no Spanish shows in English: src/i18n/__tests__/es.test.ts
 * fails if one is missing.
 *
 * Never compare or save a translated text as if it were an id. A sentence with a singular and a plural is two texts.
 */
import { ES } from './es';

export const LANGS = ['en', 'es'] as const;
export type Lang = (typeof LANGS)[number];

let lang: Lang = 'en';
export const getLang = (): Lang => lang;
/** Only before the game's modules load (index.ts, tests) */
export const setLang = (l: Lang) => {
  lang = l;
};

/** The device's language, if the game has it (if not, English) */
export function deviceLang(): Lang {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase().startsWith('es') ? 'es' : 'en';
  } catch {
    return 'en';
  }
}

const lookUp = (en: string): string => (lang === 'es' ? ES[en] ?? en : en);

/** This text in the player's language; with values in it, {0}, {1}… in its key, in any order in the translation */
export function tr(text: string): string;
export function tr(parts: TemplateStringsArray, ...values: (string | number | undefined)[]): string;
export function tr(text: string | TemplateStringsArray, ...values: (string | number | undefined)[]): string {
  if (typeof text === 'string') return lookUp(text);
  const key = text.reduce((out, p, i) => `${out}{${i - 1}}${p}`);
  return lookUp(key).replace(/\{(\d+)\}/g, (_, i: string) => String(values[Number(i)]));
}

/** One of these, by language (longer lists, with a file of their own in src/i18n/es) */
export const byLang = <T>(en: T, es: T): T => (lang === 'es' ? es : en);

/** With its first letter a capital: a text that can also go in the middle of another ("takes a random like out of your hit"), on its own */
export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
