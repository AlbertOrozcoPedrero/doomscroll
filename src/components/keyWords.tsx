/**
 * The game's key words, each always in its colour in a text: Dopamine blue and Rush red (as in the score), clout lilac (as its
 * crown), a kind of hit yellow (Double-Double), a rarity its own (Rare). RichText does it by itself; a plain Text: `keyed`.
 */
import { ReactNode } from 'react';
import { Text } from 'react-native';
import { HAND_NAMES } from '../game/hands';
import { tr } from '../i18n';
import { DOPAMINE_WORD, HIT_WORD, RARITY, RUSH_WORD } from '../theme';
import { CLOUT_COLOR } from './Icons';

const COLORS: Record<string, string> = {
  [tr('Dopamine')]: DOPAMINE_WORD,
  [tr('Rush')]: RUSH_WORD,
  [tr('Clout')]: CLOUT_COLOR,
  [tr('Clout').toLowerCase()]: CLOUT_COLOR,
  ...Object.fromEntries(Object.values(HAND_NAMES).map((n) => [n, HIT_WORD])),
  ...Object.fromEntries(Object.values(RARITY).map((r) => [r.label, r.color])),
};
// (the longest first: Triple-Double isn't a Triple. A plural too: "amigos Raros")
const WORDS = Object.keys(COLORS).sort((a, b) => b.length - a.length).join('|');
const KEY_WORD = new RegExp(`(?<![\\p{L}\\p{N}-])(${WORDS})s?(?![\\p{L}\\p{N}-])`, 'gu');

export interface Run {
  text: string;
  /** a key word's */
  color?: string;
}
/** A text cut at its key words */
export function runsOf(text: string): Run[] {
  const runs: Run[] = [];
  let at = 0;
  for (const m of text.matchAll(KEY_WORD)) {
    if (m.index > at) runs.push({ text: text.slice(at, m.index) });
    runs.push({ text: m[0], color: COLORS[m[1]] });
    at = m.index + m[0].length;
  }
  if (at < text.length) runs.push({ text: text.slice(at) });
  return runs;
}

/** The same, a word at a time (RichText wraps by words): each word in its pieces ("Rush" and its comma) */
export function wordsOf(text: string): Run[][] {
  const words: Run[][] = [[]];
  for (const r of runsOf(text))
    r.text.split(' ').forEach((w, i) => {
      if (i) words.push([]);
      if (w) words[words.length - 1].push({ ...r, text: w });
    });
  return words.filter((w) => w.length);
}

const draw = (runs: Run[]): ReactNode => runs.map((r, i) => (r.color ? <Text key={i} style={{ color: r.color }}>{r.text}</Text> : r.text));
/** What goes inside a Text or an IconText: `text` with its key words in their colours */
export const keyed = (text: string): ReactNode => draw(runsOf(text));
export const keyedWord = (word: Run[]): ReactNode => (word.some((r) => r.color) ? draw(word) : word.map((r) => r.text).join(''));
