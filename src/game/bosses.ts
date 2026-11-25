/**
 * Weekend bosses. Saturday has a minor (easier) boss, Sunday the real one. Each run draws one of
 * each per week (no repeats), in a random (seeded) order.
 */
import { Balance, BASE } from './balance';
import type { Hooks } from './hooks';
import { rngFor } from './rng';
import { BossId, BossTier, SaveData, TypeId } from './types';

/**
 * What a boss does to a night, worked out once when the night starts (engine.ctxFromSave). The engine never
 * checks which boss it is: it runs the boss's hooks after your friends' (so a boss halves what friends gave
 * too) and applies its rules.
 */
export interface BossEffect {
  /** Hooks like a friend's (seen / like transforms, sleepFlat…), run after every friend */
  hooks?: Hooks;
  /** Only this many friends (leftmost first) work tonight */
  friendsActive?: number;
}

export interface BossDef {
  id: BossId;
  tier: BossTier;
  name: string;
  icon: string;
  description: string;
  /** Its effect on tonight (`b`: the run's balance, `save`: the run, for bosses that remember your week) */
  effect: (b: Balance, save: SaveData) => BossEffect;
  /** The week screen shows what it remembers: posts seen / liked per category this week */
  memory?: 'seen' | 'liked';
}

// Numbers live in balance.ts → bosses (descriptions are built from them).
const X = BASE.bosses;
const pct = (v: number) => `${Math.round(v * 100)}%`;

/** Seen and Like × m, rounded down (positive values only): Burnout, Slump */
const cut = (label: string, m: number): Hooks => {
  const f = (v: number) => (v > 0 ? Math.floor(v * m) : v);
  return { label, seen: f, like: f };
};
/** Seen and Like × a factor from the post (positive values only, never below the minimum gain): Fatigue, Overexposed */
const scaled = (label: string, b: Balance, factor: (type: TypeId, s: Parameters<NonNullable<Hooks['seen']>>[2]) => number): Hooks => {
  const f: NonNullable<Hooks['seen']> = (v, p, s) => (v > 0 ? Math.max(b.rewards.minPositive, Math.round(v * factor(p.type, s))) : v);
  return { label, seen: f, like: f };
};

export const BOSSES: BossDef[] = [
  // Sunday
  { id: 'muted', tier: 'major', name: 'Group Chat Muted', icon: '🔇', description: `Only your ${X.mutedActive} leftmost friends work tonight (drag the ones you want to the front)`,
    effect: (b) => ({ friendsActive: b.bosses.mutedActive }) },
  { id: 'burnout', tier: 'major', name: 'Sunday Burnout', icon: '😵', description: `Every post: [both] [mult:${X.burnoutMult}] (rounded down)`,
    effect: (b) => ({ hooks: cut('😵 Sunday Burnout', b.bosses.burnoutMult) }) },
  { id: 'fatigue', tier: 'major', name: 'Algorithm Fatigue', icon: '🥱', memory: 'seen', description: `[both] −${pct(X.fatiguePerSeen)} per post of that category you saw this week (min ${pct(X.fatigueFloor)})`,
    // this week's posts of that category, tonight's included (before this one)
    effect: (b, save) => ({ hooks: scaled('🥱 Algorithm Fatigue', b, (t, s) => Math.max(b.bosses.fatigueFloor, 1 - b.bosses.fatiguePerSeen * ((save.weekSeen?.[t] ?? 0) + (s.night?.typeSeen[t] ?? 0)))) }) },
  { id: 'overexposed', tier: 'major', name: 'Overexposed', icon: '📵', memory: 'liked', description: `[both] −${pct(X.overexposedPerLike)} per post of that category you liked this week (min ${pct(X.overexposedFloor)})`,
    effect: (b, save) => ({ hooks: scaled('📵 Overexposed', b, (t, s) => Math.max(b.bosses.overexposedFloor, 1 - b.bosses.overexposedPerLike * ((save.weekLiked?.[t] ?? 0) + (s.night?.typeLiked[t] ?? 0)))) }) },
  // Saturday
  { id: 'lateshift', tier: 'minor', name: 'Late Shift', icon: '🥱', description: `Every post: +${X.lateShiftSleep}% sleepiness`,
    effect: (b) => ({ hooks: { label: '🥱 Late Shift', sleepFlat: () => b.bosses.lateShiftSleep } }) },
  { id: 'slump', tier: 'minor', name: 'Saturday Slump', icon: '😑', description: `Every post: [both] [mult:${X.slumpMult}] (rounded down)`,
    effect: (b) => ({ hooks: cut('😑 Saturday Slump', b.bosses.slumpMult) }) },
];
/** Tonight's boss effect (none without a boss) */
export const bossEffect = (id: BossId | null, b: Balance, save: SaveData): BossEffect => (id ? BOSS_MAP[id].effect(b, save) : {});

export const BOSS_MAP = Object.fromEntries(BOSSES.map((b) => [b.id, b])) as Record<BossId, BossDef>;

/** Random boss order for a run (each boss of that tier once, one per week). */
export function bossOrderFor(seed: number, weeks = BASE.run.weeks, tier: BossTier = 'major'): BossId[] {
  const rng = rngFor(seed, tier === 'major' ? 'bosses' : 'minor-bosses');
  const ids = BOSSES.filter((b) => b.tier === tier).map((b) => b.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids.slice(0, weeks);
}

/** Banner / card colour: Saturday orange, Sunday red */
export const BOSS_TIER_COLOR: Record<BossTier, string> = { minor: '#f08a24', major: '#e53935' };
