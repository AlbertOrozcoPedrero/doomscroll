/**
 * Friends: they sit in the friend bar and change your nights. You get them from Friend Request packs and shop offers
 * (at most balance friends.slots: 6). Their effects are always on, left to right in the bar.
 * Descriptions use tokens rendered as chips: [type:x] [mult:x] [see] [like] [+N] [rarity:x].
 *
 * The roster (numbers in balance.ts → friendFx, by role):
 *   common    per suit (pets, fitness, food, travel): Lurker ([see] +N) and Fan ([like] +N)
 *   uncommon  The Plug (+1 like every night), The Algorithm / The Hype Beast ([see] / [like] any post +N)
 *   rare      The Networker / Clout Chaser: [see] / [like] +N 🧠 for each friend you have
 *   legend    Your dad ([see] every post ×3), your grandpa, your grandma, your little brother
 *   plus the friends with their own role (moreFriends below).
 * Legends are offered with balance → friends.rarityWeights.legend and priced / sold like a rare.
 * You can have each friend once: friends don't level up, so a friend you have is never offered again.
 */
import type { Hooks } from './hooks';
import { BASE, FriendFxId } from './balance';
import type { Action } from './events';
import { FriendRarity, NightState, Post, RunInfo, TypeId } from './types';
import type { HookState } from './hooks';
import { TYPE_MAP } from './content';
import { postIs } from './deck';
import { allItemKeys, itemInfo, randomItemKey } from './items';
import { pick } from './rng';

/** What a friend does, by kind (its numbers live in balance.ts → friendFx[role]) */
export type FriendRole = FriendFxId;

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
  role: FriendRole;
  /** Effect at level 1 (see `at` for other levels) */
  description: string;
  hooks: Hooks;
  /** Effect; `run` = the run tonight (friends you have, category of the night…) for the friends that read it */
  at: (run?: RunInfo) => { description: string; hooks: Hooks };
  /** Every run starts with them; never offered, can't be removed */
  starter?: boolean;
}

const r2 = (v: number) => Math.round(v * 100) / 100;
const pos = (v: number, f: (x: number) => number) => (v > 0 ? f(v) : v);
/** A role's number (balance → friendFx) */
export const roleValue = (role: FriendRole) => r2(BASE.friendFx[role as keyof typeof BASE.friendFx] ?? 0);

type Value = 'see' | 'like';
const chips = (types: TypeId[]) => types.map((t) => `[type:${t}]`).join(' ');

/** "+N 🧠" on posts of these categories, when seen / liked */
function addOn(value: Value, types: TypeId[], v: number): { description: string; hooks: Hooks } {
  const has = (p: Post) => types.some((t) => postIs(p, t));
  const description = `[${value}] ${chips(types)}: [+${v}]`;
  if (value === 'see') return { description, hooks: { seen: (x, p) => (has(p) ? x + v : x) } };
  return { description, hooks: { like: (x, p) => (has(p) ? x + v : x) } };
}

// ---------- the roster ----------
// Only the deck's suits have category friends ([see] / [like]). The list gets reworked later.
const GOOD: TypeId[] = ['pets', 'fitness', 'food', 'travel'];
/** what the commons of a category are called: "The Pet Lurker" */
const NOUN: Record<string, string> = { pets: 'Pet', fitness: 'Fitness', food: 'Foodie', travel: 'Travel' };
const COLOR: Record<string, string> = { pets: '#ff8a3d', fitness: '#2fbf71', food: '#ff4d7a', travel: '#4a8cff' };
const VALUE_ROLE: Record<Value, { add: string; avatar: string }> = {
  see: { add: 'Lurker', avatar: '🧐' },
  like: { add: 'Fan', avatar: '😍' },
};
/** Values category friends work on */
const VALUES: Value[] = ['see', 'like'];

const friend = (
  id: string,
  title: string,
  avatar: string,
  color: string,
  rarity: FriendDef['rarity'],
  type: TypeId | null,
  role: FriendRole,
  effect: (v: number, run?: RunInfo) => { description: string; hooks: Hooks },
  extra: Partial<FriendDef> = {},
): FriendDef => {
  const at = (run?: RunInfo) => effect(roleValue(role), run);
  return { id, title, avatar, color, rarity, type, types: type ? [type] : [], role, at, description: at().description, hooks: at().hooks, ...extra };
};

/** Friends every run starts with (none for now) */
export const STARTER_FRIENDS: string[] = [];

const commons = GOOD.flatMap((t) =>
  VALUES.map((v) => friend(`${t}-${v}`, `The ${NOUN[t]} ${VALUE_ROLE[v].add}`, VALUE_ROLE[v].avatar, COLOR[t], 'common', t, 'catAdd', (n) => addOn(v, [t], n))),
);
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
/** "[lighthouse] Reveal 5 more upcoming posts" */
const revealText = (n: number) => `[icon:lighthouse] Reveal ${n} more upcoming ${n === 1 ? 'post' : 'posts'}`;
const special: FriendDef[] = [
  friend('plug', 'The Plug', '💁🏻‍♀️', '#ffd23f', 'uncommon', null, 'charge', (n) => ({ description: `+${n} [icon:heart] every night`, hooks: { extraLikes: n } })),
  // no category (like your dad): the charge, per-friend and remover friends can't be shared with, for now
  // they count every friend you have (themselves included)
  friend('networker', 'The Networker', '🤝', '#ffcc33', 'rare', null, 'perFriend', (n, run) => ({
    description: `[see]: [+${n}] for each friend you have${run ? ` (now ${plural(run.friends, 'friend')})` : ''}`,
    hooks: { seen: (x, _p, s) => x + n * (s.run?.friends ?? run?.friends ?? 0) },
  })),
  friend('cloutchaser', 'The Clout Chaser', '😎', '#ff7a3d', 'rare', null, 'perFriend', (n, run) => ({
    description: `[like]: [+${n}] for each friend you have${run ? ` (now ${plural(run.friends, 'friend')})` : ''}`,
    hooks: { like: (x, _p, s) => x + n * (s.run?.friends ?? run?.friends ?? 0) },
  })),
  // the "any post" set: +N on every post, like or share (no category)
  // reveal: more of the upcoming posts show in the strip under the post (you see them coming; they aren't seen yet)
  friend('snoop', 'The Snoop', '🕵🏻', '#8d99ae', 'common', null, 'foresee', (n) => ({ description: revealText(n), hooks: { foresee: n } })),
  friend('insider', 'The Insider', '🤫', '#6c63ff', 'uncommon', null, 'foreseeBig', (n) => ({ description: revealText(n), hooks: { foresee: n } })),
  friend('oracle', 'The Oracle', '🔮', '#9d4edd', 'rare', null, 'foreseeRare', (n) => ({ description: revealText(n), hooks: { foresee: n } })),
  friend('grandpa', 'Your grandpa', '👴🏻', '#c9ada7', 'legend', null, 'foreseeLegend', (n) => ({ description: `${revealText(n)}: he's seen it all before`, hooks: { foresee: n } })),
  friend('algorithm', 'The Algorithm', '🤖', '#7c5cff', 'uncommon', null, 'anyAdd', (n) => ({ description: `[see]: [+${n}]`, hooks: { seen: (x) => x + n } })),
  friend('hypebeast', 'The Hype Beast', '🥳', '#ff4d6d', 'uncommon', null, 'anyAdd', (n) => ({ description: `[like]: [+${n}]`, hooks: { like: (x) => x + n } })),
  // a legend you can find in packs and the shop: no category (you can't share with him)
  friend('dad', 'Your dad', '👨🏼‍🦳', '#7fb2ff', 'legend', null, 'anyMult', (n) => ({
    description: `[see] [all]: [mult:${n}]`,
    hooks: { seen: (x) => pos(x, (y) => Math.round(y * n)) },
  })),
];


// ---------- friends that read the night and the run (each has its own role in balance.friendFx; fixed extras in friendRules) ----------
const R = BASE.friendRules;
const pct = (v: number) => `${Math.round(v * 100)}%`;
/** "1 in 6" when that's exact, else a percentage */
const chance = (p: number) => (Number.isInteger(Math.round(1e6 / p) / 1e6) && p < 1 ? `a 1 in ${Math.round(1 / p)}` : `a ${pct(p)}`);
/** ×m on a positive value (bad posts are never made worse) */
const times = (x: number, m: number) => (x > 0 && m !== 1 ? Math.round(x * m) : x);
const FIB = new Set([1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144]);
/** A post's slot tonight: 1 = the first post */
const slot = (p: Post) => p.index + 1;
const legendItems = () => allItemKeys().filter((k) => itemInfo(k).rarity === 'legend');
/** Bad posts (negative categories, ads included) seen tonight */
const badSeen = (n?: NightState) => Object.entries(n?.typeSeen ?? {}).reduce((a, [t, c]) => a + (TYPE_MAP[t as TypeId]?.positive ? 0 : c ?? 0), 0);
const tonight = (run?: RunInfo) => (run ? ` (tonight: [type:${run.nightCategory}])` : '');
/** Posts seen since this friend came (before tonight's, plus tonight's so far) */
const postsWith = (id: string, s: Pick<HookState, 'run' | 'night'>) => {
  const st = s.run?.friendState[id];
  return st ? Math.max(0, (s.run?.counters.postsSeen ?? 0) - st.since) + (s.night?.seenCount ?? 0) : s.night?.seenCount ?? 0;
};
const ramenMult = (v: number, posts: number) => r2(Math.max(1, v - R.ramenDecay * posts));


/** No category (you can't share with them); they read the night (`s.night`) and the run (`s.run`). */
const moreFriends: FriendDef[] = [
  // ---------- the night as it goes ----------
  friend('gambler', 'The Gambler', '🎱', '#3b3b58', 'common', null, 'gambler', (v) => ({
    description: `Every ${R.gamblerEvery}th post: ${pct(v)} chance of a random item`,
    hooks: { on: { seen: (_e, st) => (st.night.seenCount % R.gamblerEvery === 0 && st.rng() < v ? [{ kind: 'item', key: randomItemKey(st.rng) } as Action] : []) } },
  })),
  friend('icecream', 'The Ice Cream Kid', '🍦', '#ffc4dd', 'common', null, 'icecream', (v) => ({
    description: `[see]: [+${v}] on your first post, 1 less on each post after it (every night)`,
    hooks: { seen: (x, _p, s) => x + Math.max(0, v - s.seenCount) },
  })),
  friend('mathnerd', 'The Math Nerd', '🤓', '#7aa2ff', 'uncommon', null, 'mathnerd', (v) => ({
    description: `[like] posts 1, 2, 3, 5, 8, 13, 21… of the night: [+${v}]`,
    hooks: { like: (x, p) => (FIB.has(slot(p)) ? x + v : x) },
  })),
  friend('regular', 'The Regular', '☕', '#b07a4f', 'uncommon', null, 'regular', (v) => ({
    description: `Every ${R.regularEvery}th like: [like] [mult:${v}]`,
    hooks: { like: (x, _p, s) => ((s.likedCount + 1) % R.regularEvery === 0 ? times(x, v) : x) },
  })),
  friend('stargazer', 'The Stargazer', '🔭', '#4a5bd6', 'uncommon', null, 'stargazer', (v) => ({
    description: `[like]: ${pct(v)} chance its category gets +1 [like] level (for the run)`,
    hooks: { on: { like: (e, st) => (st.rng() < v ? [{ kind: 'categoryLevel', type: e.post.type, action: 'like', amount: 1 } as Action] : []) } },
  })),
  friend('glowguru', 'The Glow Guru', '💅', '#ffcc33', 'uncommon', null, 'glowguru', () => ({
    description: '[post:rare] posts go [post:viral] when they show up',
    hooks: { on: { seen: (e) => (e.post.rarity === 'rare' ? [{ kind: 'postRarity', rarity: 'viral' } as Action] : []) } },
  })),
  friend('doomer', 'The Doomer', '🗿', '#8a8f9e', 'rare', null, 'doomer', (v) => ({
    description: `[see]: [+${v}] for each bad post you've seen tonight`,
    hooks: { seen: (x, _p, s) => x + v * badSeen(s.night) },
  })),
  friend('tarot', 'The Tarot Girl', '🃏', '#9b5de5', 'uncommon', null, 'tarot', (v) => ({
    description: v === 1 ? 'A random item every night' : `${v} random items every night`,
    hooks: { on: { nightStart: (_e, st) => Array.from({ length: v }, () => ({ kind: 'item', key: randomItemKey(st.rng) }) as Action) } },
  })),
  friend('loner', 'The Loner', '🧍', '#6b7a8f', 'uncommon', null, 'loner', (v, run) => ({
    description: `[see] and [like]: ×(1 + ${v} per empty friend slot)${run ? ` (now [mult:${r2(1 + v * run.emptySlots)}])` : ''}`,
    hooks: { seen: (x, _p, s) => times(x, 1 + v * (s.run?.emptySlots ?? 0)), like: (x, _p, s) => times(x, 1 + v * (s.run?.emptySlots ?? 0)) },
  })),
  friend('stuntkid', 'The Stunt Kid', '🛹', '#ff5c39', 'rare', null, 'stuntkid', (v) => ({
    description: `[see]: [+${v}], −${R.stuntLikes} [icon:heart] every night`,
    hooks: { seen: (x) => x + v, extraLikes: -R.stuntLikes },
  })),
  friend('grandma', 'Your grandma', '👵🏻', '#c9a0dc', 'legend', null, 'grandma', () => ({
    description: 'Boss nights have no boss',
    hooks: { noBoss: true },
  })),

  // ---------- the night's state ----------
  friend('minimalist', 'The Minimalist', '🤏', '#e0e0e0', 'common', null, 'minimalist', (v) => ({
    description: `[like]: [+${v}] for each [icon:heart] you still have`,
    hooks: { like: (x, _p, s) => x + v * (s.night?.likesLeft ?? 0) },
  })),
  friend('likesaver', 'The Like Saver', '🐷', '#ff9ec4', 'common', null, 'likesaver', (v) => ({
    description: `When the night ends: [+${v}] for each [icon:heart] left`,
    hooks: { endBrains: (n) => v * n.likesLeft },
  })),
  friend('sponsor', 'The Sponsor', '💰', '#3ddc84', 'common', null, 'sponsor', (v) => ({
    description: `When the night ends: [+${v}]`,
    hooks: { endBrains: () => v },
  })),
  friend('planner', 'The Planner', '📋', '#f4b942', 'common', null, 'planner', (v, run) => ({
    description: `[like] the category of the night: [+${v}]${tonight(run)}`,
    hooks: { like: (x, p, s) => (s.run && postIs(p, s.run.nightCategory) ? x + v : x) },
  })),
  friend('trendsetter', 'The Trendsetter', '📈', '#ff4dd2', 'rare', null, 'trendsetter', (v, run) => ({
    description: `[see] and [like] the category of the night: [mult:${v}]${tonight(run)}`,
    hooks: {
      seen: (x, p, s) => (s.run && postIs(p, s.run.nightCategory) ? times(x, v) : x),
      like: (x, p, s) => (s.run && postIs(p, s.run.nightCategory) ? times(x, v) : x),
    },
  })),

  // ---------- posts that count again ----------
  friend('earlybird', 'The Early Bird', '🐦', '#ffd23f', 'common', null, 'earlybird', (v) => ({
    description: `Your first post each night counts its [see] ${v === 1 ? 'twice' : `${v + 1} times`}`,
    hooks: { seenRepeat: (_p, s) => (s.seenCount === 0 ? v : 0) },
  })),
  friend('hacker', 'The Hacker', '👨🏻‍💻', '#00c853', 'uncommon', null, 'hacker', (v) => ({
    description: `Posts ${R.hackerSlots[0]}–${R.hackerSlots[1]} of the night count their [see] ${v === 1 ? 'twice' : `${v + 1} times`}`,
    hooks: { seenRepeat: (p) => (slot(p) >= R.hackerSlots[0] && slot(p) <= R.hackerSlots[1] ? v : 0) },
  })),

  // ---------- counters that last the run ----------
  friend('stan', 'The Stan', '🌟', '#ffb000', 'common', null, 'stan', (v) => ({
    description: `[like]: [+${v}] for each post of its category you've liked this run`,
    hooks: { like: (x, p, s) => x + v * ((s.run?.counts.liked[p.type] ?? 0) + (s.night?.typeLiked[p.type] ?? 0)) },
  })),
  friend('witch', 'The Witch', '🧙🏻‍♀️', '#6a4c93', 'rare', null, 'witch', (v, run) => ({
    description: `[like]: [+${v}] for each item you've used this run${run ? ` (now ${run.counters.itemsUsed})` : ''}`,
    hooks: { like: (x, _p, s) => x + v * ((s.run?.counters.itemsUsed ?? 0) + (s.night?.itemsUsed ?? 0)) },
  })),
  friend('picky', 'The Picky One', '🙅🏻', '#ff7a3d', 'common', null, 'picky', (v, run) => ({
    description: `[like]: [+${v}] for each pack you closed without taking a card${run ? ` (now ${run.counters.packsSkipped})` : ''}`,
    hooks: { like: (x, _p, s) => x + v * (s.run?.counters.packsSkipped ?? 0) },
  })),
  friend('shopaholic', 'The Shopaholic', '🛍️', '#ff6fb5', 'uncommon', null, 'shopaholic', (v, run) => ({
    description: `[like]: [+${v}] for each shop refresh this run${run ? ` (now ${run.counters.refreshes})` : ''}`,
    hooks: { like: (x, _p, s) => x + v * (s.run?.counters.refreshes ?? 0) },
  })),
  friend('nostalgic', 'The Nostalgic', '📼', '#c08457', 'uncommon', null, 'nostalgic', (v, run) => ({
    description: `[see] and [like]: ×(1 + ${v} per night you skipped)${run ? ` (now [mult:${r2(1 + v * run.skipped)}])` : ''}`,
    hooks: { seen: (x, _p, s) => times(x, 1 + v * (s.run?.skipped ?? 0)), like: (x, _p, s) => times(x, 1 + v * (s.run?.skipped ?? 0)) },
  })),

  // ---------- mornings and the shop ----------
  friend('dreamer', 'The Dreamer', '💭', '#b8c0ff', 'common', null, 'dreamer', (v) => ({
    description: v >= 1 ? 'Open a pack in the shop: a random item' : `Open a pack in the shop: ${pct(v)} chance of a random item`,
    hooks: { packItemChance: v },
  })),
  friend('coach', 'The Coach', '🏋🏻', '#ff9f1c', 'uncommon', null, 'coach', () => ({
    description: 'Boost packs are free',
    hooks: { freeBoostPacks: true },
  })),
  friend('littlebro', 'Your little brother', '👦🏻', '#5ec8ff', 'legend', null, 'littlebro', () => ({
    description: 'Every morning he copies a random item in your bag',
    hooks: { morningCopyItem: true },
  })),

  // ---------- friends who leave ----------
  friend('situationship', 'The Situationship', '💔', '#e63946', 'common', null, 'situationship', (v) => ({
    description: `[like]: [+${v}]. After each like: ${chance(R.situationshipLeave)} chance they leave you`,
    hooks: {
      like: (x) => x + v,
      on: { like: (_e, st) => (st.rng() < R.situationshipLeave ? [{ kind: 'leave', friend: 'situationship' } as Action] : []) },
    },
  })),
  friend('ramen', 'The Ramen Guy', '🍜', '#f6bd60', 'uncommon', null, 'ramen', (v, run) => {
    const now = run?.friendState.ramen ? ramenMult(v, Math.max(0, run.counters.postsSeen - run.friendState.ramen.since)) : v;
    return {
      description: `[see]: [mult:${now}], ${R.ramenDecay} less for each post you see; leaves at ×1`,
      hooks: {
        seen: (x, _p, s) => times(x, ramenMult(v, postsWith('ramen', s))),
        leavesWhen: (st, r) => ramenMult(v, Math.max(0, r.counters.postsSeen - st.since)) <= 1,
      },
    };
  }),
  friend('partyanimal', 'The Party Animal', '🥂', '#ffd166', 'uncommon', null, 'partyanimal', (v) => {
    const on = (s: HookState) => (postsWith('partyanimal', s) < v ? R.partyMult - 1 : 0);
    return {
      description: `The next ${v} posts you see: [see] and [like] count ×${R.partyMult}, then he leaves`,
      hooks: { seenRepeat: (_p, s) => on(s), likeRepeat: (_p, s) => on(s), leavesWhen: (st, r) => r.counters.postsSeen - st.since >= v },
    };
  }),
  friend('rideordie', 'The Ride-or-Die', '💀', '#d9d9d9', 'uncommon', null, 'rideordie', () => ({
    description: `Miss the target with at least ${pct(R.bonesMinPct)} of it: you survive (the next night starts ${pct(R.bonesSleep)} sleepy), then they leave`,
    hooks: { survive: { minPct: R.bonesMinPct, sleepPct: R.bonesSleep } },
  })),
  friend('wrestler', 'The Wrestler', '🤼', '#2ec4b6', 'uncommon', null, 'wrestler', () => ({
    description: 'Unfriend him on a boss night: no boss tonight',
    hooks: { onUnfriend: { kind: 'bossOff' } },
  })),
  friend('ghost', 'The Ghost', '👻', '#cfd8dc', 'rare', null, 'ghost', (_v, run) => {
    const n = run?.friendState.ghost?.nights;
    return {
      description: `After ${R.ghostNights} nights with you, unfriend him: a random [rarity:rare] friend you don't have takes his place${n !== undefined ? ` (now ${n} ${n === 1 ? 'night' : 'nights'})` : ''}`,
      hooks: { onUnfriend: { kind: 'summon', afterNights: R.ghostNights, rarity: 'rare' } },
    };
  }),
];

export const FRIENDS: FriendDef[] = [...commons, ...special, ...moreFriends];
export const FRIEND_MAP = Object.fromEntries(FRIENDS.map((f) => [f.id, f])) as Record<string, FriendDef>;

/** The friend's number (balance → friendFx) */
export const friendValue = (id: string) => (FRIEND_MAP[id] ? roleValue(FRIEND_MAP[id].role) : 0);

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
