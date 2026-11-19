/**
 * Apps are the game's "jokers". You install them on your phone (no limit by default), and they apply
 * LEFT → RIGHT, so order matters: put flat bonuses (+) before multipliers (×).
 * Add a new app by appending to APPS. The hooks are documented on AppHooks.
 * Descriptions use tokens rendered as chips: [type:x] [tag:x] [kind:x] [mult:x] [see] [like] [+N].
 */
import { BASE } from './balance';
import { AppRarity, ActiveCombo, Post, TypeId } from './types';

export interface AppState {
  seenCount: number;
  likedCount: number;
  activeCombos: ActiveCombo[];
  /** First post of this category tonight */
  firstOfType: boolean;
}

export interface AppHooks {
  /** Display name used in breakdowns (set by resolveApps / friendHooks) */
  label?: string;
  /** Extra shop refreshes per morning */
  extraRefreshes?: number;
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
  /** Chance (0–1) that a good post carries a combo that starts as soon as it is SEEN */
  seenComboChance?: number;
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
// Effect sizes live in balance.ts → appFx (descriptions are built from them).
const A = BASE.appFx;
const pct = (v: number) => `${Math.round(v * 100)}%`;
const minCombo = Math.min(...BASE.combo.mults);

export const APPS: AppDef[] = [
  { id: 'snappy', name: 'Snappy', icon: '📸', color: '#ffcc00', rarity: 'common', description: `[+${A.snappy}] on [tag:aesthetic] posts`, hooks: { seen: (v, p) => (p.tags.includes('aesthetic') ? v + A.snappy : v) } },
  { id: 'loopz', name: 'Loopz', icon: '🎞️', color: '#ff3d7f', rarity: 'common', description: `[+${A.loopz}] on [tag:trending] posts`, hooks: { seen: (v, p) => (p.tags.includes('trending') ? v + A.loopz : v) } },
  { id: 'threadly', name: 'Threadly', icon: '🧵', color: '#cccccc', rarity: 'common', description: `[+${A.threadly}] on [tag:relatable] posts`, hooks: { seen: (v, p) => (p.tags.includes('relatable') ? v + A.threadly : v) } },
  { id: 'memedex', name: 'MemeDex', icon: '🤣', color: '#a18cd1', rarity: 'common', description: `[type:memes] posts [mult:${A.memedex}]`, hooks: { seen: (v, p) => (p.type === 'memes' ? pos(v, (x) => Math.round(x * A.memedex)) : v) } },
  { id: 'pawprint', name: 'PawPrint', icon: '🐾', color: '#ff9a5a', rarity: 'common', description: `[+${A.pawprint}] on [type:pets] posts`, hooks: { seen: (v, p) => (p.type === 'pets' ? v + A.pawprint : v) } },
  { id: 'doomshield', name: 'Doom Shield', icon: '🛡️', color: '#5ec8ff', rarity: 'common', description: `Bad posts: [+${A.doomshield}] (never above 0)`, hooks: { seen: (v) => (v < 0 ? Math.min(0, v + A.doomshield) : v) } },
  { id: 'exblocker', name: 'Ex-Blocker', icon: '🚫', color: '#ff5252', rarity: 'common', description: '[type:ex] never shows up again', hooks: { typeWeight: (t) => (t === 'ex' ? 0 : 1) } },
  { id: 'lofi', name: 'Lofi Radio', icon: '🎧', color: '#8ab4ff', rarity: 'common', description: '[type:asmr] no longer makes you sleepier', hooks: { sleepFlat: (p) => (p.type === 'asmr' ? -BASE.categories.asmr.sleep : 0) } },
  { id: 'foodiecam', name: 'FoodieCam', icon: '🍜', color: '#f9d423', rarity: 'uncommon', description: `[like] on [type:food] [mult:${A.foodiecam}]`, hooks: { like: (v, p) => (p.type === 'food' ? pos(v, (x) => x * A.foodiecam) : v) } },
  { id: 'nightmode', name: 'Night Mode', icon: '🌙', color: '#3a3f8f', rarity: 'uncommon', description: `Sleepiness per post −${pct(A.nightmode)}`, hooks: { sleepMult: 1 - A.nightmode } },
  { id: 'batterysaver', name: 'Battery Saver', icon: '🔋', color: '#3ddc84', rarity: 'uncommon', description: `Swipes use ${pct(A.batterysaver)} less battery`, hooks: { batteryMult: 1 - A.batterysaver } },
  { id: 'tagcloud', name: 'Tag Cloud', icon: '🏷️', color: '#7ee081', rarity: 'uncommon', description: `[+${A.tagcloud}] per tag on the post`, hooks: { seen: (v, p) => v + p.tags.length * A.tagcloud } },
  { id: 'raredar', name: 'Rarity Radar', icon: '📡', color: '#ffcc33', rarity: 'uncommon', description: `Rare & viral posts [mult:${A.raredar}]`, hooks: { seen: (v, p) => (p.rarity !== 'common' ? pos(v, (x) => Math.round(x * A.raredar)) : v) } },
  { id: 'streaks', name: 'Streaks', icon: '🔥', color: '#ff7a3d', rarity: 'uncommon', description: `[+${A.streaksBase}] per post, +1 more every ${A.streaksEvery} posts tonight`, hooks: { seen: (v, _p, s) => v + A.streaksBase + Math.floor(s.seenCount / A.streaksEvery) } },
  { id: 'likefarm', name: 'Like Farm', icon: '👍', color: '#ffd23f', rarity: 'uncommon', description: `+${A.likefarm} like${A.likefarm === 1 ? '' : 's'} every night`, hooks: { extraLikes: A.likefarm } },
  { id: 'hypehouse', name: 'Hype House', icon: '📣', color: '#ff4dd2', rarity: 'uncommon', description: `[like]: [+${A.hypehouse}]`, hooks: { like: (v) => v + A.hypehouse } },
  { id: 'hodl', name: 'HODL Wallet', icon: '🪙', color: '#f7971e', rarity: 'uncommon', description: `[like] on [type:crypto] is never negative, then [mult:${A.hodl}]`, hooks: { like: (v, p) => (p.type === 'crypto' ? Math.round(Math.abs(v) * A.hodl) : v) } },
  { id: 'snitch', name: 'Snitch', icon: '👮', color: '#5f72bd', rarity: 'uncommon', description: `+${A.snitch} report${A.snitch === 1 ? '' : 's'} every night`, hooks: { extraReports: A.snitch } },
  { id: 'combocoach', name: 'Combo Coach', icon: '🔗', color: '#ffd23f', rarity: 'rare', description: `Every combo gets [mult:+${A.combocoach}] (×${minCombo} → ×${minCombo + A.combocoach})`, hooks: { comboBonus: A.combocoach } },
  { id: 'doubletap', name: 'Double Tap', icon: '💯', color: '#ff3d7f', rarity: 'rare', description: `All good posts [mult:${A.doubletap}]. Put it last!`, hooks: { seen: (v) => pos(v, (x) => Math.round(x * A.doubletap)) } },
  { id: 'mirror', name: 'Mirror', icon: '🪞', color: '#c6a7ff', rarity: 'rare', description: 'Copies the app below it', hooks: {}, mirror: true },
];

export const APP_MAP = Object.fromEntries(APPS.map((a) => [a.id, a])) as Record<string, AppDef>;

/** Resolves the dock into the effective, ordered list of hook sets (Mirror copies its right neighbour). */
export function resolveApps(ids: string[]): AppHooks[] {
  const defs = ids.map((id) => APP_MAP[id]).filter(Boolean);
  return defs.map((d, i) => {
    if (!d.mirror) return { ...d.hooks, label: `${d.icon} ${d.name}` };
    const right = defs.slice(i + 1).find((x) => !x.mirror);
    return right ? { ...right.hooks, label: `${d.icon} Mirror (${right.name})` } : { label: `${d.icon} Mirror` };
  });
}

export const applySeen = (hooks: AppHooks[], v: number, post: Post, s: AppState) => hooks.reduce((acc, h) => (h.seen ? h.seen(acc, post, s) : acc), v);
export const applyLike = (hooks: AppHooks[], v: number, post: Post, s: AppState) => hooks.reduce((acc, h) => (h.like ? h.like(acc, post, s) : acc), v);
export const product = (hooks: AppHooks[], key: 'sleepMult' | 'batteryMult') => hooks.reduce((acc, h) => acc * (h[key] ?? 1), 1);
export const sum = (hooks: AppHooks[], key: 'comboBonus' | 'extraLikes' | 'extraReports' | 'extraRefreshes' | 'seenComboChance') => hooks.reduce((acc, h) => acc + (h[key] ?? 0), 0);
export const typeWeightMult = (hooks: AppHooks[], t: TypeId) => hooks.reduce((acc, h) => acc * (h.typeWeight ? h.typeWeight(t) : 1), 1);
export const sleepFlat = (hooks: AppHooks[], p: Post) => hooks.reduce((acc, h) => acc + (h.sleepFlat ? h.sleepFlat(p) : 0), 0);

/** Same as applySeen/applyLike but records every app/friend that changed the value. */
export function applyTraced(
  hooks: AppHooks[],
  which: 'seen' | 'like',
  v: number,
  post: Post,
  s: AppState,
): { value: number; steps: { source: string; delta: number; mult?: number }[] } {
  const steps: { source: string; delta: number; mult?: number }[] = [];
  let acc = v;
  for (const h of hooks) {
    const fn = which === 'seen' ? h.seen : h.like;
    if (!fn) continue;
    const next = Math.round(fn(acc, post, s));
    if (next !== acc) {
      // Is this hook a multiplier here? Probe it with two sizes: same ratio both times → "Mult ×r".
      let mult: number | undefined;
      if (acc > 0) {
        const r1 = fn(100, post, s) / 100;
        const r2 = fn(200, post, s) / 200;
        if (Math.abs(r1 - r2) < 1e-9 && Math.abs(r1 - 1) > 1e-9) mult = Math.round(r1 * 100) / 100;
      }
      steps.push({ source: h.label ?? 'App', delta: next - acc, ...(mult !== undefined ? { mult } : {}) });
    }
    acc = next;
  }
  return { value: acc, steps };
}
