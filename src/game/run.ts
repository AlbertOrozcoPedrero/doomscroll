/**
 * Run structure: rounds of 3 nights (a night is a batch of posts with a target), a shop after each; the third has a boss:
 * scroll, shop, scroll, shop, scroll (boss), shop. A night without a boss can be skipped for a reward (RoundScreen).
 */
import { BASE } from './balance';
import { friendText, giftDef } from './friends';
import { runBalance } from './locations';
import { BOSS_MAP, BOSS_TIER_COLOR, BOSSES, bossOrderFor } from './bosses';
import { SUITS } from './deck';
import { buyCategoryPerk, categoryLevel } from './economy';
import { pick, randInt, rngFor } from './rng';
import { BossId, BossTier, NightBuff, SaveData, TypeId } from './types';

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

// ---------- Skip rewards ----------
export type SkipReward =
  | { kind: 'clout'; amount: number }
  | { kind: 'category'; type: TypeId }
  | { kind: 'buff'; buff: NightBuff };

export function skipRewardFor(save: SaveData, day = save.day): SkipReward {
  const b = runBalance(save);
  const rng = rngFor(save.seed, 'skip', day);
  const w = b.skip.kindWeights;
  const roll = rng() * (w.clout + w.category + w.buff);
  const clout = Math.round(b.skip.cloutBase + b.skip.cloutPerRound * (roundOf(day) - 1));
  if (roll < w.clout) return { kind: 'clout', amount: clout };
  if (roll < w.clout + w.category) {
    // only categories that can still level up (all maxed: clout instead)
    const open = SUITS.filter((t) => categoryLevel(save, t, 'see') < b.categoryPerk.maxLevel);
    if (open.length) return { kind: 'category', type: pick(rng, open) };
    return { kind: 'clout', amount: clout };
  }
  const buffs: NightBuff[] = [
    { source: '⏭ Skip bonus', type: pick(rng, SUITS), seenAdd: randInt(rng, b.skip.buffSeenAdd[0], b.skip.buffSeenAdd[1]) },
    { source: '⏭ Skip bonus', likes: b.skip.buffLikes },
  ];
  return { kind: 'buff', buff: pick(rng, buffs) };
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

/** Skip tonight: get the reward, no night and no shop. */
export function skipNight(save: SaveData): SaveData {
  if (isBossNight(save.day) || save.runOver || save.runWon) return save;
  const r = skipRewardFor(save);
  let next: SaveData = { ...save };
  if (r.kind === 'clout') next = { ...next, clout: next.clout + r.amount };
  else if (r.kind === 'category') next = { ...buyCategoryPerk({ ...next, clout: next.clout + 1e9 }, r.type, 'see'), clout: next.clout };
  else next = { ...next, nextNightBuffs: [...next.nextNightBuffs, r.buff] };
  return {
    ...next,
    day: next.day + 1,
    sleepPct: 0,
    history: [...next.history, 'skipped'],
    shop: null,
  };
}
