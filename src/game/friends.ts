/**
 * Friends: they sit in the friend bar and change your nights (Balatro's Jokers). You get them from Friend Request
 * packs and shop offers (at most balance friends.slots: 6). Their effects are always on, left to right in the bar.
 * Descriptions use tokens rendered as chips: [type:x] [mult:x] [see] [like] [+N] [rarity:x].
 *
 * The roster is empty: it was cleaned up on 2026-11-30 to be rebuilt from the Balatro set
 * (claude/BALATRO_COPY.md; the old one is archived in claude/ARCHIVE_FRIENDS_ITEMS.md). Tests, the e2e flows
 * and the sim load the old roster as samples (testing/sampleFriends.ts) through `registerFriends`.
 * You can have each friend once: friends don't level up, so a friend you have is never offered again.
 */
import type { Hooks } from './hooks';
import { FriendRarity, RunInfo, TypeId } from './types';


export interface FriendDef {
  id: string;
  avatar: string;
  color: string;
  title: string;
  /** 'legend': your dad, grandpa… (offered with rare odds / prices) */
  rarity: FriendRarity | 'legend';
  /** Their main category; null = no category (your dad): category effects never touch him */
  type: TypeId | null;
  /** The categories their effect is about: `type`; none for no-category friends */
  types: TypeId[];
  /** what kind of friend it is (a label for its numbers) */
  role: string;
  /** Effect at level 1 (see `at` for other levels) */
  description: string;
  hooks: Hooks;
  /** Effect; `run` = the run tonight (friends you have, category of the night…) for the friends that read it */
  at: (run?: RunInfo) => { description: string; hooks: Hooks };
  /** Every run starts with them; never offered, can't be removed */
  starter?: boolean;
}

/** Every friend in the game (empty until the Balatro set is written) */
export const FRIENDS: FriendDef[] = [];
export const FRIEND_MAP: Record<string, FriendDef> = {};
/** Adds friends to the game (the sample set in tests / e2e; later the real roster) */
export function registerFriends(defs: FriendDef[]) {
  for (const f of defs) {
    if (FRIEND_MAP[f.id]) continue;
    FRIENDS.push(f);
    FRIEND_MAP[f.id] = f;
  }
}

/** Removes every friend (tests: the game as it ships) */
export function clearFriends() {
  FRIENDS.length = 0;
  for (const k of Object.keys(FRIEND_MAP)) delete FRIEND_MAP[k];
}

/** Friends every run starts with (none) */
export const STARTER_FRIENDS: string[] = [];


/** What the friend does (with `run`: tonight's numbers, e.g. the category of the night). */
export const friendText = (f: FriendDef, run?: RunInfo) => f.at(run).description;

/** Uncommon, rare and legend friends among these (some friends count them) */
export const fancyCount = (ids: string[]) => ids.filter((id) => FRIEND_MAP[id] && FRIEND_MAP[id].rarity !== 'common').length;

/** A friend who left tonight (night.left) stops working: their hooks pass values through and their handlers do nothing. */
function guarded(id: string, h: Hooks): Hooks {
  const gone = (n?: { left?: string[] }) => !!n?.left?.includes(id);
  const out: Hooks = { ...h, friendId: id };
  if (h.seen) out.seen = (v, p, s) => (gone(s.night) ? v : h.seen!(v, p, s));
  if (h.like) out.like = (v, p, s) => (gone(s.night) ? v : h.like!(v, p, s));
  if (h.seenRepeat) out.seenRepeat = (p, s) => (gone(s.night) ? 0 : h.seenRepeat!(p, s));
  if (h.likeRepeat) out.likeRepeat = (p, s) => (gone(s.night) ? 0 : h.likeRepeat!(p, s));
  if (h.endBrains) out.endBrains = (n, run) => (gone(n) ? 0 : h.endBrains!(n, run));
  if (h.on) out.on = Object.fromEntries(Object.entries(h.on).map(([k, fn]) => [k, (e: never, st: { night: { left?: string[] } }) => (gone(st.night) ? [] : (fn as (a: never, b: never) => unknown)(e, st as never))])) as Hooks['on'];
  return out;
}

/** Hooks of your friends; `run` lets friends read the run (friends you have, category of the night…). */
export const friendHooks = (ids: string[], run?: RunInfo): Hooks[] => {
  const known = ids.filter((id) => FRIEND_MAP[id]);
  // left to right, in your order (the friends bar): a +N after a ×N isn't multiplied, so the order matters
  return known.map((id) => {
    const f = FRIEND_MAP[id];
    return { ...guarded(id, f.at(run).hooks), label: `${f.avatar} ${f.title}` };
  });
};
