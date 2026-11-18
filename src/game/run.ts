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

export const totalNights = (save: Pick<SaveData, 'difficulty'>) => {
  const b = getBalance(save.difficulty);
  return b.run.weeks * b.run.nightsPerWeek;
};
export const weekOf = (day: number) => Math.floor((day - 1) / 7) + 1;
export const weekdayOf = (day: number) => (day - 1) % 7; // 0 = Monday … 6 = Sunday
export const isBossNight = (day: number) => weekdayOf(day) === 6;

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
  const roll = rng();
  if (roll < 0.25) return { kind: 'dopamine', amount: b.skip.dopamineBase + b.skip.dopaminePerNight * day };
  if (roll < 0.5) return { kind: 'item', key: pick(rng, allItemKeys()) };
  if (roll < 0.7) return { kind: 'perk', tag: pick(rng, TAG_IDS) };
  const buffs: NightBuff[] = [
    { source: '⏭ Skip bonus', type: pick(rng, GOOD_TYPES), seenAdd: randInt(rng, 4, 8) },
    { source: '⏭ Skip bonus', likes: 2 },
    { source: '⏭ Skip bonus', reports: 1 },
    { source: '⏭ Skip bonus', batteryPct: 20 },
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
