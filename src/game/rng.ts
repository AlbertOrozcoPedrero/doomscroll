/**
 * Deterministic randomness. A feed slot's content depends only on
 * (night seed, slot index, player state). The same seed and the same choices
 * always produce the same feed, which is what daily community events need.
 */

export type Rng = () => number;

/** 32-bit FNV-1a hash of any number of string/number parts. */
export function hash(...parts: (string | number)[]): number {
  let h = 0x811c9dc5;
  const s = parts.join('|');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const rngFor = (...parts: (string | number)[]) => mulberry32(hash(...parts));

export const randInt = (rng: Rng, min: number, max: number) => Math.floor(rng() * (max - min + 1)) + min;
export const pick = <T>(rng: Rng, arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)];

export function weightedPick<T>(rng: Rng, items: readonly T[], weights: readonly number[]): T {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

/** Seed for a player's regular night. */
export const nightSeed = (playerSeed: number, day: number) => hash('night', playerSeed, day);

/** Same seed for everyone on a given UTC date, for future daily community events. */
export const dailySeed = (isoDate: string) => hash('daily', isoDate);

export const newPlayerSeed = () => Math.floor(Math.random() * 2 ** 31);
