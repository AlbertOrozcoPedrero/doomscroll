/**
 * Difficulties (Balatro's stakes): each character has their own, and beating a run on one opens the next for that character.
 * What each one changes is in balance.ts → `difficulties`: a line each, on top of the ones before it. A new one is a new
 * line there; a new kind of change is a field of `Difficulty`, what it does (withDifficulty) and its text (difficultyRules).
 */
import { Balance, BASE, Difficulty } from './balance';
import type { MetaStats, SaveData } from './types';
import { tr } from '../i18n';

/** How many there are */
export const difficulties = () => BASE.difficulties.length;
/** The one this run is on, from 1 */
export const difficultyOf = (save: Pick<SaveData, 'difficulty'>) => Math.max(1, Math.min(save.difficulty ?? 1, difficulties()));

/** All that difficulty `n` changes: its own and the ones before it (the same thing twice: the last one counts) */
const changesOf = (n: number): Difficulty => Object.assign({}, ...BASE.difficulties.slice(0, n));

/** Two figures and zeros: targets are always easy to read */
function round2(v: number): number {
  const unit = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 1);
  return Math.round(v / unit) * unit;
}

export function withDifficulty(b: Balance, n: number): Balance {
  const d = changesOf(n);
  return {
    ...b,
    ...(d.targets ? { target: { ...b.target, nights: b.target.nights.map((t) => round2(t * d.targets!)) } } : {}),
    ...(d.prices ? { shop: { ...b.shop, more: d.prices } } : {}),
    ...(d.fewerSkips ? { sleep: { ...b.sleep, skips: Math.max(1, b.sleep.skips - d.fewerSkips) } } : {}),
    ...(d.postSeconds ? { night: { ...b.night, postSeconds: d.postSeconds } } : {}),
  };
}

/** What it's like to play on it, a short text for each change (the first one: none) */
export function difficultyRules(n: number): string[] {
  const d = changesOf(n);
  return [
    ...(d.targets ? [tr`Targets +${Math.round((d.targets - 1) * 100)}%`] : []),
    ...(d.prices ? [tr`Shop prices +${d.prices} 👑`] : []),
    ...(d.fewerSkips ? [tr`${d.fewerSkips} fewer [skip:Skips]`] : []),
    ...(d.postSeconds ? [tr`${d.postSeconds} seconds per post, then it's [skip:Skipped]`] : []),
  ];
}

/** The highest one beaten as this character (0: none). A star from before there were difficulties is the first one's */
export const beatenAs = (meta: Pick<MetaStats, 'wins' | 'beaten'>, id: string) => Math.max(meta.beaten?.[id] ?? 0, meta.wins[id] ? 1 : 0);
/** The highest one open for this character (Test mode: all) */
export const openFor = (meta: Pick<MetaStats, 'wins' | 'beaten'>, id: string, test = false) => (test ? difficulties() : Math.min(difficulties(), beatenAs(meta, id) + 1));
/** The one that winning this run has just opened (none: it was open, or there are no more) */
export const justOpened = (save: Pick<SaveData, 'difficulty' | 'firstWin'>) => (save.firstWin && difficultyOf(save) < difficulties() ? difficultyOf(save) + 1 : null);
