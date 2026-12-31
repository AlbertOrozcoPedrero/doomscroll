/**
 * Run structure: rounds of 3 nights (a night is a batch of posts with a target), a shop after each; the third has a boss:
 * scroll, shop, scroll, shop, scroll (boss), shop.
 */
import { BASE } from './balance';
import { runBalance } from './runBalance';
import { BOSS_MAP, BOSS_TIER_COLOR, BOSSES, bossOrderFor } from './bosses';
import { BossId, BossTier, NightBuff, SaveData } from './types';

export { BOSS_MAP, BOSS_TIER_COLOR, BOSSES, bossOrderFor };

/** A round: this many batches of posts (nights), a shop after each; the last one has a boss. */
export const NIGHTS_PER_ROUND = 3;

export const totalNights = (save: Pick<SaveData, 'test' | 'character' | 'difficulty'>) => runBalance(save).run.rounds * NIGHTS_PER_ROUND;
export const roundOf = (day: number) => Math.floor((day - 1) / NIGHTS_PER_ROUND) + 1;
export const isBossNight = (day: number) => day % NIGHTS_PER_ROUND === 0;
const tierOf = (round: number): BossTier => (round >= BASE.run.rounds ? 'final' : round % 2 === 0 ? 'major' : 'minor');
/** The bosses take turns, a minor one, then a major one, and the run's last is a final one; null: no boss */
export const bossTier = (day: number): BossTier | null => (isBossNight(day) ? tierOf(roundOf(day)) : null);

export function bossFor(save: Pick<SaveData, 'bossOrder' | 'seed'> & Pick<Partial<SaveData>, 'blocked'>, day: number): BossId | null {
  const tier = bossTier(day);
  if (!tier) return null;
  // (a run from before: the major ones it had drawn first)
  const drawn = tier === 'major' ? (save.bossOrder ?? []).filter((id) => BOSS_MAP[id]?.tier === 'major') : [];
  const all = [...drawn, ...bossOrderFor(save.seed, tier).filter((id) => !drawn.includes(id))];
  // (one you changed waits at the end; changed twice: the last time counts)
  const blocked = (save.blocked?.bosses ?? []).filter((id, i, l) => all.includes(id) && l.lastIndexOf(id) === i);
  const order = [...all.filter((id) => !blocked.includes(id)), ...blocked];
  // how many of this tier came before it
  const before = Array.from({ length: roundOf(day) - 1 }, (_, i) => i + 1).filter((r) => tierOf(r) === tier).length;
  return order[before % order.length];
}

/** Short description of a buff, as token text. */
export const describeBuff = (b: NightBuff): string => (b.seenAdd && b.type ? `[see] [type:${b.type}] [+${b.seenAdd}]` : '');
