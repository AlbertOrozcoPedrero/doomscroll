/**
 * What friends can read about the run: counters that last (items used, refreshes, packs skipped,
 * posts seen), how long each friend has been with you, empty friend slots and tonight's
 * "category of the night". Built from the save; the engine hands it to hooks as `s.run`.
 */
import { TYPES } from './content';
import { fancyCount, FRIEND_MAP, friendHooks } from './friends';
import { runBalance } from './locations';
import { nightSeed, pick, Rng, rngFor } from './rng';
import { FriendNotice, FriendState, RunCounters, RunInfo, SaveData, TypeId } from './types';
import { itemInfo } from './items';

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

/** A friend did something outside a night: queue it to be shown (toast + item into the bag) */
export function notify(save: SaveData, friend: string, text: string, item?: string): SaveData {
  const seq = (save.noticeSeq ?? 0) + 1;
  const n: FriendNotice = { id: `${friend}-${save.day}-${seq}`, friend, text, ...(item ? { item } : {}) };
  return { ...save, noticeSeq: seq, friendNotices: [...(save.friendNotices ?? []), n] };
}
/** The notice was shown */
export const dismissNotice = (save: SaveData, id: string): SaveData =>
  save.friendNotices?.some((n) => n.id === id) ? { ...save, friendNotices: save.friendNotices.filter((n) => n.id !== id) } : save;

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
  const hooks = friendHooks(s.friends, run);
  const out = new Set(gone);
  for (const h of hooks) if (h.friendId && h.leavesWhen?.(s.friendState?.[h.friendId] ?? { nights: 0, since: 0 }, run)) out.add(h.friendId);
  if (out.size) {
    const friends = s.friends.filter((id) => !out.has(id));
    s = syncFriendState({ ...s, friends });
    // the ones whose time was up (those who left during the night are on the morning summary)
    for (const id of out) if (!gone.includes(id)) s = notify(s, id, 'Left you');
  }
  for (const h of hooks) {
    if (!h.morningCopyItem || !h.friendId || out.has(h.friendId) || s.items.length === 0 || s.items.length >= runBalance(s).items.slots) continue;
    const key = pick(rng, s.items);
    s = notify({ ...s, items: [...s.items, key] }, h.friendId, `Copied ${itemInfo(key).name}`, key);
  }
  return s;
}
