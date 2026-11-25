/**
 * Run structure: 3 weeks × 7 nights. Saturdays (minor boss) and Sundays (boss) are boss nights. Non-boss nights can be skipped
 * for a reward (that also skips that night's shop).
 */
import { getBalance } from './balance';
import { runBalance } from './locations';
import { GOOD_TYPES, addItem, describeBuff, itemInfo, itemKeysFor, itemWeight } from './items';
import { TYPE_MAP } from './content';
import { buyCategoryPerk, categoryLevel } from './economy';
import { pick, randInt, rngFor, weightedPick } from './rng';
import { BOSS_MAP, BOSS_TIER_COLOR, BOSSES, bossOrderFor } from './bosses';
import { nightPassed } from './runInfo';
import { BossId, BossTier, NightBuff, SaveData, TypeId } from './types';

export { BOSS_MAP, BOSS_TIER_COLOR, BOSSES, bossOrderFor };

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const WEEKDAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** A week is a calendar week (Mon–Sun); Saturday is a minor boss night, Sunday the boss night. */
export const NIGHTS_PER_WEEK = WEEKDAYS.length;
export const BOSS_WEEKDAY = NIGHTS_PER_WEEK - 1;
export const MINOR_BOSS_WEEKDAY = NIGHTS_PER_WEEK - 2;

export const totalNights = (save: Pick<SaveData, 'difficulty' | 'location'>) => runBalance(save).run.weeks * NIGHTS_PER_WEEK;
export const weekOf = (day: number) => Math.floor((day - 1) / NIGHTS_PER_WEEK) + 1;
export const weekdayOf = (day: number) => (day - 1) % NIGHTS_PER_WEEK; // 0 = Monday … 6 = Sunday
export const isBossNight = (day: number) => weekdayOf(day) >= MINOR_BOSS_WEEKDAY;
/** 'minor' on Saturdays, 'major' on Sundays, null otherwise */
export const bossTier = (day: number): BossTier | null => (weekdayOf(day) === BOSS_WEEKDAY ? 'major' : weekdayOf(day) === MINOR_BOSS_WEEKDAY ? 'minor' : null);
/** First night of a week (1-based week number) */
export const weekStartDay = (week: number) => (week - 1) * NIGHTS_PER_WEEK + 1;

export function bossFor(save: Pick<SaveData, 'bossOrder' | 'seed' | 'demo'>, day: number): BossId | null {
  const tier = bossTier(day);
  const forced = save.demo?.bosses[day];
  if (tier && forced) return forced;
  if (!tier) return null;
  const order = tier === 'minor' ? bossOrderFor(save.seed, undefined, 'minor') : save.bossOrder?.length ? save.bossOrder : bossOrderFor(save.seed);
  return order[(weekOf(day) - 1) % order.length];
}

// ---------- Skip rewards ----------
export type SkipReward =
  | { kind: 'dopamine'; amount: number }
  | { kind: 'item'; key: string }
  | { kind: 'category'; type: TypeId }
  | { kind: 'buff'; buff: NightBuff };

export function skipRewardFor(save: SaveData, day = save.day): SkipReward {
  const b = runBalance(save);
  const rng = rngFor(save.seed, 'skip', day);
  const w = b.skip.kindWeights;
  const roll = rng() * (w.dopamine + w.item + w.category + w.buff);
  if (roll < w.dopamine) return { kind: 'dopamine', amount: b.skip.dopamineBase + b.skip.dopaminePerNight * day };
  if (roll < w.dopamine + w.item) {
    const keys = itemKeysFor(save);
    return { kind: 'item', key: weightedPick(rng, keys, keys.map((k) => itemWeight(k, b))) };
  }
  if (roll < w.dopamine + w.item + w.category) {
    // only categories that can still level up (all maxed: 🧠 instead)
    const open = GOOD_TYPES.filter((t) => categoryLevel(save, t, 'see') < b.categoryPerk.maxLevel);
    if (open.length) return { kind: 'category', type: pick(rng, open) };
    return { kind: 'dopamine', amount: b.skip.dopamineBase + b.skip.dopaminePerNight * day };
  }
  const buffs: NightBuff[] = [
    { source: '⏭ Skip bonus', type: pick(rng, GOOD_TYPES), seenAdd: randInt(rng, b.skip.buffSeenAdd[0], b.skip.buffSeenAdd[1]) },
    { source: '⏭ Skip bonus', likes: b.skip.buffLikes },
    // (+reports only with the Report feature on)
    ...(b.features.report ? [{ source: '⏭ Skip bonus', reports: b.skip.buffReports }] : []),
    ...(b.features.battery ? [{ source: '⏭ Skip bonus', batteryPct: b.skip.buffBatteryPct }] : []),
  ];
  return { kind: 'buff', buff: pick(rng, buffs) };
}

/** Token text describing a skip reward. */
export function describeSkipReward(r: SkipReward): { icon: string; text: string } {
  switch (r.kind) {
    case 'dopamine':
      return { icon: '🧠', text: `[+${r.amount}] right away` };
    case 'item': {
      const i = itemInfo(r.key);
      return { icon: i.icon, text: `Item: ${i.name} (${i.description})` };
    }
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
  if (r.kind === 'dopamine') next = { ...next, dopamine: next.dopamine + r.amount };
  else if (r.kind === 'item') next = addItem(next, r.key);
  else if (r.kind === 'category') next = { ...buyCategoryPerk({ ...next, dopamine: next.dopamine + 1e9 }, r.type, 'see'), dopamine: next.dopamine };
  else next = { ...next, nextNightBuffs: [...next.nextNightBuffs, r.buff] };
  const newWeek = weekOf(next.day + 1) !== weekOf(next.day);
  // friends have one more night with you (some leave), morning effects happen
  next = nightPassed(next, [], rngFor(next.seed, 'morning', next.day));
  return {
    ...next,
    day: next.day + 1,
    // a night without the phone still only charges a bit
    batteryPct: Math.min(100, (next.batteryPct ?? 100) + runBalance(next).night.recharge),
    sleepPct: 0,
    history: [...next.history, 'skipped'],
    shop: null,
    ...(newWeek ? { weekSeen: {}, weekLiked: {} } : {}),
  };
}

export const typeLabel = (t: string) => TYPE_MAP[t as keyof typeof TYPE_MAP]?.label ?? t;
