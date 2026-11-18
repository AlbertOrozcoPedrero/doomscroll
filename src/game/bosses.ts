/** Sunday bosses. Each run draws one per week (no repeats), in a random (seeded) order. */
import { rngFor } from './rng';
import { BossId } from './types';

export interface BossDef {
  id: BossId;
  name: string;
  icon: string;
  description: string;
}

export const BOSSES: BossDef[] = [
  { id: 'muted', name: 'Group Chat Muted', icon: '🔇', description: 'Your friends have no effect tonight' },
  { id: 'lowpower', name: 'Low Power Mode', icon: '🪫', description: 'Battery drains twice as fast' },
  { id: 'burnout', name: 'Sunday Burnout', icon: '😵', description: 'All 🧠 you gain is halved (rounded down)' },
  { id: 'fatigue', name: 'Algorithm Fatigue', icon: '🥱', description: 'Each category gives −3% per post of it you saw this week (min 50%)' },
  { id: 'overexposed', name: 'Overexposed', icon: '📵', description: 'Each category gives −15% per post of it you liked this week (min 25%)' },
];
export const BOSS_MAP = Object.fromEntries(BOSSES.map((b) => [b.id, b])) as Record<BossId, BossDef>;

/** Random boss order for a run (each boss once). */
export function bossOrderFor(seed: number): BossId[] {
  const rng = rngFor(seed, 'bosses');
  const ids = BOSSES.map((b) => b.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids.slice(0, 3);
}

/** Boss tuning (how hard the week-memory bosses bite). */
export const FATIGUE_PER_SEEN = 0.03;
export const FATIGUE_FLOOR = 0.5;
export const OVEREXPOSED_PER_LIKE = 0.15;
export const OVEREXPOSED_FLOOR = 0.25;

