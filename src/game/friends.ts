/**
 * Friends: the second "joker" set. You get them from Friend Request packs in the shop
 * (no limit by default: balance friends.slots). Their perks are always on.
 * Descriptions use tokens rendered as chips: [type:x] [tag:x] [kind:x] [mult:x] [see] [like] [+N].
 */
import type { AppHooks } from './apps';
import { BASE } from './balance';
import { AppRarity, TypeId } from './types';

export interface FriendDef {
  id: string;
  avatar: string;
  color: string;
  title: string;
  rarity: AppRarity;
  /** Their category: you can share one post of it with them per night */
  type: TypeId;
  description: string;
  hooks: AppHooks;
}

const pos = (v: number, f: (x: number) => number) => (v > 0 ? f(v) : v);
// Effect sizes live in balance.ts → friendFx (descriptions are built from them).
const F = BASE.friendFx;
const pct = (v: number) => `${Math.round(v * 100)}%`;

export const FRIENDS: FriendDef[] = [
  { id: 'marta', type: 'friends', avatar: '👩🏻', color: '#ff7eb6', title: 'The Hype Friend', rarity: 'common', description: `[like]: [+${F.marta}]`, hooks: { like: (v) => v + F.marta } },
  { id: 'laia', type: 'food', avatar: '👩🏽‍🍳', color: '#f9d423', title: 'The Foodie', rarity: 'common', description: `[+${F.laia}] on [type:food] posts`, hooks: { seen: (v, p) => (p.type === 'food' ? v + F.laia : v) } },
  { id: 'nuria', type: 'memes', avatar: '👩🏼‍🎤', color: '#a18cd1', title: 'The Meme Dealer', rarity: 'common', description: `[+${F.nuria}] on [type:memes] posts`, hooks: { seen: (v, p) => (p.type === 'memes' ? v + F.nuria : v) } },
  { id: 'ona', type: 'travel', avatar: '🧑🏽‍🦱', color: '#4facfe', title: 'The Traveler', rarity: 'common', description: `[like] on [type:travel] [mult:${F.ona}]`, hooks: { like: (v, p) => (p.type === 'travel' ? pos(v, (x) => x * F.ona) : v) } },
  { id: 'carla', type: 'pets', avatar: '👱🏻‍♀️', color: '#7ee081', title: 'The Wholesome One', rarity: 'common', description: `[+${F.carla}] on [tag:wholesome] and [tag:cute] posts`, hooks: { seen: (v, p) => (p.tags.includes('wholesome') || p.tags.includes('cute') ? v + F.carla : v) } },
  { id: 'jordi', type: 'fitness', avatar: '🧔🏻', color: '#ff0844', title: 'The Gym Buddy', rarity: 'uncommon', description: `[type:fitness] posts [mult:${F.jordi}]`, hooks: { seen: (v, p) => (p.type === 'fitness' ? pos(v, (x) => x * F.jordi) : v) } },
  { id: 'pablo', type: 'news', avatar: '🦉', color: '#3a3f8f', title: 'The Night Owl', rarity: 'uncommon', description: `Sleepiness per post −${pct(F.pablo)}`, hooks: { sleepMult: 1 - F.pablo } },
  { id: 'alex', type: 'crypto', avatar: '🧑🏻‍💻', color: '#3ddc84', title: 'The Tech Guy', rarity: 'uncommon', description: `Swipes use ${pct(F.alex)} less battery`, hooks: { batteryMult: 1 - F.alex } },
  { id: 'sergi', type: 'drama', avatar: '🕵🏻‍♂️', color: '#9b23ea', title: 'The Gossip', rarity: 'uncommon', description: `[type:drama] posts [mult:${F.sergi}]`, hooks: { seen: (v, p) => (p.type === 'drama' ? pos(v, (x) => Math.round(x * F.sergi)) : v) } },
  { id: 'lucia', type: 'ex', avatar: '💁🏻‍♀️', color: '#ffd23f', title: 'The Plug', rarity: 'uncommon', description: `+${F.lucia} like${F.lucia === 1 ? '' : 's'} every night`, hooks: { extraLikes: F.lucia } },
  { id: 'marc', type: 'asmr', avatar: '🧘🏻‍♂️', color: '#5ec8ff', title: 'The Zen One', rarity: 'rare', description: '[type:news] never shows up again', hooks: { typeWeight: (t) => (t === 'news' ? 0 : 1) } },
  { id: 'nil', type: 'ads', avatar: '🧑🏻‍💼', color: '#7c5cff', title: 'The Bargain Hunter', rarity: 'uncommon', description: `+${F.nil} shop refresh${F.nil === 1 ? '' : 'es'} every morning`, hooks: { extraRefreshes: F.nil } },
  { id: 'bea', type: 'travel', avatar: '🧑🏽‍🎨', color: '#00c2a8', title: 'The Variety Seeker', rarity: 'common', description: `[+${F.bea}] the first time you see each category tonight`, hooks: { seen: (v, _p, s) => (s.firstOfType ? v + F.bea : v) } },
  { id: 'zoe', type: 'friends', avatar: '🧑🏻‍🎤', color: '#00c2ff', title: 'The Trendsetter', rarity: 'rare', description: `Good posts have a ${pct(F.zoe)} chance of a linked effect on [see]`, hooks: { seenComboChance: F.zoe } },
  { id: 'iker', type: 'memes', avatar: '🧒🏻', color: '#ff7a3d', title: 'The Combo Kid', rarity: 'rare', description: `Every combo gets [mult:+${F.iker}]`, hooks: { comboBonus: F.iker } },
];

/** What the friend does. (Their category, which decides what you can share with them, is implicit.) */
export const friendText = (f: FriendDef) => f.description;

export const FRIEND_MAP = Object.fromEntries(FRIENDS.map((f) => [f.id, f])) as Record<string, FriendDef>;

export const friendHooks = (ids: string[]): AppHooks[] =>
  ids.filter((id) => FRIEND_MAP[id]).map((id) => ({ ...FRIEND_MAP[id].hooks, label: `${FRIEND_MAP[id].avatar} ${FRIEND_MAP[id].title}` }));
