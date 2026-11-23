/**
 * What friends can read about the run: counters that last (items used, refreshes, packs skipped,
 * posts seen), how long each friend has been with you, empty friend slots and tonight's
 * "category of the night". Built from the save; the engine hands it to hooks as `s.run`.
 */
import { TYPES } from './content';
import { fancyCount, FRIEND_MAP, friendHooks } from './friends';
import { runBalance } from './locations';
import { nightSeed, pick, Rng, rngFor } from './rng';
import { FriendState, RunCounters, RunInfo, SaveData, TypeId } from './types';

const GOOD: TypeId[] = TYPES.filter((t) => t.positive).map((t) => t.id);

/** Tonight's category of the night: one good category, the same for everyone on that run's night */
export const nightCategory = (seed: number, day: number): TypeId => pick(rngFor(nightSeed(seed, day), 'night-category'), GOOD);

export const emptyCounters = (): RunCounters => ({ itemsUsed: 0, refreshes: 0, packsSkipped: 0, postsSeen: 0 });
export const countersOf = (save: Pick<SaveData, 'runCounters'>): RunCounters => ({ ...emptyCounters(), ...save.runCounters });

/** Adds to a run counter */
export const bumpCounter = (save: SaveData, key: keyof RunCounters, n = 1): SaveData =>
  n ? { ...save, runCounters: { ...countersOf(save), [key]: countersOf(save)[key] + n } } : save;

/** A friend's state (nights with you, posts seen since they came) */
export const friendStateOf = (save: Pick<SaveData, 'friendState' | 'runCounters'>, id: string): FriendState =>
  save.friendState?.[id] ?? { nights: 0, since: countersOf(save).postsSeen };

/** Keeps friendState in step with the friends you have: new ones start now, gone ones are forgotten */
export function syncFriendState(save: SaveData): SaveData {
  const cur = save.friendState ?? {};
  const next: Record<string, FriendState> = {};
  for (const id of save.friends) next[id] = cur[id] ?? { nights: 0, since: countersOf(save).postsSeen };
  const same = Object.keys(cur).length === save.friends.length && save.friends.every((id) => cur[id]);
  return same ? save : { ...save, friendState: next };
}

/** A night went by (played or skipped): every friend has been with you one more night */
export function friendNightPassed(save: SaveData): SaveData {
  const s = syncFriendState(save);
  const fs = s.friendState ?? {};
  return { ...s, friendState: Object.fromEntries(Object.entries(fs).map(([id, v]) => [id, { ...v, nights: v.nights + 1 }])) };
}

/** The run as friends see it tonight */
export function runInfo(save: SaveData, friends: string[] = save.friends): RunInfo {
  const known = friends.filter((id) => FRIEND_MAP[id]);
  return {
    day: save.day,
    counts: save.runCounts ?? { seen: {}, liked: {}, shared: {} },
    counters: countersOf(save),
    skipped: save.history.filter((h) => h === 'skipped').length,
    friends: known.length,
    emptySlots: Math.max(0, runBalance(save).friends.slots - save.friends.length),
    fancy: fancyCount(known),
    nightCategory: nightCategory(save.seed, save.day),
    friendState: save.friendState ?? {},
  };
}

/**
 * A night went by (played or skipped), before the morning: friends in `gone` leave, so do friends whose
 * time is up (`leavesWhen`), everyone else has one more night with you, and morning effects happen
 * (Your little brother copies a random item in your bag).
 */
export function nightPassed(save: SaveData, gone: string[], rng: Rng): SaveData {
  let s = friendNightPassed(save);
  const run = runInfo(s);
  const hooks = friendHooks(s.friends, s.friendLevels, run);
  const out = new Set(gone);
  for (const h of hooks) if (h.friendId && h.leavesWhen?.(s.friendState?.[h.friendId] ?? { nights: 0, since: 0 }, run)) out.add(h.friendId);
  if (out.size) {
    const friends = s.friends.filter((id) => !out.has(id));
    const levels = Object.fromEntries(Object.entries(s.friendLevels ?? {}).filter(([id]) => !out.has(id)));
    s = syncFriendState({ ...s, friends, friendLevels: levels });
  }
  const copies = hooks.filter((h) => h.morningCopyItem && h.friendId && !out.has(h.friendId)).length;
  for (let i = 0; i < copies && s.items.length > 0; i++) {
    if (s.items.length >= runBalance(s).items.slots) break;
    s = { ...s, items: [...s.items, pick(rng, s.items)] };
  }
  return s;
}
