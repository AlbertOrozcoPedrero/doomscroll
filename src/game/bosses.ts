/**
 * Weekend bosses. Saturday has a minor (easier) boss, Sunday the real one. Each run draws one of
 * each per week (no repeats), in a random (seeded) order.
 */
import { BASE } from './balance';
import { rngFor } from './rng';
import { BossId, BossTier } from './types';

export interface BossDef {
  id: BossId;
  tier: BossTier;
  name: string;
  icon: string;
  description: string;
}

// Numbers live in balance.ts → bosses (descriptions are built from them).
const X = BASE.bosses;
const pct = (v: number) => `${Math.round(v * 100)}%`;
const times = (m: number) => (m === 2 ? 'twice as fast' : `×${m} as fast`);

export const BOSSES: BossDef[] = [
  // Sunday
  { id: 'muted', tier: 'major', name: 'Group Chat Muted', icon: '🔇', description: `Only your ${X.mutedActive} leftmost friends work tonight (drag the ones you want to the front)` },
  { id: 'lowpower', tier: 'major', name: 'Low Power Mode', icon: '🪫', description: `Battery drains ${times(X.lowPowerBatteryMult)}` },
  { id: 'burnout', tier: 'major', name: 'Sunday Burnout', icon: '😵', description: `Every post: [both] [mult:${X.burnoutMult}] (rounded down)` },
  { id: 'fatigue', tier: 'major', name: 'Algorithm Fatigue', icon: '🥱', description: `[both] −${pct(X.fatiguePerSeen)} per post of that category you saw this week (min ${pct(X.fatigueFloor)})` },
  { id: 'overexposed', tier: 'major', name: 'Overexposed', icon: '📵', description: `[both] −${pct(X.overexposedPerLike)} per post of that category you liked this week (min ${pct(X.overexposedFloor)})` },
  // Saturday
  { id: 'adbreak', tier: 'minor', name: 'Ad Break', icon: '📺', description: `[type:ads] show up ×${X.adBreakMult} as often` },
  { id: 'lateshift', tier: 'minor', name: 'Late Shift', icon: '🥱', description: `Every post: +${X.lateShiftSleep}% sleepiness` },
  { id: 'slump', tier: 'minor', name: 'Saturday Slump', icon: '😑', description: `Every post: [both] [mult:${X.slumpMult}] (rounded down)` },
  { id: 'dimscreen', tier: 'minor', name: 'Dim Screen', icon: '🔅', description: `Battery drains ×${X.dimBatteryMult} as fast` },
  { id: 'quietchat', tier: 'minor', name: 'Friends Busy', icon: '💤', description: "No sharing tonight (your friends' effects still work)" },
];
export const BOSS_MAP = Object.fromEntries(BOSSES.map((b) => [b.id, b])) as Record<BossId, BossDef>;

/** Random boss order for a run (each boss of that tier once, one per week). */
/** Bosses no longer rolled (deck redesign): Ad Break (ads more often) and Friends Busy (no sharing); their code stays */
export const OFF_BOSSES: BossId[] = ['adbreak', 'quietchat'];

/** Bosses about the battery (Low Power Mode, Dim Screen): not rolled while the battery is off (feature flag).
 *  With fewer bosses than weeks, they repeat (bossFor goes round the order). */
export const BATTERY_BOSSES: BossId[] = ['lowpower', 'dimscreen'];

/** Is this boss in the game right now (rolled, listed)? Not the retired ones, nor the battery ones with the battery off */
export const bossInGame = (id: BossId, b = BASE) => !OFF_BOSSES.includes(id) && (b.features.battery || !BATTERY_BOSSES.includes(id));

export function bossOrderFor(seed: number, weeks = BASE.run.weeks, tier: BossTier = 'major'): BossId[] {
  const rng = rngFor(seed, tier === 'major' ? 'bosses' : 'minor-bosses');
  const ids = BOSSES.filter((b) => b.tier === tier && bossInGame(b.id)).map((b) => b.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids.slice(0, weeks);
}

/** Banner / card colour: Saturday orange, Sunday red */
export const BOSS_TIER_COLOR: Record<BossTier, string> = { minor: '#f08a24', major: '#e53935' };
