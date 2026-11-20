/**
 * Friends: the second "joker" set. You get them from Friend Request packs in the shop
 * (no limit by default: balance friends.slots). Their effects are always on.
 * Descriptions use tokens rendered as chips: [type:x] [kind:x] [mult:x] [see] [like] [+N].
 */
import type { AppHooks } from './apps';
import { BASE } from './balance';
import { AppRarity, TypeId } from './types';
import { randomItemKey } from './items';

export interface FriendDef {
  id: string;
  avatar: string;
  color: string;
  title: string;
  /** 'legend' is only for starter friends (never offered) */
  rarity: AppRarity | 'legend';
  /** Their category: you can share one post of it with them per night */
  type: TypeId;
  /** Effect at level 1 (see `at` for other levels) */
  description: string;
  hooks: AppHooks;
  /** Effect at a level */
  at: (level?: number) => { description: string; hooks: AppHooks };
  /** Takes a share of any category (not just `type`) */
  anyCategory?: boolean;
  /** Every run starts with them; never offered, can't be removed, doesn't level */
  starter?: boolean;
}

const pos = (v: number, f: (x: number) => number) => (v > 0 ? f(v) : v);
// Effect sizes live in balance.ts → friendFx: { base, perLevel }. A friend's value at level L is
// base + perLevel × (L − 1); each extra copy you get adds a level (up to friends.maxLevel).
const pct = (v: number) => `${Math.round(v * 100)}%`;
const r2 = (v: number) => Math.round(v * 100) / 100;
/** The friend's value at a level */
export const friendValue = (id: FriendId, level = 1) => {
  const fx = BASE.friendFx[id];
  return r2(fx.base + fx.perLevel * (Math.max(1, level) - 1));
};
/** Highest level this friend can reach (1 if it doesn't scale) */
export const friendMaxLevel = (id: string) => (BASE.friendFx[id as FriendId]?.perLevel ? BASE.friends.maxLevel : 1);

type FriendId = keyof typeof BASE.friendFx;
type Effect = (v: number) => { description: string; hooks: AppHooks };

const EFFECTS: Record<FriendId, Effect> = {
  marta: (v) => ({ description: `[like] [+${v}]`, hooks: { like: (x) => x + v } }),
  laia: (v) => ({ description: `[see] [type:food] [+${v}]`, hooks: { seen: (x, p) => (p.type === 'food' ? x + v : x) } }),
  nuria: (v) => ({ description: `[see] [type:memes] [+${v}]`, hooks: { seen: (x, p) => (p.type === 'memes' ? x + v : x) } }),
  ona: (v) => ({ description: `[like] [type:travel] [mult:${v}]`, hooks: { like: (x, p) => (p.type === 'travel' ? pos(x, (y) => Math.round(y * v)) : x) } }),
  carla: (v) => ({ description: `[see] [type:pets] or [type:friends] [+${v}]`, hooks: { seen: (x, p) => (p.type === 'pets' || p.type === 'friends' ? x + v : x) } }),
  jordi: (v) => ({ description: `[see] [type:fitness] [mult:${v}]`, hooks: { seen: (x, p) => (p.type === 'fitness' ? pos(x, (y) => Math.round(y * v)) : x) } }),
  pablo: (v) => ({ description: `Sleepiness per post −${pct(v)}`, hooks: { sleepMult: 1 - v } }),
  alex: (v) => ({ description: `Swipes use ${pct(v)} less battery`, hooks: { batteryMult: 1 - v } }),
  sergi: (v) => ({ description: `[see] [type:drama] [mult:${v}]`, hooks: { seen: (x, p) => (p.type === 'drama' ? pos(x, (y) => Math.round(y * v)) : x) } }),
  lucia: (v) => ({ description: `+${v} [icon:heart] every night`, hooks: { extraLikes: v } }),
  marc: () => ({ description: '[type:news] never shows up again', hooks: { typeWeight: (t) => (t === 'news' ? 0 : 1) } }),
  nil: (v) => ({ description: v === 1 ? 'Your first shop refresh every morning is free' : `Your first ${v} shop refreshes every morning are free`, hooks: { freeRefreshes: v } }),
  bea: (v) => ({ description: `[see] first post of each category tonight [+${v}]`, hooks: { seen: (x, _p, s) => (s.firstOfType ? x + v : x) } }),
  zoe: (v) => ({ description: `Good posts have a ${pct(v)} chance of a linked effect on [see]`, hooks: { seenComboChance: v } }),
  iker: (v) => ({ description: `Mult combos get [mult:+${v}]`, hooks: { comboBonus: v } }),
  max: (v) => ({ description: `Every share [+${v}]`, hooks: { on: { share: () => [{ kind: 'dopamine', amount: v }] } } }),
  eva: (v) => ({ description: `Every item you use [+${v}]`, hooks: { on: { item: () => [{ kind: 'dopamine', amount: v }] } } }),
  leo: (v) => ({ description: `Likes carry an extra ${pct(v)} more often (less sleepiness, next post, item, pack)`, hooks: { likeBonusChance: v } }),
  ana: (v) => ({
    description: `Every ${v} posts you see: a random item`,
    hooks: { on: { seen: (_e, s) => (s.night.seenCount > 0 && s.night.seenCount % v === 0 ? [{ kind: 'item', key: randomItemKey(s.rng) }] : []) } },
  }),
};

const def = (id: FriendId, type: TypeId, avatar: string, color: string, title: string, rarity: AppRarity): FriendDef => {
  const at = (level = 1) => EFFECTS[id](friendValue(id, level));
  return { id, type, avatar, color, title, rarity, at, description: at(1).description, hooks: at(1).hooks };
};

/** Your mum: every run starts with her. She takes a share of any post, and does nothing else. */
export const MUM_ID = 'mum';
const MUM_EFFECT = { description: 'You can share any post with her, but only its 🧠 counts: no combos or chains.', hooks: {} as AppHooks };
const mum: FriendDef = {
  id: MUM_ID, type: 'friends', avatar: '👩🏼‍🦳', color: '#ff9ec4', title: 'Your mum', rarity: 'legend',
  anyCategory: true, starter: true, at: () => MUM_EFFECT, description: MUM_EFFECT.description, hooks: MUM_EFFECT.hooks,
};
/** Friends every run starts with */
export const STARTER_FRIENDS = [MUM_ID];
/** Can this friend take a share of a post of this category? */
export const takesShareOf = (id: string, type: TypeId) => !!FRIEND_MAP[id] && (FRIEND_MAP[id].anyCategory || FRIEND_MAP[id].type === type);

export const FRIENDS: FriendDef[] = [
  mum,
  def('marta', 'friends', '👩🏻', '#ff7eb6', 'The Hype Friend', 'common'),
  def('laia', 'food', '👩🏽‍🍳', '#f9d423', 'The Foodie', 'common'),
  def('nuria', 'memes', '👩🏼‍🎤', '#a18cd1', 'The Meme Dealer', 'common'),
  def('ona', 'travel', '🧑🏽‍🦱', '#4facfe', 'The Traveler', 'common'),
  def('carla', 'pets', '👱🏻‍♀️', '#7ee081', 'The Wholesome One', 'common'),
  def('jordi', 'fitness', '🧔🏻', '#ff0844', 'The Gym Buddy', 'uncommon'),
  def('pablo', 'news', '🦉', '#3a3f8f', 'The Night Owl', 'uncommon'),
  def('alex', 'crypto', '🧑🏻‍💻', '#3ddc84', 'The Tech Guy', 'uncommon'),
  def('sergi', 'drama', '🕵🏻‍♂️', '#9b23ea', 'The Gossip', 'uncommon'),
  def('lucia', 'ex', '💁🏻‍♀️', '#ffd23f', 'The Plug', 'uncommon'),
  def('marc', 'asmr', '🧘🏻‍♂️', '#5ec8ff', 'The Zen One', 'rare'),
  def('nil', 'crypto', '🧑🏻‍💼', '#7c5cff', 'The Bargain Hunter', 'uncommon'),
  def('bea', 'travel', '🧑🏽‍🎨', '#00c2a8', 'The Variety Seeker', 'common'),
  def('zoe', 'friends', '🧑🏻‍🎤', '#00c2ff', 'The Trendsetter', 'rare'),
  def('iker', 'memes', '🧒🏻', '#ff7a3d', 'The Combo Kid', 'rare'),
  def('max', 'drama', '🤳🏼', '#ff4dd2', 'The Influencer', 'uncommon'),
  def('eva', 'food', '🧑🏼‍🔧', '#f7971e', 'The Hoarder', 'common'),
  def('leo', 'pets', '🧑🏾‍🎄', '#3ddc84', 'The Gift Giver', 'uncommon'),
  def('ana', 'travel', '🧑🏻‍🎒', '#4facfe', 'The Collector', 'rare'),
];

/** What the friend does at a level. (Their category, which decides what you can share with them, is implicit.) */
export const friendText = (f: FriendDef, level = 1) => f.at(level).description;

export const FRIEND_MAP = Object.fromEntries(FRIENDS.map((f) => [f.id, f])) as Record<string, FriendDef>;

/** Hooks of your friends at their levels (`levels[id]`, default 1). */
export const friendHooks = (ids: string[], levels: Record<string, number> = {}): AppHooks[] =>
  ids
    .filter((id) => FRIEND_MAP[id])
    .map((id) => {
      const f = FRIEND_MAP[id];
      const lvl = levels[id] ?? 1;
      return { ...f.at(lvl).hooks, label: `${f.avatar} ${f.title}${lvl > 1 ? ` Lv ${lvl}` : ''}` };
    });
