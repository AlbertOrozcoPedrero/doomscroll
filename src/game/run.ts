/**
 * Run structure: 3 weeks × 7 nights. Saturdays (minor boss) and Sundays (boss) are boss nights. Non-boss nights can be skipped
 * for a reward (that also skips that night's shop).
 */
import { BASE } from './balance';
import { friendText, giftDef } from './friends';
import { runBalance } from './locations';
import { SUITS } from './deck';
import { buyCategoryPerk, categoryLevel, CLOUT } from './economy';
import { pick, randInt, rngFor } from './rng';
import { BOSS_MAP, BOSS_TIER_COLOR, BOSSES, bossOrderFor } from './bosses';
import { BossId, BossTier, NightBuff, SaveData, TypeId } from './types';

export { BOSS_MAP, BOSS_TIER_COLOR, BOSSES, bossOrderFor };

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
/** A week is a calendar week (Mon–Sun); Saturday is a minor boss night, Sunday the boss night. */
export const NIGHTS_PER_WEEK = WEEKDAYS.length;
export const BOSS_WEEKDAY = NIGHTS_PER_WEEK - 1;
export const MINOR_BOSS_WEEKDAY = NIGHTS_PER_WEEK - 2;

export const totalNights = (save: Pick<SaveData, 'difficulty' | 'location' | 'character'>) => runBalance(save).run.weeks * NIGHTS_PER_WEEK;
export const weekOf = (day: number) => Math.floor((day - 1) / NIGHTS_PER_WEEK) + 1;
export const weekdayOf = (day: number) => (day - 1) % NIGHTS_PER_WEEK; // 0 = Monday … 6 = Sunday
export const isBossNight = (day: number) => weekdayOf(day) >= MINOR_BOSS_WEEKDAY;
/** 'minor' on Saturdays, 'major' on Sundays, null otherwise */
export const bossTier = (day: number): BossTier | null => (weekdayOf(day) === BOSS_WEEKDAY ? 'major' : weekdayOf(day) === MINOR_BOSS_WEEKDAY ? 'minor' : null);
/** First night of a week (1-based week number) */
export const weekStartDay = (week: number) => (week - 1) * NIGHTS_PER_WEEK + 1;

export function bossFor(save: Pick<SaveData, 'bossOrder' | 'seed'>, day: number): BossId | null {
  const tier = bossTier(day);
  if (!tier) return null;
  // (a run from before the bosses were redone: a new order)
  const order = tier === 'minor' ? bossOrderFor(save.seed, undefined, 'minor') : save.bossOrder?.length && save.bossOrder.every((id) => BOSS_MAP[id]) ? save.bossOrder : bossOrderFor(save.seed);
  return order[(weekOf(day) - 1) % order.length];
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
  const clout = b.skip.cloutBase + b.skip.cloutPerWeek * (weekOf(day) - 1);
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

/** Token text describing a skip reward. */
export function describeSkipReward(r: SkipReward): { icon: string; text: string } {
  switch (r.kind) {
    case 'clout':
      return { icon: CLOUT, text: `+${r.amount} ${CLOUT} clout right away` };
    case 'category':
      return { icon: '⬆️', text: `Free category upgrade: [see] [type:${r.type}] +1 level` };
    case 'buff':
      return { icon: '✨', text: `Next night: ${describeBuff(r.buff)}` };
  }
}

/** Skip tonight: get the reward, no night and no shop. */
export function skipNight(save: SaveData): SaveData {
  if (isBossNight(save.day) || save.runOver || save.runWon) return save;
  const r = skipRewardFor(save);
  let next: SaveData = { ...save };
  if (r.kind === 'clout') next = { ...next, clout: next.clout + r.amount };
  else if (r.kind === 'category') next = { ...buyCategoryPerk({ ...next, clout: next.clout + 1e9 }, r.type, 'see'), clout: next.clout };
  else next = { ...next, nextNightBuffs: [...next.nextNightBuffs, r.buff] };
  const newWeek = weekOf(next.day + 1) !== weekOf(next.day);
  return {
    ...next,
    day: next.day + 1,
    sleepPct: 0,
    history: [...next.history, 'skipped'],
    shop: null,
    ...(newWeek ? { weekSeen: {}, weekLiked: {} } : {}),
  };
}

