/**
 * Apps are the game's "jokers". You install up to 5 on your phone, and they apply
 * LEFT → RIGHT, so order matters: put flat bonuses (+) before multipliers (×).
 * Add a new app by appending to APPS. The hooks are documented on AppHooks.
 */
import { AppRarity, ActiveCombo, Post, TypeId } from './types';

export interface AppState {
  seenCount: number;
  likedCount: number;
  activeCombos: ActiveCombo[];
}

export interface AppHooks {
  /** Transform the dopamine a post gives when seen (applied in dock order) */
  seen?: (v: number, post: Post, s: AppState) => number;
  /** Transform the dopamine a like gives (applied in dock order) */
  like?: (v: number, post: Post, s: AppState) => number;
  /** Multiplies sleepiness gained per post */
  sleepMult?: number;
  /** Extra sleepiness delta for a post (before multipliers) */
  sleepFlat?: (post: Post) => number;
  /** Multiplies battery used per swipe */
  batteryMult?: number;
  /** Multiplies how often a type appears */
  typeWeight?: (type: TypeId) => number;
  /** Added to every combo's multiplier when it fires */
  comboBonus?: number;
  /** Extra charges per night */
  extraLikes?: number;
  extraReports?: number;
}

export interface AppDef {
  id: string;
  name: string;
  icon: string;
  color: string;
  rarity: AppRarity;
  description: string;
  hooks: AppHooks;
  /** Special: copies the app to its right */
  mirror?: boolean;
}

const pos = (v: number, f: (x: number) => number) => (v > 0 ? f(v) : v);

export const APPS: AppDef[] = [
  { id: 'snappy', name: 'Snappy', icon: '📸', color: '#ffcc00', rarity: 'common', description: '+2 🧠 on photo posts', hooks: { seen: (v, p) => (p.kind === 'photo' ? v + 2 : v) } },
  { id: 'loopz', name: 'Loopz', icon: '🎞️', color: '#ff3d7f', rarity: 'common', description: '+3 🧠 on video posts', hooks: { seen: (v, p) => (p.kind === 'video' ? v + 3 : v) } },
  { id: 'threadly', name: 'Threadly', icon: '🧵', color: '#cccccc', rarity: 'common', description: '+3 🧠 on text posts', hooks: { seen: (v, p) => (p.kind === 'text' ? v + 3 : v) } },
  { id: 'memedex', name: 'MemeDex', icon: '🤣', color: '#a18cd1', rarity: 'common', description: 'Memes give ×1.5 when seen', hooks: { seen: (v, p) => (p.type === 'memes' ? pos(v, (x) => Math.round(x * 1.5)) : v) } },
  { id: 'pawprint', name: 'PawPrint', icon: '🐾', color: '#ff9a5a', rarity: 'common', description: '+4 🧠 on Pets posts', hooks: { seen: (v, p) => (p.type === 'pets' ? v + 4 : v) } },
  { id: 'doomshield', name: 'Doom Shield', icon: '🛡️', color: '#5ec8ff', rarity: 'common', description: 'Bad posts take half as much', hooks: { seen: (v) => (v < 0 ? Math.round(v / 2) : v) } },
  { id: 'exblocker', name: 'Ex-Blocker', icon: '🚫', color: '#ff5252', rarity: 'common', description: 'Your ex never shows up again', hooks: { typeWeight: (t) => (t === 'ex' ? 0 : 1) } },
  { id: 'lofi', name: 'Lofi Radio', icon: '🎧', color: '#8ab4ff', rarity: 'common', description: 'ASMR no longer makes you extra sleepy', hooks: { sleepFlat: (p) => (p.type === 'asmr' ? -6 : 0) } },
  { id: 'foodiecam', name: 'FoodieCam', icon: '🍜', color: '#f9d423', rarity: 'uncommon', description: 'Likes on Food posts ×2', hooks: { like: (v, p) => (p.type === 'food' ? pos(v, (x) => x * 2) : v) } },
  { id: 'nightmode', name: 'Night Mode', icon: '🌙', color: '#3a3f8f', rarity: 'uncommon', description: 'Sleepiness per post −15%', hooks: { sleepMult: 0.85 } },
  { id: 'batterysaver', name: 'Battery Saver', icon: '🔋', color: '#3ddc84', rarity: 'uncommon', description: 'Swipes use 25% less battery', hooks: { batteryMult: 0.75 } },
  { id: 'tagcloud', name: 'Tag Cloud', icon: '🏷️', color: '#7ee081', rarity: 'uncommon', description: '+2 🧠 per tag on the post', hooks: { seen: (v, p) => v + p.tags.length * 2 } },
  { id: 'raredar', name: 'Rarity Radar', icon: '📡', color: '#ffcc33', rarity: 'uncommon', description: 'Rare & viral posts ×1.5 when seen', hooks: { seen: (v, p) => (p.rarity !== 'common' ? pos(v, (x) => Math.round(x * 1.5)) : v) } },
  { id: 'streaks', name: 'Streaks', icon: '🔥', color: '#ff7a3d', rarity: 'uncommon', description: '+1 🧠 per post, +1 more every 10 posts tonight', hooks: { seen: (v, _p, s) => v + 1 + Math.floor(s.seenCount / 10) } },
  { id: 'likefarm', name: 'Like Farm', icon: '👍', color: '#ffd23f', rarity: 'uncommon', description: '+2 likes every night', hooks: { extraLikes: 2 } },
  { id: 'hypehouse', name: 'Hype House', icon: '📣', color: '#ff4dd2', rarity: 'uncommon', description: '+4 🧠 on every like', hooks: { like: (v) => v + 4 } },
  { id: 'hodl', name: 'HODL Wallet', icon: '🪙', color: '#f7971e', rarity: 'uncommon', description: 'Crypto likes are never negative, and ×1.5', hooks: { like: (v, p) => (p.type === 'crypto' ? Math.round(Math.abs(v) * 1.5) : v) } },
  { id: 'snitch', name: 'Snitch', icon: '👮', color: '#5f72bd', rarity: 'uncommon', description: '+1 report every night', hooks: { extraReports: 1 } },
  { id: 'combocoach', name: 'Combo Coach', icon: '🔗', color: '#ffd23f', rarity: 'rare', description: 'Every combo multiplier +1 (×2 → ×3)', hooks: { comboBonus: 1 } },
  { id: 'doubletap', name: 'Double Tap', icon: '💯', color: '#ff3d7f', rarity: 'rare', description: 'All good posts ×1.25. Put it last!', hooks: { seen: (v) => pos(v, (x) => Math.round(x * 1.25)) } },
  { id: 'mirror', name: 'Mirror', icon: '🪞', color: '#c6a7ff', rarity: 'rare', description: 'Copies the app to its right', hooks: {}, mirror: true },
];

export const APP_MAP = Object.fromEntries(APPS.map((a) => [a.id, a])) as Record<string, AppDef>;

/** Resolves the dock into the effective, ordered list of hook sets (Mirror copies its right neighbour). */
export function resolveApps(ids: string[]): AppHooks[] {
  const defs = ids.map((id) => APP_MAP[id]).filter(Boolean);
  return defs.map((d, i) => {
    if (!d.mirror) return d.hooks;
    const right = defs.slice(i + 1).find((x) => !x.mirror);
    return right ? right.hooks : {};
  });
}

export const applySeen = (hooks: AppHooks[], v: number, post: Post, s: AppState) => hooks.reduce((acc, h) => (h.seen ? h.seen(acc, post, s) : acc), v);
export const applyLike = (hooks: AppHooks[], v: number, post: Post, s: AppState) => hooks.reduce((acc, h) => (h.like ? h.like(acc, post, s) : acc), v);
export const product = (hooks: AppHooks[], key: 'sleepMult' | 'batteryMult') => hooks.reduce((acc, h) => acc * (h[key] ?? 1), 1);
export const sum = (hooks: AppHooks[], key: 'comboBonus' | 'extraLikes' | 'extraReports') => hooks.reduce((acc, h) => acc + (h[key] ?? 0), 0);
export const typeWeightMult = (hooks: AppHooks[], t: TypeId) => hooks.reduce((acc, h) => acc * (h.typeWeight ? h.typeWeight(t) : 1), 1);
export const sleepFlat = (hooks: AppHooks[], p: Post) => hooks.reduce((acc, h) => acc + (h.sleepFlat ? h.sleepFlat(p) : 0), 0);
