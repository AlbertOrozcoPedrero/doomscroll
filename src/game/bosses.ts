/**
 * Bosses: each one bends a rule of the hands for a night (redone 2026-12-26), every third night. Minor (easier) and major
 * ones take turns (run.ts bossTier), drawn in a random (seeded) order, no repeats.
 */
import { Balance, BASE, BossRules } from './balance';
import { SUITS } from './deck';
import type { Hooks } from './hooks';
import { rngFor } from './rng';
import { BossId, BossTier, SaveData, TypeId } from './types';

/**
 * What a boss does to a night, worked out once when the night starts (engine.ctxFromSave). The engine never
 * checks which boss it is: it plays by the balance the boss leaves (`balance.tonight`: its rules for scoring hands).
 */
export interface BossEffect {
  /** Tonight's balance, after your friends' rules and your hands' levels */
  balance?: (b: Balance) => Balance;
  /** Your hits' levels don't count */
  noLevels?: boolean;
  /** Hooks, run after the location's */
  hooks?: Hooks;
}

export interface BossDef {
  id: BossId;
  tier: BossTier;
  name: string;
  icon: string;
  description: string;
  /** Its effect on tonight (`b`: the run's balance, `save`: the run, for bosses that remember what you did) */
  effect: (b: Balance, save: SaveData) => BossEffect;
  /** What it remembers: posts seen / liked per category since the last boss */
  memory?: 'seen' | 'liked';
}

// Numbers live in balance.ts → bosses (descriptions are built from them).
const X = BASE.bosses;
const part = (v: number) => (v === 0.5 ? 'half' : v === 0.25 ? 'a quarter' : `×${v}`);
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** A boss that only changes how hands score */
const rules = (tonight: BossRules): BossEffect => ({ balance: (b) => ({ ...b, tonight }) });

/** The category you liked most since the last boss (none yet: the one your feed has most of) */
export function topLiked(save: Pick<SaveData, 'weekLiked' | 'deck'>): TypeId {
  const n = (t: TypeId) => (save.weekLiked?.[t] ?? 0) * 1000 + (save.deck ?? []).filter((c) => c.type === t).length;
  return [...SUITS].sort((a, z) => n(z) - n(a))[0];
}

export const BOSSES: BossDef[] = [
  // Major
  { id: 'shadowban', tier: 'major', name: 'Shadowban', icon: '🔇', memory: 'liked', description: 'The category you liked most since the last boss scores nothing',
    effect: (_b, save) => rules({ banned: topLiked(save) }) },
  { id: 'nofilter', tier: 'major', name: 'No Filter', icon: '📸', description: 'Rarities, filters and hashtags do nothing',
    effect: () => rules({ noLayers: true }) },
  { id: 'ghosted', tier: 'major', name: 'Ghosted', icon: '💀', description: X.ghosted === 1 ? 'Your last friend is off, and one more after each hit' : `Your last ${X.ghosted} friends are off, and one more after each hit`,
    effect: (b) => rules({ friendsOff: b.bosses.ghosted }) },
  { id: 'repost', tier: 'major', name: 'Repost Police', icon: '🔁', description: `A kind of hit you already made on this target scores ${part(X.repost)}`,
    effect: (b) => rules({ repeat: b.bosses.repost }) },
  { id: 'flopera', tier: 'major', name: 'Flop Era', icon: '🪫', description: "Your hits' levels don't count",
    effect: () => ({ noLevels: true }) },
  { id: 'earlynight', tier: 'major', name: 'Bedtime', icon: '🌙', description: `${X.fewerHands * BASE.hand.size} likes fewer`,
    effect: (b) => ({ balance: (t) => ({ ...t, start: { ...t.start, hands: Math.max(1, t.start.hands - b.bosses.fewerHands) } }) }) },
  // Minor
  { id: 'badsignal', tier: 'minor', name: 'Bad Signal', icon: '📵', description: "No saves, and you can't see the next posts",
    effect: () => ({ balance: (t) => ({ ...t, start: { ...t.start, saves: 0 }, foresee: { ...t.foresee, max: 0 } }) }) },
  { id: 'coldstart', tier: 'minor', name: 'Cold Start', icon: '💤', description: `Your first hit scores ${part(X.firstHand)}`,
    effect: (b) => rules({ firstHand: b.bosses.firstHand }) },
  { id: 'adbreak', tier: 'minor', name: 'Ad Break', icon: '📺', description: `${plural(X.moreBad, 'more bad post')} in your feed`,
    effect: (b) => rules({ moreBad: b.bosses.moreBad }) },
  { id: 'sorethumb', tier: 'minor', name: 'Sore Thumb', icon: '⏭', description: X.skips === 0.5 ? 'Half the skips' : `Skips ×${X.skips}`,
    effect: (b) => ({ balance: (t) => ({ ...t, sleep: { ...t.sleep, skips: Math.ceil(t.sleep.skips * b.bosses.skips) } }) }) },
  { id: 'loweffort', tier: 'minor', name: 'Low Effort', icon: '😑', description: `Hits below a Triple Double score ${part(X.lowEffort)}`,
    effect: (b) => rules({ belowFull: b.bosses.lowEffort }) },
];
/** Tonight's boss effect (none without a boss) */
export const bossEffect = (id: BossId | null, b: Balance, save: SaveData): BossEffect => (id ? BOSS_MAP[id].effect(b, save) : {});

export const BOSS_MAP = Object.fromEntries(BOSSES.map((b) => [b.id, b])) as Record<BossId, BossDef>;

/** What tonight's boss does, with the category it has banned */
export const bossText = (id: BossId, banned?: TypeId) => `${BOSS_MAP[id].description}${banned ? `: [type:${banned}]` : ''}`;

/** Random boss order for a run (each boss of that tier once). */
export function bossOrderFor(seed: number, tier: BossTier = 'major'): BossId[] {
  const rng = rngFor(seed, tier === 'major' ? 'bosses' : 'minor-bosses');
  const ids = BOSSES.filter((b) => b.tier === tier).map((b) => b.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
}

/** Banner / card colour: minor orange, major red */
export const BOSS_TIER_COLOR: Record<BossTier, string> = { minor: '#f08a24', major: '#e53935' };
