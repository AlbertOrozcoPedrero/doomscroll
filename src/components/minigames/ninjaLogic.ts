/**
 * Feed Ninja's rules, as pure functions (no React): throw balls, move them, slice them.
 * The component only runs `stepNinja` every frame, feeds swipe segments to `sliceNinja` and draws.
 * Coordinates are screen pixels; time in seconds.
 */
import type { Balance } from '../../game/balance';
import type { TypeId } from '../../game/types';
import { paletteFor, rollType } from './look';

export type NinjaConfig = Balance['playables']['feedNinja'];

export interface Ball {
  id: number;
  type: TypeId;
  bomb: boolean;
  colors: [string, string];
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  spin: number;
  angle: number;
  state: 'flying' | 'sliced' | 'boom' | 'dropped';
  /** seconds since it was sliced / blew up (pieces fade out) */
  since: number;
  /** the slice's direction (radians): the halves fly apart across it */
  cut: number;
}

export interface NinjaState {
  t: number;
  nextWave: number;
  balls: Ball[];
  spawnedGood: number;
  sliced: number;
  bombs: number;
  nextId: number;
  result: null | 'won' | 'lost';
  /** the last good ball that fell without being sliced */
  dropped: number | null;
  /** good balls dropped (each is a strike, like a bomb) */
  missed: number;
}

export const newNinja = (): NinjaState => ({ t: 0, nextWave: 0.4, balls: [], spawnedGood: 0, sliced: 0, bombs: 0, nextId: 0, result: null, dropped: null, missed: 0 });
/** Strikes so far: bombs sliced + good balls dropped */
export const ninjaStrikes = (s: NinjaState) => s.bombs + s.missed;

const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.min(1, Math.max(0, t));
/** how far into the round (0 → 1): drives speed, wave size and bombs */
export const progress = (s: NinjaState, cfg: NinjaConfig) => s.spawnedGood / cfg.good;
const speed = (s: NinjaState, cfg: NinjaConfig) => lerp(1, cfg.speedEnd, progress(s, cfg));

/** Throw one ball from below the screen: it peaks somewhere in the top half and lands back on screen. */
function launch(s: NinjaState, cfg: NinjaConfig, rng: () => number, W: number, H: number, bomb: boolean): Ball {
  const m = speed(s, cfg);
  const g = cfg.gravity * H * m * m;
  const r = cfg.radius * W;
  const x0 = W * (0.12 + rng() * 0.76);
  const y0 = H + r;
  // rise to between 45% and 85% of the screen height
  const h = H * (0.45 + rng() * 0.4) + r;
  const vy = -Math.sqrt(2 * g * h);
  const flight = (2 * -vy) / g;
  const land = W * (0.15 + rng() * 0.7);
  const type = rollType(rng, bomb);
  return {
    id: s.nextId++,
    type,
    bomb,
    colors: paletteFor(rng, type, bomb),
    x: x0,
    y: y0,
    vx: (land - x0) / flight,
    vy,
    r,
    spin: (rng() * 2 - 1) * 4,
    angle: 0,
    state: 'flying',
    since: 0,
    cut: 0,
  };
}

/** Advance the game by `dt` seconds (mutates and returns `s`). */
export function stepNinja(s: NinjaState, dt: number, cfg: NinjaConfig, rng: () => number, W: number, H: number): NinjaState {
  if (s.result) return s;
  s.t += dt;
  const m = speed(s, cfg);
  const g = cfg.gravity * H * m * m;
  for (const b of s.balls) {
    b.vy += g * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.angle += b.spin * dt;
    if (b.state !== 'flying') b.since += dt;
  }
  // a good ball that falls off the bottom unsliced is a strike
  for (const fell of s.balls.filter((b) => b.state === 'flying' && !b.bomb && b.vy > 0 && b.y - b.r > H)) {
    fell.state = 'dropped';
    s.dropped = fell.id;
    s.missed++;
  }
  if (ninjaStrikes(s) >= cfg.maxStrikes) {
    s.result = 'lost';
    return s;
  }
  s.balls = s.balls.filter((b) => !(b.vy > 0 && b.y - b.r * 2 > H) && b.since < 1.2);
  // throw the next wave
  if (s.t >= s.nextWave && s.spawnedGood - s.missed < cfg.good) {
    const p = progress(s, cfg);
    const n = 1 + Math.floor(rng() * lerp(cfg.perWaveStart, cfg.perWaveEnd, p));
    let goods = 0;
    for (let i = 0; i < n; i++) {
      // never a wave of only bombs; never more good balls than are left
      const bomb = (goods > 0 || i < n - 1) && rng() < lerp(cfg.bombStart, cfg.bombEnd, p);
      if (!bomb && s.spawnedGood - s.missed >= cfg.good) continue;
      if (!bomb) {
        s.spawnedGood++;
        goods++;
      }
      s.balls.push(launch(s, cfg, rng, W, H, bomb));
    }
    s.nextWave = s.t + lerp(cfg.waveStart, cfg.waveEnd, p) * (0.75 + rng() * 0.5);
  }
  if (s.sliced >= cfg.good) s.result = 'won';
  return s;
}

/** Shortest distance from point (px, py) to the segment a → b */
export function segmentDistance(ax: number, ay: number, bx: number, by: number, px: number, py: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
  return Math.hypot(ax + t * dx - px, ay + t * dy - py);
}

/** A swipe moved from a to b: slice every flying ball it crosses. Returns what it hit. */
export function sliceNinja(s: NinjaState, cfg: NinjaConfig, ax: number, ay: number, bx: number, by: number): { good: number; bombs: number } {
  const hit = { good: 0, bombs: 0 };
  if (s.result) return hit;
  for (const b of s.balls) {
    if (b.state !== 'flying' || segmentDistance(ax, ay, bx, by, b.x, b.y) > b.r) continue;
    b.cut = Math.atan2(by - ay, bx - ax);
    if (b.bomb) {
      b.state = 'boom';
      s.bombs++;
      hit.bombs++;
    } else {
      b.state = 'sliced';
      s.sliced++;
      hit.good++;
    }
  }
  if (ninjaStrikes(s) >= cfg.maxStrikes) s.result = 'lost';
  else if (s.sliced >= cfg.good) s.result = 'won';
  return hit;
}
