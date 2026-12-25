/**
 * Bath Time: scrub the mud off three dogs, one after another. Scrubbing tickles: after a while (you can't know when) the dog
 * trembles, and then it shakes. Let go before it does, or you get soaked (and mud splashes back on it). Everything is on a 360 × 700 board.
 */
import type { Balance } from '../../game/balance';
import type { Rng } from '../../game/rng';

export type BathConfig = Balance['playables']['bath'];
export type Mood = 'in' | 'calm' | 'warn' | 'shake' | 'out';
export interface Bath {
  t: number;
  /** which dog (0, 1, 2) */
  dog: number;
  /** what it's doing, and for how long */
  mood: Mood;
  age: number;
  /** how much mud is left on each of SPOTS (1 → 0) */
  mud: number[];
  /** seconds of scrubbing since its last shake, and how many it stands */
  tickle: number;
  limit: number;
  /** the finger, and when it last rubbed */
  finger: { x: number; y: number } | null;
  rubbedAt: number;
  movedAt: number;
  /** times you got soaked, and when the last one was */
  soaked: number;
  soakedAt: number;
  result: 'won' | 'lost' | null;
}

/** the dog's picture: this big, its middle here */
export const DOG = 400;
export const DOG_X = 206;
export const DOG_Y = 412;
/** the mud, as parts of the picture (all above the tub's edge) */
export const SPOTS: [number, number][] = [[0.54, 0.4], [0.44, 0.52], [0.65, 0.52], [0.54, 0.63], [0.42, 0.75], [0.65, 0.75], [0.53, 0.8]];
export const SPOT_R = 38;
export const IN_S = 0.6;
export const OUT_S = 0.9;
export const SHAKE_S = 0.9;

/** it won't sit still: how far off the middle it is */
export const squirm = (s: Bath) => (s.mood === 'warn' || s.mood === 'shake' ? 0 : Math.sin(s.t * (1.5 + 0.5 * s.dog)) * 24);
export const spotAt = (s: Bath, i: number) => ({ x: DOG_X + squirm(s) + (SPOTS[i][0] - 0.5) * DOG, y: DOG_Y + (SPOTS[i][1] - 0.5) * DOG });

const rollLimit = (cfg: BathConfig, dog: number, rng: Rng) => (cfg.calm[0] + rng() * (cfg.calm[1] - cfg.calm[0])) * cfg.twitchier ** dog;

export function newBath(cfg: BathConfig, rng: Rng): Bath {
  return { t: 0, dog: 0, mood: 'in', age: 0, mud: SPOTS.map(() => 1), tickle: 0, limit: rollLimit(cfg, 0, rng), finger: null, rubbedAt: -9, movedAt: 0, soaked: 0, soakedAt: -9, result: null };
}

/** The finger is down here (null: let go). Moving it over the mud rubs it off; holding it still does nothing. */
export function touch(s: Bath, to: { x: number; y: number } | null, cfg: BathConfig) {
  const from = s.finger;
  s.finger = s.result ? null : to;
  if (!from) s.movedAt = s.t;
  if (!from || !to || s.result || (s.mood !== 'calm' && s.mood !== 'warn')) return;
  const d = Math.hypot(to.x - from.x, to.y - from.y);
  // (only on the dog: rubbing the wall doesn't tickle)
  if (d > 0 && SPOTS.some((_, i) => Math.hypot(spotAt(s, i).x - to.x, spotAt(s, i).y - to.y) < SPOT_R * 1.5)) s.rubbedAt = s.t;
  // (a fast finger jumps: rub along the way; past `fast` it doesn't clean any quicker)
  const real = Math.min(d, Math.max(0, s.t - s.movedAt) * cfg.fast + 6);
  s.movedAt = s.t;
  const steps = Math.max(1, Math.ceil(d / 12));
  for (let k = 1; k <= steps; k++) {
    const x = from.x + ((to.x - from.x) * k) / steps;
    const y = from.y + ((to.y - from.y) * k) / steps;
    for (let i = 0; i < s.mud.length; i++) {
      const p = spotAt(s, i);
      if (Math.hypot(p.x - x, p.y - y) < SPOT_R) s.mud[i] = Math.max(0, s.mud[i] - real / steps / cfg.rub);
    }
  }
}

const go = (s: Bath, mood: Mood) => {
  s.mood = mood;
  s.age = 0;
};

export function stepBath(s: Bath, dt: number, cfg: BathConfig, rng: Rng) {
  if (s.result) return;
  s.t += dt;
  s.age += dt;
  if (s.mood === 'in' && s.age >= IN_S) go(s, 'calm');
  else if (s.mood === 'calm') {
    // (fingers report their moves in bursts: a short gap is still scrubbing)
    if (s.finger && s.t - s.rubbedAt < 0.2) s.tickle += dt;
    if (s.mud.every((m) => m <= 0)) {
      if (s.dog === cfg.dogs - 1) s.result = 'won';
      else go(s, 'out');
    } else if (s.tickle >= s.limit) go(s, 'warn');
  } else if (s.mood === 'warn' && s.age >= cfg.warn) {
    go(s, 'shake');
    s.tickle = 0;
    s.limit = rollLimit(cfg, s.dog, rng);
    if (s.finger) {
      s.soaked++;
      s.soakedAt = s.t;
      s.mud = s.mud.map((m) => Math.min(1, m + cfg.splash));
      if (s.soaked >= cfg.maxSoaked) s.result = 'lost';
    }
  } else if (s.mood === 'shake' && s.age >= SHAKE_S) go(s, 'calm');
  else if (s.mood === 'out' && s.age >= OUT_S) {
    s.dog++;
    s.mud = SPOTS.map(() => 1);
    s.tickle = 0;
    s.limit = rollLimit(cfg, s.dog, rng);
    go(s, 'in');
  }
  if (!s.result && s.t >= cfg.seconds) s.result = 'lost';
}
