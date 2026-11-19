/**
 * Run structure: 3 weeks × 7 nights. Sundays are boss nights. Non-boss nights can be skipped
 * for a reward (that also skips that night's shop).
 */
import { getBalance } from './balance';
import { GOOD_TYPES, addItem, allItemKeys, describeBuff, itemInfo } from './items';
import { TAG_IDS, TYPE_MAP } from './content';
import { buyTagPerk } from './economy';
import { pick, randInt, rngFor } from './rng';
import { BOSS_MAP, BOSSES, bossOrderFor } from './bosses';
import { BossId, NightBuff, SaveData, TagId } from './types';

export { BOSS_MAP, BOSSES, bossOrderFor };

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const WEEKDAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** A week is a calendar week (Mon–Sun); the last night of each week is the boss night. */
export const NIGHTS_PER_WEEK = WEEKDAYS.length;
export const BOSS_WEEKDAY = NIGHTS_PER_WEEK - 1;

export const totalNights = (save: Pick<SaveData, 'difficulty'>) => getBalance(save.difficulty).run.weeks * NIGHTS_PER_WEEK;
export const weekOf = (day: number) => Math.floor((day - 1) / NIGHTS_PER_WEEK) + 1;
export const weekdayOf = (day: number) => (day - 1) % NIGHTS_PER_WEEK; // 0 = Monday … 6 = Sunday
export const isBossNight = (day: number) => weekdayOf(day) === BOSS_WEEKDAY;
/** First night of a week (1-based week number) */
export const weekStartDay = (week: number) => (week - 1) * NIGHTS_PER_WEEK + 1;

export function bossFor(save: Pick<SaveData, 'bossOrder' | 'seed'>, day: number): BossId | null {
  if (!isBossNight(day)) return null;
  const order = save.bossOrder?.length ? save.bossOrder : bossOrderFor(save.seed);
  return order[(weekOf(day) - 1) % order.length];
}

// ---------- Skip rewards ----------
export type SkipReward =
  | { kind: 'dopamine'; amount: number }
  | { kind: 'item'; key: string }
  | { kind: 'perk'; tag: TagId }
  | { kind: 'buff'; buff: NightBuff };

export function skipRewardFor(save: SaveData, day = save.day): SkipReward {
  const b = getBalance(save.difficulty);
  const rng = rngFor(save.seed, 'skip', day);
  const w = b.skip.kindWeights;
  const roll = rng() * (w.dopamine + w.item + w.perk + w.buff);
  if (roll < w.dopamine) return { kind: 'dopamine', amount: b.skip.dopamineBase + b.skip.dopaminePerNight * day };
  if (roll < w.dopamine + w.item) return { kind: 'item', key: pick(rng, allItemKeys()) };
  if (roll < w.dopamine + w.item + w.perk) return { kind: 'perk', tag: pick(rng, TAG_IDS) };
  const buffs: NightBuff[] = [
    { source: '⏭ Skip bonus', type: pick(rng, GOOD_TYPES), seenAdd: randInt(rng, b.skip.buffSeenAdd[0], b.skip.buffSeenAdd[1]) },
    { source: '⏭ Skip bonus', likes: b.skip.buffLikes },
    { source: '⏭ Skip bonus', reports: b.skip.buffReports },
    { source: '⏭ Skip bonus', batteryPct: b.skip.buffBatteryPct },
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
    case 'perk':
      return { icon: '🏷️', text: `Free perk: [see] [tag:${r.tag}] +1 level` };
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
  else if (r.kind === 'perk') next = { ...buyTagPerk({ ...next, dopamine: next.dopamine + 1e9 }, r.tag, 'see'), dopamine: next.dopamine };
  else next = { ...next, nextNightBuffs: [...next.nextNightBuffs, r.buff] };
  const newWeek = weekOf(next.day + 1) !== weekOf(next.day);
  return {
    ...next,
    day: next.day + 1,
    // a night without the phone still only charges a bit
    batteryPct: Math.min(100, (next.batteryPct ?? 100) + getBalance(next.difficulty).night.recharge),
    sleepPct: 0,
    history: [...next.history, 'skipped'],
    shop: null,
    ...(newWeek ? { weekSeen: {}, weekLiked: {} } : {}),
  };
}

export const typeLabel = (t: string) => TYPE_MAP[t as keyof typeof TYPE_MAP]?.label ?? t;
