import { byLang, tr } from './i18n';

export const colors = {
  bg: '#0b0b12',
  surface: '#16161f',
  surface2: '#20202c',
  border: '#2c2c3a',
  text: '#ffffff',
  textDim: '#a4a4b8',
  accent: '#ff3d7f',
  accent2: '#7c5cff',
  dopamine: '#ffd23f',
  success: '#3ddc84',
  sleep: '#8ab4ff',
  danger: '#ff5252',
  gold: '#ffcc33',
};

/** Rarity scale used for pack cards: grey C · green U · blue R · gold L. */
export const RARITY = {
  common: { color: '#9aa0b5', letter: 'C', label: tr('Common') },
  uncommon: { color: '#3ddc84', letter: 'U', label: tr('Uncommon') },
  rare: { color: '#4f8cff', letter: 'R', label: tr('Rare') },
  legend: { color: '#ffcc33', letter: 'L', label: tr('Legend') },
} as const;
export type RarityName = keyof typeof RARITY;

/** Big 🧠 numbers stay short: 999 · 1.2k · 16.6k · 166k · 1.2M · 32.7B (a thousand million) (so the boxes stay small) */
export const short = (n: number): string => {
  const a = Math.abs(n);
  const sign = n < 0 ? '−' : '';
  const cut = (v: number, unit: string) => `${sign}${v >= 100 ? Math.floor(v) : Math.floor(v * 10) / 10}${unit}`;
  if (a < 1000) return `${n < 0 ? '−' : ''}${Math.round(a)}`;
  if (a < 1_000_000) return cut(a / 1000, 'k');
  if (a < 1_000_000_000) return cut(a / 1_000_000, 'M');
  return cut(a / 1_000_000_000, 'B');
};
/** A hit's total, the big one: in full up to 9,999,999, then short */
export const bigTotal = (n: number): string => (n < 10_000_000 ? n.toLocaleString(byLang('en-US', 'es-ES')) : short(n));
export const fmt = (n: number) => (n > 0 ? `+${short(n)}` : short(n));

/** the two halves of a hand's score, everywhere: its dopamine (blue) and its Rush (red) */
export const SCORE_BLUE = '#1f8bff';
export const SCORE_RED = '#ff3b55';
/** the same two, for their words in a text on a dark box (lighter, to be read) */
export const DOPAMINE_WORD = '#45b0ff';
export const RUSH_WORD = '#ff5c70';
/** a kind of hit, named in a text */
export const HIT_WORD = '#ffd23f';
/** Likes, Skips and Saves, named in a text: the post's own buttons */
export const BUTTON_WORD = '#4fe3d0';
