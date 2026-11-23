/**
 * Friends: the second "joker" set. You get them from Friend Request packs and shop offers
 * (no limit by default: balance friends.slots). Their effects are always on.
 * Descriptions use tokens rendered as chips: [type:x] [mult:x] [see] [like] [share] [+N] [rarity:x].
 *
 * The roster is generated from a few rules (numbers in balance.ts → friendFx, by role):
 *   common    per good category: Lurker ([see] +4), Fan ([like] +4), Spammer ([share] +4)
 *   uncommon  per category pair (same pairs everywhere, 4 pairs covering the 8 good categories: Wholesome Pets + Friends, Degen Memes + Crypto,
 *             Cozy Food + ASMR, Jetset Travel + Drama):
 *             Lurker / Fan / Spammer (+5 on either category, uncommon) and Addict / Superfan / Influencer (×2, rare)
 *   uncommon  The Plug (+1 like), The Group Chat (+1 share), The Hall Monitor (+1 report) every night
 *   rare      The Networker / Clout Chaser / Connector: [see] / [like] / [share]: +N 🧠 for each friend you have
 *   rare      The Zen One / The Premium One / The Therapist: Doom news / Ads / Your ex never show up
 *   uncommon  The Algorithm / The Hype Beast / The Reposter: [see] / [like] / [share] any post +10 (no category)
 *   legend    Your dad ([see] every post ×3; no category: you can't share with him)
 *   legend    Your mum (takes a share of any category, only its 🧠)
 * Legends are offered with balance → friends.rarityWeights.legend and priced / sold like a rare.
 * You can have each friend once: friends don't level up, so a friend you have is never offered again.
 * A share bonus "×2" doubles the 🧠 part of the share.
 */
import type { AppHooks } from './apps';
import { BASE, FriendFxId } from './balance';
import type { Action } from './events';
import { AppRarity, Post, RunInfo, ShareEffect, TypeId } from './types';
import { jokerFriends } from './friendsJoker';

/** What a friend does, by kind (its numbers live in balance.ts → friendFx[role]) */
export type FriendRole = FriendFxId | 'mum';

export interface FriendDef {
  id: string;
  avatar: string;
  color: string;
  title: string;
  /** 'legend': your mum (starter) and your dad (offered with rare odds / prices) */
  rarity: AppRarity | 'legend';
  /** Their main category; null = no category (your dad): you can't share with him and category effects never touch him */
  type: TypeId | null;
  /** Categories you can share with them (one post per night): `type`, plus the second one for pair friends; none for your dad */
  types: TypeId[];
  role: FriendRole;
  /** Effect at level 1 (see `at` for other levels) */
  description: string;
  hooks: AppHooks;
  /** Effect; `run` = the run tonight (friends you have, category of the night…) for the friends that read it */
  at: (run?: RunInfo) => { description: string; hooks: AppHooks };
  /** Takes a share of any category (not just `type`) */
  anyCategory?: boolean;
  /** Every run starts with them; never offered, can't be removed */
  starter?: boolean;
}

const r2 = (v: number) => Math.round(v * 100) / 100;
const pos = (v: number, f: (x: number) => number) => (v > 0 ? f(v) : v);
/** A role's number (balance → friendFx) */
export const roleValue = (role: FriendRole) => r2(BASE.friendFx[role as keyof typeof BASE.friendFx] ?? 0);

/** The 🧠 a share gives (its 🧠 part, both bonuses) */
const shareBrainsOf = (e: ShareEffect | null | undefined): number =>
  !e ? 0 : (e.kind === 'dopamine' ? e.amount : e.kind === 'next' || e.kind === 'combo' ? e.brains ?? 0 : 0) + shareBrainsOf(e.also);

type Value = 'see' | 'like' | 'share';
const chips = (types: TypeId[]) => types.map((t) => `[type:${t}]`).join(' ');

/** "+N 🧠" on posts of these categories, when seen / liked / shared */
function addOn(value: Value, types: TypeId[], v: number): { description: string; hooks: AppHooks } {
  const has = (p: Post) => types.includes(p.type);
  const description = `[${value}] ${chips(types)}: [+${v}]`;
  if (value === 'see') return { description, hooks: { seen: (x, p) => (has(p) ? x + v : x) } };
  if (value === 'like') return { description, hooks: { like: (x, p) => (has(p) ? x + v : x) } };
  return { description, hooks: { on: { share: (e) => (has(e.post) ? [{ kind: 'dopamine', amount: v } as Action] : []) } } };
}

/** "×N" on posts of these categories (positive values only); on a share it multiplies the share's 🧠 */
function multOn(value: Value, types: TypeId[], v: number): { description: string; hooks: AppHooks } {
  const has = (p: Post) => types.includes(p.type);
  const description = `[${value}] ${chips(types)}: [mult:${v}]`;
  if (value === 'see') return { description, hooks: { seen: (x, p) => (has(p) ? pos(x, (y) => Math.round(y * v)) : x) } };
  if (value === 'like') return { description, hooks: { like: (x, p) => (has(p) ? pos(x, (y) => Math.round(y * v)) : x) } };
  return {
    description,
    hooks: {
      on: {
        share: (e) => {
          const extra = Math.round(shareBrainsOf(e.post.share) * (v - 1));
          return has(e.post) && extra > 0 ? [{ kind: 'dopamine', amount: extra } as Action] : [];
        },
      },
    },
  };
}

// ---------- the roster ----------
const GOOD: TypeId[] = ['pets', 'memes', 'food', 'travel', 'friends', 'drama', 'crypto', 'asmr'];
/** what the commons of a category are called: "The Pet Lurker" */
const NOUN: Record<string, string> = { pets: 'Pet', memes: 'Meme', food: 'Foodie', travel: 'Travel', friends: 'Bestie', drama: 'Drama', crypto: 'Crypto', asmr: 'ASMR' };
const COLOR: Record<string, string> = { pets: '#ff9a5a', memes: '#a18cd1', food: '#f9d423', travel: '#4facfe', friends: '#ff7eb6', drama: '#9b23ea', crypto: '#3ddc84', asmr: '#5ec8ff' };
/** 4 category pairs that make sense together and cover the 8 good categories once each; every pair friend uses the same pair */
export const PAIRS: { id: string; name: string; types: [TypeId, TypeId]; color: string }[] = [
  { id: 'wholesome', name: 'Wholesome', types: ['pets', 'friends'], color: '#7ee081' },
  { id: 'degen', name: 'Degen', types: ['memes', 'crypto'], color: '#c6ff4d' },
  { id: 'cozy', name: 'Cozy', types: ['food', 'asmr'], color: '#ffb38a' },
  { id: 'jetset', name: 'Jetset', types: ['travel', 'drama'], color: '#ff4dd2' },
];
/** A good category's partner in its pair (Pets ↔ Friends, Memes ↔ Crypto, Food ↔ ASMR, Travel ↔ Drama); itself if it has none */
export const pairPartner = (t: TypeId): TypeId => {
  const p = PAIRS.find((x) => x.types.includes(t));
  return p ? (p.types[0] === t ? p.types[1] : p.types[0]) : t;
};
const VALUE_ROLE: Record<Value, { add: string; mult: string; avatar: string; multAvatar: string }> = {
  see: { add: 'Lurker', mult: 'Addict', avatar: '🧐', multAvatar: '😵‍💫' },
  like: { add: 'Fan', mult: 'Superfan', avatar: '😍', multAvatar: '🤩' },
  share: { add: 'Spammer', mult: 'Influencer', avatar: '🤳', multAvatar: '💁' },
};
const VALUES: Value[] = ['see', 'like', 'share'];

const friend = (
  id: string,
  title: string,
  avatar: string,
  color: string,
  rarity: FriendDef['rarity'],
  type: TypeId | null,
  role: FriendRole,
  effect: (v: number, run?: RunInfo) => { description: string; hooks: AppHooks },
  extra: Partial<FriendDef> = {},
): FriendDef => {
  const at = (run?: RunInfo) => effect(roleValue(role), run);
  return { id, title, avatar, color, rarity, type, types: type ? [type] : [], role, at, description: at().description, hooks: at().hooks, ...extra };
};

/** Your mum: a legend you can find in packs and the shop. She takes a share of any post, and does nothing else. */
export const MUM_ID = 'mum';
const MUM_TEXT = 'You can share any post with her, but only its 🧠 counts: no combos or chains.';
const mum = friend(MUM_ID, 'Your mum', '👩🏼‍🦳', '#ff9ec4', 'legend', 'friends', 'mum', () => ({ description: MUM_TEXT, hooks: {} }), { anyCategory: true });
/** Friends every run starts with (none: your mum used to be one, now she's a legend you find) */
export const STARTER_FRIENDS: string[] = [];

const commons = GOOD.flatMap((t) =>
  VALUES.map((v) => friend(`${t}-${v}`, `The ${NOUN[t]} ${VALUE_ROLE[v].add}`, VALUE_ROLE[v].avatar, COLOR[t], 'common', t, 'catAdd', (n) => addOn(v, [t], n))),
);
const pairFriends = PAIRS.flatMap((p) => [
  ...VALUES.map((v) => friend(`${p.id}-${v}`, `The ${p.name} ${VALUE_ROLE[v].add}`, VALUE_ROLE[v].avatar, p.color, 'uncommon', p.types[0], 'pairAdd', (n) => addOn(v, p.types, n), { types: [...p.types] })),
  ...VALUES.map((v) => friend(`${p.id}-${v}x`, `The ${p.name} ${VALUE_ROLE[v].mult}`, VALUE_ROLE[v].multAvatar, p.color, 'rare', p.types[0], 'pairMult', (n) => multOn(v, p.types, n), { types: [...p.types] })),
]);
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
/** "[lighthouse] Reveal 5 more upcoming posts" */
const revealText = (n: number) => `[icon:lighthouse] Reveal ${n} more upcoming ${n === 1 ? 'post' : 'posts'}`;
const special: FriendDef[] = [
  friend('plug', 'The Plug', '💁🏻‍♀️', '#ffd23f', 'uncommon', null, 'charge', (n) => ({ description: `+${n} [icon:heart] every night`, hooks: { extraLikes: n } })),
  friend('groupchat', 'The Group Chat', '🧑‍🤝‍🧑', '#00c2ff', 'uncommon', null, 'charge', (n) => ({ description: `+${n} [icon:share] every night`, hooks: { extraShares: n } })),
  friend('hallmonitor', 'The Hall Monitor', '👮🏽', '#5f72bd', 'uncommon', null, 'charge', (n) => ({ description: `+${n} [icon:flag] every night`, hooks: { extraReports: n } })),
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
  friend('connector', 'The Connector', '🫶', '#ff6b9a', 'rare', null, 'perFriend', (n, run) => ({
    description: `[share]: [+${n}] for each friend you have${run ? ` (now ${plural(run.friends, 'friend')})` : ''}`,
    hooks: { on: { share: (_e, st) => { const v = n * (st.run?.friends ?? run?.friends ?? 0); return v > 0 ? [{ kind: 'dopamine', amount: v } as Action] : []; } } },
  })),
  friend('zen', 'The Zen One', '🧘🏻‍♂️', '#5ec8ff', 'rare', null, 'remove', () => ({ description: '[type:news] never shows up again', hooks: { typeWeight: (t) => (t === 'news' ? 0 : 1) } })),
  friend('premium', 'The Premium One', '🧑🏻‍💼', '#ffcc33', 'rare', null, 'remove', () => ({ description: '[type:ads] never show up again', hooks: { typeWeight: (t) => (t === 'ads' ? 0 : 1) } })),
  friend('therapist', 'The Therapist', '🧑🏾‍⚕️', '#7ee081', 'rare', null, 'remove', () => ({ description: '[type:ex] never shows up again', hooks: { typeWeight: (t) => (t === 'ex' ? 0 : 1) } })),
  // the "any post" set: +N on every post, like or share (no category)
  // reveal: more of the upcoming posts show in the strip under the post (you see them coming; they aren't seen yet)
  friend('snoop', 'The Snoop', '🕵🏻', '#8d99ae', 'common', null, 'foresee', (n) => ({ description: revealText(n), hooks: { foresee: n } })),
  friend('insider', 'The Insider', '🤫', '#6c63ff', 'uncommon', null, 'foreseeBig', (n) => ({ description: revealText(n), hooks: { foresee: n } })),
  friend('oracle', 'The Oracle', '🔮', '#9d4edd', 'rare', null, 'foreseeRare', (n) => ({ description: revealText(n), hooks: { foresee: n } })),
  friend('grandpa', 'Your grandpa', '👴🏻', '#c9ada7', 'legend', null, 'foreseeLegend', (n) => ({ description: `${revealText(n)}: he's seen it all before`, hooks: { foresee: n } })),
  friend('algorithm', 'The Algorithm', '🤖', '#7c5cff', 'uncommon', null, 'anyAdd', (n) => ({ description: `[see]: [+${n}]`, hooks: { seen: (x) => x + n } })),
  friend('hypebeast', 'The Hype Beast', '🥳', '#ff4d6d', 'uncommon', null, 'anyAdd', (n) => ({ description: `[like]: [+${n}]`, hooks: { like: (x) => x + n } })),
  friend('reposter', 'The Reposter', '🔁', '#00c2ff', 'uncommon', null, 'anyAdd', (n) => ({
    description: `[share]: [+${n}]`,
    hooks: { on: { share: () => [{ kind: 'dopamine', amount: n } as Action] } },
  })),
  // a legend you can find in packs and the shop: no category (you can't share with him)
  friend('dad', 'Your dad', '👨🏼‍🦳', '#7fb2ff', 'legend', null, 'anyMult', (n) => ({
    description: `[see] [all]: [mult:${n}]`,
    hooks: { seen: (x) => pos(x, (y) => Math.round(y * n)) },
  })),
];

export const FRIENDS: FriendDef[] = [mum, ...commons, ...pairFriends, ...special, ...jokerFriends(friend)];
export const FRIEND_MAP = Object.fromEntries(FRIENDS.map((f) => [f.id, f])) as Record<string, FriendDef>;

/** The friend's number (balance → friendFx) */
export const friendValue = (id: string) => (FRIEND_MAP[id] ? roleValue(FRIEND_MAP[id].role) : 0);

/** Can this friend take a share of a post of this category? */
export const takesShareOf = (id: string, type: TypeId) => !!FRIEND_MAP[id] && (FRIEND_MAP[id].anyCategory || FRIEND_MAP[id].types.includes(type));

/** What the friend does (with `run`: tonight's numbers, e.g. the category of the night). Their category, which decides what you can share with them, is implicit. */
export const friendText = (f: FriendDef, run?: RunInfo) => f.at(run).description;

/** Uncommon, rare and legend friends among these (some friends count them) */
export const fancyCount = (ids: string[]) => ids.filter((id) => FRIEND_MAP[id] && FRIEND_MAP[id].rarity !== 'common').length;

/** A friend who left tonight (night.left) stops working: their hooks pass values through and their handlers do nothing. */
function guarded(id: string, h: AppHooks): AppHooks {
  const gone = (n?: { left?: string[] }) => !!n?.left?.includes(id);
  const out: AppHooks = { ...h, friendId: id };
  if (h.seen) out.seen = (v, p, s) => (gone(s.night) ? v : h.seen!(v, p, s));
  if (h.like) out.like = (v, p, s) => (gone(s.night) ? v : h.like!(v, p, s));
  if (h.seenRepeat) out.seenRepeat = (p, s) => (gone(s.night) ? 0 : h.seenRepeat!(p, s));
  if (h.likeRepeat) out.likeRepeat = (p, s) => (gone(s.night) ? 0 : h.likeRepeat!(p, s));
  if (h.endBrains) out.endBrains = (n, run) => (gone(n) ? 0 : h.endBrains!(n, run));
  if (h.on) out.on = Object.fromEntries(Object.entries(h.on).map(([k, fn]) => [k, (e: never, st: { night: { left?: string[] } }) => (gone(st.night) ? [] : (fn as (a: never, b: never) => unknown)(e, st as never))])) as AppHooks['on'];
  return out;
}

/** Hooks of your friends; `run` lets friends read the run (friends you have, category of the night…). */
export const friendHooks = (ids: string[], run?: RunInfo): AppHooks[] => {
  const known = ids.filter((id) => FRIEND_MAP[id]);
  // left to right, in your order (the friends bar): a +N after a ×N isn't multiplied, so the order matters
  return known.map((id) => {
    const f = FRIEND_MAP[id];
    return { ...guarded(id, f.at(run).hooks), label: `${f.avatar} ${f.title}` };
  });
};
