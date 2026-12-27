/**
 * Run structure: rounds of 3 nights (a night is a batch of posts with a target), a shop after each; the third has a boss:
 * scroll, shop, scroll, shop, scroll (boss), shop.
 */
import { BASE } from './balance';
import { friendText, giftDef } from './friends';
import { runBalance } from './locations';
import { BOSS_MAP, BOSS_TIER_COLOR, BOSSES, bossOrderFor } from './bosses';
import { BossId, BossTier, NightBuff, SaveData } from './types';

export { BOSS_MAP, BOSS_TIER_COLOR, BOSSES, bossOrderFor };

/** A round: this many batches of posts (nights), a shop after each; the last one has a boss. */
export const NIGHTS_PER_ROUND = 3;

export const totalNights = (save: Pick<SaveData, 'difficulty' | 'location' | 'character'>) => runBalance(save).run.rounds * NIGHTS_PER_ROUND;
export const roundOf = (day: number) => Math.floor((day - 1) / NIGHTS_PER_ROUND) + 1;
export const isBossNight = (day: number) => day % NIGHTS_PER_ROUND === 0;
const isMajor = (round: number) => round % 2 === 0 || round >= BASE.run.rounds;
/** The bosses take turns, a minor one, then a major one (the run's last is always major); null: no boss */
export const bossTier = (day: number): BossTier | null => (!isBossNight(day) ? null : isMajor(roundOf(day)) ? 'major' : 'minor');

export function bossFor(save: Pick<SaveData, 'bossOrder' | 'seed'>, day: number): BossId | null {
  const tier = bossTier(day);
  if (!tier) return null;
  // (a run from before: the major ones it had drawn first)
  const drawn = tier === 'major' ? (save.bossOrder ?? []).filter((id) => BOSS_MAP[id]?.tier === 'major') : [];
  const order = [...drawn, ...bossOrderFor(save.seed, tier).filter((id) => !drawn.includes(id))];
  // how many of this tier came before it
  const before = Array.from({ length: roundOf(day) - 1 }, (_, i) => i + 1).filter((r) => isMajor(r) === (tier === 'major')).length;
  return order[before % order.length];
}

/** Short description of a buff, as token text. */
export function describeBuff(b: NightBuff): string {
  const parts: string[] = [];
  if (b.seenAdd && b.type) parts.push(`[see] [type:${b.type}] [+${b.seenAdd}]`);
  if (b.likes) parts.push(`+${b.likes * BASE.hand.size} likes`);
  const gift = b.friend ? giftDef(b.friend, b.onlyType) : null;
  if (gift) parts.push(friendText(gift));
  return parts.join(', ');
}
