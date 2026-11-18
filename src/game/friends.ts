/**
 * Friends: the second "joker" set. You get them from Friend Request packs in the shop
 * (max 5). Unlike apps, friends don't depend on order: each one simply adds its perk.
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
  { id: 'marta', name: 'Marta', avatar: '👩🏻', color: '#ff7eb6', title: 'The Hype Friend', rarity: 'common', description: '+3 🧠 on every like', hooks: { like: (v) => v + 3 } },
  { id: 'laia', name: 'Laia', avatar: '👩🏽‍🍳', color: '#f9d423', title: 'The Foodie', rarity: 'common', description: '+5 🧠 on Food posts', hooks: { seen: (v, p) => (p.type === 'food' ? v + 5 : v) } },
  { id: 'nuria', name: 'Núria', avatar: '👩🏼‍🎤', color: '#a18cd1', title: 'The Meme Dealer', rarity: 'common', description: '+4 🧠 on Memes', hooks: { seen: (v, p) => (p.type === 'memes' ? v + 4 : v) } },
  { id: 'ona', name: 'Ona', avatar: '🧑🏽‍🦱', color: '#4facfe', title: 'The Traveler', rarity: 'common', description: 'Likes on Travel posts ×2', hooks: { like: (v, p) => (p.type === 'travel' ? pos(v, (x) => x * 2) : v) } },
  { id: 'carla', name: 'Carla', avatar: '👱🏻‍♀️', color: '#7ee081', title: 'The Wholesome One', rarity: 'common', description: '+4 🧠 on #wholesome and #cute posts', hooks: { seen: (v, p) => (p.tags.includes('wholesome') || p.tags.includes('cute') ? v + 4 : v) } },
  { id: 'jordi', name: 'Jordi', avatar: '🧔🏻', color: '#ff0844', title: 'The Gym Buddy', rarity: 'uncommon', description: 'Fitness posts ×2 when seen', hooks: { seen: (v, p) => (p.type === 'fitness' ? pos(v, (x) => x * 2) : v) } },
  { id: 'pablo', name: 'Pablo', avatar: '🦉', color: '#3a3f8f', title: 'The Night Owl', rarity: 'uncommon', description: 'Sleepiness per post −10%', hooks: { sleepMult: 0.9 } },
  { id: 'alex', name: 'Àlex', avatar: '🧑🏻‍💻', color: '#3ddc84', title: 'The Tech Guy', rarity: 'uncommon', description: 'Swipes use 15% less battery', hooks: { batteryMult: 0.85 } },
  { id: 'sergi', name: 'Sergi', avatar: '🕵🏻‍♂️', color: '#9b23ea', title: 'The Gossip', rarity: 'uncommon', description: 'Drama posts ×1.5 when seen', hooks: { seen: (v, p) => (p.type === 'drama' ? pos(v, (x) => Math.round(x * 1.5)) : v) } },
  { id: 'lucia', name: 'Lucía', avatar: '💁🏻‍♀️', color: '#ffd23f', title: 'The Plug', rarity: 'uncommon', description: '+1 like every night', hooks: { extraLikes: 1 } },
  { id: 'marc', name: 'Marc', avatar: '🧘🏻‍♂️', color: '#5ec8ff', title: 'The Zen One', rarity: 'rare', description: 'Doom news never shows up again', hooks: { typeWeight: (t) => (t === 'news' ? 0 : 1) } },
  { id: 'iker', name: 'Iker', avatar: '🧒🏻', color: '#ff7a3d', title: 'The Combo Kid', rarity: 'rare', description: 'Every combo multiplier +1', hooks: { comboBonus: 1 } },
];

export const FRIEND_MAP = Object.fromEntries(FRIENDS.map((f) => [f.id, f])) as Record<string, FriendDef>;

export const friendHooks = (ids: string[]): AppHooks[] => ids.map((id) => FRIEND_MAP[id]?.hooks).filter(Boolean) as AppHooks[];
