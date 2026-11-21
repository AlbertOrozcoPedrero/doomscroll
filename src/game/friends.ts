/**
 * Friends: the second "joker" set. You get them from Friend Request packs and shop offers
 * (no limit by default: balance friends.slots). Their effects are always on.
 * Descriptions use tokens rendered as chips: [type:x] [mult:x] [see] [like] [share] [+N] [rarity:x].
 *
 * The roster is generated from a few rules (numbers in balance.ts → friendFx, by role):
 *   common    per good category: Lurker ([see] +4), Fan ([like] +4), Spammer ([share] +4)
 *   uncommon  per category pair (same pairs everywhere, e.g. Wholesome = Pets + Friends):
 *             Lurker / Fan / Spammer (+5 on either category) and Addict / Superfan / Influencer (×2)
 *   uncommon  The Plug (+1 like), The Group Chat (+1 share), The Hall Monitor (+1 report) every night
 *   uncommon  The Networker / Clout Chaser / Connector: [see] / [like] / [share]: +1 🧠 for each
 *             uncommon, rare or legend friend you have
 *   rare      The Zen One / The Premium One / The Therapist: Doom news / Ads / Your ex never show up
 *   rare      The Algorithm ([see] every post +5); The Main Character / The Terminally Online
 *             ([see] ×5 on 4 of the 8 good categories each, ASMR not included)
 *   legend    Your mum (every run starts with her)
 * A share bonus "×2" doubles the 🧠 part of the share.
 */
import type { AppHooks } from './apps';
import { BASE } from './balance';
import type { Action } from './events';
import { AppRarity, Post, ShareEffect, TypeId } from './types';

/** What a friend does, by kind (its numbers live in balance.ts → friendFx[role]) */
export type FriendRole = 'catAdd' | 'pairAdd' | 'pairMult' | 'charge' | 'perFancy' | 'anyAdd' | 'anyMult' | 'remove' | 'mum';

export interface FriendDef {
  id: string;
  avatar: string;
  color: string;
  title: string;
  /** 'legend' is only for starter friends (never offered) */
  rarity: AppRarity | 'legend';
  /** Their main category */
  type: TypeId;
  /** Categories you can share with them (one post per night): `type`, plus the second one for pair friends */
  types: TypeId[];
  role: FriendRole;
  /** Effect at level 1 (see `at` for other levels) */
  description: string;
  hooks: AppHooks;
  /** Effect at a level; `fancy` = how many uncommon / rare / legend friends you have (for the friends that count them) */
  at: (level?: number, fancy?: number) => { description: string; hooks: AppHooks };
  /** Takes a share of any category (not just `type`) */
  anyCategory?: boolean;
  /** Every run starts with them; never offered, can't be removed, doesn't level */
  starter?: boolean;
}

const r2 = (v: number) => Math.round(v * 100) / 100;
const pos = (v: number, f: (x: number) => number) => (v > 0 ? f(v) : v);
/** A role's value at a level: base + perLevel × (L − 1) */
export const roleValue = (role: FriendRole, level = 1) => {
  const fx = BASE.friendFx[role as keyof typeof BASE.friendFx];
  return fx ? r2(fx.base + fx.perLevel * (Math.max(1, level) - 1)) : 0;
};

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
const GOOD: TypeId[] = ['pets', 'memes', 'food', 'travel', 'fitness', 'friends', 'drama', 'crypto', 'asmr'];
/** what the commons of a category are called: "The Gym Lurker" */
const NOUN: Record<string, string> = { pets: 'Pet', memes: 'Meme', food: 'Foodie', travel: 'Travel', fitness: 'Gym', friends: 'Bestie', drama: 'Drama', crypto: 'Crypto', asmr: 'ASMR' };
const COLOR: Record<string, string> = { pets: '#ff9a5a', memes: '#a18cd1', food: '#f9d423', travel: '#4facfe', fitness: '#ff0844', friends: '#ff7eb6', drama: '#9b23ea', crypto: '#3ddc84', asmr: '#5ec8ff' };
/** category pairs that make sense together; every pair friend uses the same pair */
export const PAIRS: { id: string; name: string; types: [TypeId, TypeId]; color: string }[] = [
  { id: 'wholesome', name: 'Wholesome', types: ['pets', 'friends'], color: '#7ee081' },
  { id: 'degen', name: 'Degen', types: ['memes', 'crypto'], color: '#c6ff4d' },
  { id: 'outdoorsy', name: 'Outdoorsy', types: ['travel', 'fitness'], color: '#00c2a8' },
  { id: 'cozy', name: 'Cozy', types: ['food', 'asmr'], color: '#ffb38a' },
  { id: 'messy', name: 'Messy', types: ['drama', 'friends'], color: '#ff4dd2' },
];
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
  type: TypeId,
  role: FriendRole,
  effect: (v: number, fancy: number) => { description: string; hooks: AppHooks },
  extra: Partial<FriendDef> = {},
): FriendDef => {
  const at = (level = 1, fancy = 0) => effect(roleValue(role, level), fancy);
  return { id, title, avatar, color, rarity, type, types: [type], role, at, description: at(1).description, hooks: at(1).hooks, ...extra };
};

/** Your mum: every run starts with her. She takes a share of any post, and does nothing else. */
export const MUM_ID = 'mum';
const MUM_TEXT = 'You can share any post with her, but only its 🧠 counts: no combos or chains.';
const mum = friend(MUM_ID, 'Your mum', '👩🏼‍🦳', '#ff9ec4', 'legend', 'friends', 'mum', () => ({ description: MUM_TEXT, hooks: {} }), { anyCategory: true, starter: true });
/** Friends every run starts with */
export const STARTER_FRIENDS = [MUM_ID];

const commons = GOOD.flatMap((t) =>
  VALUES.map((v) => friend(`${t}-${v}`, `The ${NOUN[t]} ${VALUE_ROLE[v].add}`, VALUE_ROLE[v].avatar, COLOR[t], 'common', t, 'catAdd', (n) => addOn(v, [t], n))),
);
const pairFriends = PAIRS.flatMap((p) => [
  ...VALUES.map((v) => friend(`${p.id}-${v}`, `The ${p.name} ${VALUE_ROLE[v].add}`, VALUE_ROLE[v].avatar, p.color, 'uncommon', p.types[0], 'pairAdd', (n) => addOn(v, p.types, n), { types: [...p.types] })),
  ...VALUES.map((v) => friend(`${p.id}-${v}x`, `The ${p.name} ${VALUE_ROLE[v].mult}`, VALUE_ROLE[v].multAvatar, p.color, 'uncommon', p.types[0], 'pairMult', (n) => multOn(v, p.types, n), { types: [...p.types] })),
]);
/** A rare friend: [see] on 4 categories ×N */
const multFour = (id: string, title: string, avatar: string, color: string, types: TypeId[]) =>
  friend(id, title, avatar, color, 'rare', types[0], 'anyMult', (n) => ({
    description: `[see] ${chips(types)}: [mult:${n}]`,
    hooks: { seen: (x, p) => (types.includes(p.type) ? pos(x, (y) => Math.round(y * n)) : x) },
  }));
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
const special: FriendDef[] = [
  friend('plug', 'The Plug', '💁🏻‍♀️', '#ffd23f', 'uncommon', 'ex', 'charge', (n) => ({ description: `+${n} [icon:heart] every night`, hooks: { extraLikes: n } })),
  friend('groupchat', 'The Group Chat', '🧑‍🤝‍🧑', '#00c2ff', 'uncommon', 'friends', 'charge', (n) => ({ description: `+${n} [icon:share] every night`, hooks: { extraShares: n } })),
  friend('hallmonitor', 'The Hall Monitor', '👮🏽', '#5f72bd', 'uncommon', 'news', 'charge', (n) => ({ description: `+${n} [icon:flag] every night`, hooks: { extraReports: n } })),
  // they count your uncommon, rare and legend friends (your mum and themselves included)
  friend('networker', 'The Networker', '🤝', '#ffcc33', 'uncommon', 'travel', 'perFancy', (n, fancy) => ({
    description: `[see]: [+${n}] for each [rarity:uncommon], [rarity:rare] or [rarity:legend] friend${fancy ? ` (now ${plural(fancy, 'friend')})` : ''}`,
    hooks: { seen: (x) => x + n * fancy },
  })),
  friend('cloutchaser', 'The Clout Chaser', '😎', '#ff7a3d', 'uncommon', 'drama', 'perFancy', (n, fancy) => ({
    description: `[like]: [+${n}] for each [rarity:uncommon], [rarity:rare] or [rarity:legend] friend${fancy ? ` (now ${plural(fancy, 'friend')})` : ''}`,
    hooks: { like: (x) => x + n * fancy },
  })),
  friend('connector', 'The Connector', '🫶', '#ff6b9a', 'uncommon', 'friends', 'perFancy', (n, fancy) => ({
    description: `[share]: [+${n}] for each [rarity:uncommon], [rarity:rare] or [rarity:legend] friend${fancy ? ` (now ${plural(fancy, 'friend')})` : ''}`,
    hooks: { on: { share: () => (n * fancy > 0 ? [{ kind: 'dopamine', amount: n * fancy } as Action] : []) } },
  })),
  friend('zen', 'The Zen One', '🧘🏻‍♂️', '#5ec8ff', 'rare', 'asmr', 'remove', () => ({ description: '[type:news] never shows up again', hooks: { typeWeight: (t) => (t === 'news' ? 0 : 1) } })),
  friend('premium', 'The Premium One', '🧑🏻‍💼', '#ffcc33', 'rare', 'crypto', 'remove', () => ({ description: '[type:ads] never show up again', hooks: { typeWeight: (t) => (t === 'ads' ? 0 : 1) } })),
  friend('therapist', 'The Therapist', '🧑🏾‍⚕️', '#7ee081', 'rare', 'friends', 'remove', () => ({ description: '[type:ex] never shows up again', hooks: { typeWeight: (t) => (t === 'ex' ? 0 : 1) } })),
  friend('algorithm', 'The Algorithm', '🤖', '#7c5cff', 'rare', 'memes', 'anyAdd', (n) => ({ description: `[see]: [+${n}]`, hooks: { seen: (x) => x + n } })),
  // two rares split the 8 good categories (not ASMR): [see] ×5 on 4 each
  multFour('maincharacter', 'The Main Character', '🌟', '#ff3d7f', ['drama', 'friends', 'travel', 'fitness']),
  multFour('terminallyonline', 'The Terminally Online', '🫠', '#7c5cff', ['memes', 'crypto', 'pets', 'food']),
];

export const FRIENDS: FriendDef[] = [mum, ...commons, ...pairFriends, ...special];
export const FRIEND_MAP = Object.fromEntries(FRIENDS.map((f) => [f.id, f])) as Record<string, FriendDef>;

/** Highest level this friend can reach (1 if its role doesn't scale) */
export const friendMaxLevel = (id: string) => {
  const f = FRIEND_MAP[id];
  const fx = f && BASE.friendFx[f.role as keyof typeof BASE.friendFx];
  return fx?.perLevel ? BASE.friends.maxLevel : 1;
};
/** The friend's value at a level */
export const friendValue = (id: string, level = 1) => (FRIEND_MAP[id] ? roleValue(FRIEND_MAP[id].role, level) : 0);

/** Can this friend take a share of a post of this category? */
export const takesShareOf = (id: string, type: TypeId) => !!FRIEND_MAP[id] && (FRIEND_MAP[id].anyCategory || FRIEND_MAP[id].types.includes(type));

/** What the friend does at a level. (Their category, which decides what you can share with them, is implicit.) */
export const friendText = (f: FriendDef, level = 1) => f.at(level).description;

/** Uncommon, rare and legend friends among these (some friends count them) */
export const fancyCount = (ids: string[]) => ids.filter((id) => FRIEND_MAP[id] && FRIEND_MAP[id].rarity !== 'common').length;

/** Hooks of your friends at their levels (`levels[id]`, default 1). */
export const friendHooks = (ids: string[], levels: Record<string, number> = {}): AppHooks[] => {
  const fancy = fancyCount(ids);
  return ids
    .filter((id) => FRIEND_MAP[id])
    .map((id) => {
      const f = FRIEND_MAP[id];
      const lvl = levels[id] ?? 1;
      return { ...f.at(lvl, fancy).hooks, label: `${f.avatar} ${f.title}${lvl > 1 ? ` Lv ${lvl}` : ''}` };
    });
};
