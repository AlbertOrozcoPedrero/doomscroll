/** Sunday bosses. Each run draws one per week (no repeats), in a random (seeded) order. */
import { BASE } from './balance';
import { rngFor } from './rng';
import { BossId } from './types';

export interface BossDef {
  id: BossId;
  name: string;
  icon: string;
  description: string;
}

// Numbers live in balance.ts → bosses (descriptions are built from them).
const X = BASE.bosses;
const pct = (v: number) => `${Math.round(v * 100)}%`;
const times = (m: number) => (m === 2 ? 'twice as fast' : `×${m} as fast`);

export const BOSSES: BossDef[] = [
  { id: 'muted', name: 'Group Chat Muted', icon: '🔇', description: 'Your friends have no effect tonight' },
  { id: 'lowpower', name: 'Low Power Mode', icon: '🪫', description: `Battery drains ${times(X.lowPowerBatteryMult)}` },
  { id: 'burnout', name: 'Sunday Burnout', icon: '😵', description: `Every post: [see] [mult:${X.burnoutMult}] · [like] [mult:${X.burnoutMult}] (rounded down)` },
  { id: 'fatigue', name: 'Algorithm Fatigue', icon: '🥱', description: `[see] −${pct(X.fatiguePerSeen)} · [like] −${pct(X.fatiguePerSeen)} per post of that category you saw this week (min ${pct(X.fatigueFloor)})` },
  { id: 'overexposed', name: 'Overexposed', icon: '📵', description: `[see] −${pct(X.overexposedPerLike)} · [like] −${pct(X.overexposedPerLike)} per post of that category you liked this week (min ${pct(X.overexposedFloor)})` },
];
export const BOSS_MAP = Object.fromEntries(BOSSES.map((b) => [b.id, b])) as Record<BossId, BossDef>;

/** Random boss order for a run (each boss once, one per week). */
export function bossOrderFor(seed: number, weeks = BASE.run.weeks): BossId[] {
  const rng = rngFor(seed, 'bosses');
  const ids = BOSSES.map((b) => b.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids.slice(0, weeks);
}

