/**
 * Friends: the second "joker" set. You get them from Friend Request packs in the shop
 * (max 5). Their perks are always on.
 * Descriptions use tokens rendered as chips: [type:x] [tag:x] [kind:x] [mult:x] [see] [like] [+N].
 */
import type { AppHooks } from './apps';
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

export const FRIENDS: FriendDef[] = [
  { id: 'marta', type: 'friends', avatar: '👩🏻', color: '#ff7eb6', title: 'The Hype Friend', rarity: 'common', description: '[like]: [+3]', hooks: { like: (v) => v + 3 } },
  { id: 'laia', type: 'food', avatar: '👩🏽‍🍳', color: '#f9d423', title: 'The Foodie', rarity: 'common', description: '[+5] on [type:food] posts', hooks: { seen: (v, p) => (p.type === 'food' ? v + 5 : v) } },
  { id: 'nuria', type: 'memes', avatar: '👩🏼‍🎤', color: '#a18cd1', title: 'The Meme Dealer', rarity: 'common', description: '[+4] on [type:memes] posts', hooks: { seen: (v, p) => (p.type === 'memes' ? v + 4 : v) } },
  { id: 'ona', type: 'travel', avatar: '🧑🏽‍🦱', color: '#4facfe', title: 'The Traveler', rarity: 'common', description: '[like] on [type:travel] [mult:2]', hooks: { like: (v, p) => (p.type === 'travel' ? pos(v, (x) => x * 2) : v) } },
  { id: 'carla', type: 'pets', avatar: '👱🏻‍♀️', color: '#7ee081', title: 'The Wholesome One', rarity: 'common', description: '[+4] on [tag:wholesome] and [tag:cute] posts', hooks: { seen: (v, p) => (p.tags.includes('wholesome') || p.tags.includes('cute') ? v + 4 : v) } },
  { id: 'jordi', type: 'fitness', avatar: '🧔🏻', color: '#ff0844', title: 'The Gym Buddy', rarity: 'uncommon', description: '[type:fitness] posts [mult:2]', hooks: { seen: (v, p) => (p.type === 'fitness' ? pos(v, (x) => x * 2) : v) } },
  { id: 'pablo', type: 'news', avatar: '🦉', color: '#3a3f8f', title: 'The Night Owl', rarity: 'uncommon', description: 'Sleepiness per post −10%', hooks: { sleepMult: 0.9 } },
  { id: 'alex', type: 'crypto', avatar: '🧑🏻‍💻', color: '#3ddc84', title: 'The Tech Guy', rarity: 'uncommon', description: 'Swipes use 15% less battery', hooks: { batteryMult: 0.85 } },
  { id: 'sergi', type: 'drama', avatar: '🕵🏻‍♂️', color: '#9b23ea', title: 'The Gossip', rarity: 'uncommon', description: '[type:drama] posts [mult:1.5]', hooks: { seen: (v, p) => (p.type === 'drama' ? pos(v, (x) => Math.round(x * 1.5)) : v) } },
  { id: 'lucia', type: 'ex', avatar: '💁🏻‍♀️', color: '#ffd23f', title: 'The Plug', rarity: 'uncommon', description: '+1 like every night', hooks: { extraLikes: 1 } },
  { id: 'marc', type: 'asmr', avatar: '🧘🏻‍♂️', color: '#5ec8ff', title: 'The Zen One', rarity: 'rare', description: '[type:news] never shows up again', hooks: { typeWeight: (t) => (t === 'news' ? 0 : 1) } },
  { id: 'nil', type: 'ads', avatar: '🧑🏻‍💼', color: '#7c5cff', title: 'The Bargain Hunter', rarity: 'uncommon', description: '+1 shop refresh every morning', hooks: { extraRefreshes: 1 } },
  { id: 'bea', type: 'travel', avatar: '🧑🏽‍🎨', color: '#00c2a8', title: 'The Variety Seeker', rarity: 'common', description: '[+4] the first time you see each category tonight', hooks: { seen: (v, _p, s) => (s.firstOfType ? v + 4 : v) } },
  { id: 'zoe', type: 'friends', avatar: '🧑🏻‍🎤', color: '#00c2ff', title: 'The Trendsetter', rarity: 'rare', description: 'Good posts have a 1% chance of a linked effect on [see]', hooks: { seenComboChance: 0.01 } },
  { id: 'iker', type: 'memes', avatar: '🧒🏻', color: '#ff7a3d', title: 'The Combo Kid', rarity: 'rare', description: 'Every combo gets [mult:+1]', hooks: { comboBonus: 1 } },
];

/** What the friend does. (Their category, which decides what you can share with them, is implicit.) */
export const friendText = (f: FriendDef) => f.description;

export const FRIEND_MAP = Object.fromEntries(FRIENDS.map((f) => [f.id, f])) as Record<string, FriendDef>;

export const friendHooks = (ids: string[]): AppHooks[] =>
  ids.filter((id) => FRIEND_MAP[id]).map((id) => ({ ...FRIEND_MAP[id].hooks, label: `${FRIEND_MAP[id].avatar} ${FRIEND_MAP[id].title}` }));
