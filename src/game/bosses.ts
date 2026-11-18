/** Sunday bosses. Each run uses all three, in a random (seeded) order. */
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
  return ids;
}

