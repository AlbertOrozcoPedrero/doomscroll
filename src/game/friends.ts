/**
 * Friends: the second "joker" set. You get them from Friend Request packs in the shop
 * (max 5). Their perks are always on.
 * Descriptions use tokens rendered as chips: [type:x] [tag:x] [kind:x] [mult:x] [see] [like] [+N].
 */
import type { AppHooks } from './apps';
import { AppRarity } from './types';

export interface FriendDef {
  id: string;
  name: string;
  avatar: string;
  color: string;
  title: string;
  rarity: AppRarity;
  description: string;
  hooks: AppHooks;
}

const pos = (v: number, f: (x: number) => number) => (v > 0 ? f(v) : v);

export const FRIENDS: FriendDef[] = [
  { id: 'marta', name: 'Marta', avatar: '👩🏻', color: '#ff7eb6', title: 'The Hype Friend', rarity: 'common', description: '[like]: [+3]', hooks: { like: (v) => v + 3 } },
  { id: 'laia', name: 'Laia', avatar: '👩🏽‍🍳', color: '#f9d423', title: 'The Foodie', rarity: 'common', description: '[+5] on [type:food] posts', hooks: { seen: (v, p) => (p.type === 'food' ? v + 5 : v) } },
  { id: 'nuria', name: 'Núria', avatar: '👩🏼‍🎤', color: '#a18cd1', title: 'The Meme Dealer', rarity: 'common', description: '[+4] on [type:memes] posts', hooks: { seen: (v, p) => (p.type === 'memes' ? v + 4 : v) } },
  { id: 'ona', name: 'Ona', avatar: '🧑🏽‍🦱', color: '#4facfe', title: 'The Traveler', rarity: 'common', description: '[like] on [type:travel] [mult:2]', hooks: { like: (v, p) => (p.type === 'travel' ? pos(v, (x) => x * 2) : v) } },
  { id: 'carla', name: 'Carla', avatar: '👱🏻‍♀️', color: '#7ee081', title: 'The Wholesome One', rarity: 'common', description: '[+4] on [tag:wholesome] and [tag:cute] posts', hooks: { seen: (v, p) => (p.tags.includes('wholesome') || p.tags.includes('cute') ? v + 4 : v) } },
  { id: 'jordi', name: 'Jordi', avatar: '🧔🏻', color: '#ff0844', title: 'The Gym Buddy', rarity: 'uncommon', description: '[type:fitness] posts [mult:2]', hooks: { seen: (v, p) => (p.type === 'fitness' ? pos(v, (x) => x * 2) : v) } },
  { id: 'pablo', name: 'Pablo', avatar: '🦉', color: '#3a3f8f', title: 'The Night Owl', rarity: 'uncommon', description: 'Sleepiness per post −10%', hooks: { sleepMult: 0.9 } },
  { id: 'alex', name: 'Àlex', avatar: '🧑🏻‍💻', color: '#3ddc84', title: 'The Tech Guy', rarity: 'uncommon', description: 'Swipes use 15% less battery', hooks: { batteryMult: 0.85 } },
  { id: 'sergi', name: 'Sergi', avatar: '🕵🏻‍♂️', color: '#9b23ea', title: 'The Gossip', rarity: 'uncommon', description: '[type:drama] posts [mult:1.5]', hooks: { seen: (v, p) => (p.type === 'drama' ? pos(v, (x) => Math.round(x * 1.5)) : v) } },
  { id: 'lucia', name: 'Lucía', avatar: '💁🏻‍♀️', color: '#ffd23f', title: 'The Plug', rarity: 'uncommon', description: '+1 like every night', hooks: { extraLikes: 1 } },
  { id: 'marc', name: 'Marc', avatar: '🧘🏻‍♂️', color: '#5ec8ff', title: 'The Zen One', rarity: 'rare', description: '[type:news] never shows up again', hooks: { typeWeight: (t) => (t === 'news' ? 0 : 1) } },
  { id: 'nil', name: 'Nil', avatar: '🧑🏻‍💼', color: '#7c5cff', title: 'The Bargain Hunter', rarity: 'uncommon', description: '+1 shop refresh every morning', hooks: { extraRefreshes: 1 } },
  { id: 'iker', name: 'Iker', avatar: '🧒🏻', color: '#ff7a3d', title: 'The Combo Kid', rarity: 'rare', description: 'Every combo gets [mult:+1]', hooks: { comboBonus: 1 } },
];

export const FRIEND_MAP = Object.fromEntries(FRIENDS.map((f) => [f.id, f])) as Record<string, FriendDef>;

export const friendHooks = (ids: string[]): AppHooks[] =>
  ids.filter((id) => FRIEND_MAP[id]).map((id) => ({ ...FRIEND_MAP[id].hooks, label: `${FRIEND_MAP[id].avatar} ${FRIEND_MAP[id].name}` }));
