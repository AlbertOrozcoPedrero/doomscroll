/**
 * Doom Crossing (Frogger with posts), as pure functions (no React).
 *
 * A small grid: you start on the bottom row and have to reach the top row. Between them: road lanes where
 * cars (bad posts) drive, each lane in one direction, and barrier rows (a fence or a river) you can only
 * cross at their gaps (a hole in the fence / a bridge). Good posts lie on the board: like them all (step on
 * them) before you can step onto the top row. A car hitting you = lost.
 *
 * Rows are numbered from the top (0 = goal) to the bottom (rows − 1 = start). x is in cells.
 */
import type { Balance } from '../../game/balance';
import type { TypeId } from '../../game/types';
import { BAD_TYPES, GOOD_TYPES, paletteFor } from './look';

export type FrogConfig = Balance['playables']['frogHop'];
export type RowKind = 'goal' | 'start' | 'grass' | 'road' | 'fence' | 'river';

export interface Car {
  id: number;
  row: number;
  /** left edge, in cells */
  x: number;
  len: number;
  /** cells per second (negative = to the left) */
  speed: number;
  type: TypeId;
}
export interface Good {
  c: number;
  r: number;
  type: TypeId;
  colors: [string, string];
  liked: boolean;
}
export interface FrogState {
  cols: number;
  rows: RowKind[];
  /** passable columns of each barrier row */
  gaps: Record<number, number[]>;
  cars: Car[];
  goods: Good[];
  frog: { c: number; r: number };
  result: null | 'won' | 'lost';
  /** you tried to step onto the goal before liking every post (the UI flashes the lock) */
  locked: number;
  hops: number;
}

/** The board, top (goal) to bottom (start): roads in pairs, a barrier between each pair */
const LAYOUT: RowKind[] = ['goal', 'road', 'road', 'fence', 'road', 'road', 'fence', 'road', 'start'];

const randInt = (rng: () => number, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));

export function newFrog(cfg: FrogConfig, rng: () => number): FrogState {
  const cols = cfg.cols;
  // each barrier is a fence or a river, at random
  const rows = LAYOUT.map((k) => (k === 'fence' && rng() < 0.5 ? 'river' : k));
  const gaps: Record<number, number[]> = {};
  rows.forEach((k, r) => {
    if (k !== 'fence' && k !== 'river') return;
    const g: number[] = [];
    while (g.length < cfg.gaps) {
      const c = randInt(rng, 0, cols - 1);
      if (!g.some((x) => Math.abs(x - c) < 2)) g.push(c);
    }
    gaps[r] = g.sort((a, b) => a - b);
  });
  const cars: Car[] = [];
  let id = 0;
  rows.forEach((k, r) => {
    if (k !== 'road') return;
    const dir = rng() < 0.5 ? -1 : 1;
    const speed = dir * (cfg.speedMin + rng() * (cfg.speedMax - cfg.speedMin));
    const n = cfg.carsPerLane;
    const span = cols + 2;
    for (let i = 0; i < n; i++) {
      const len = rng() < 0.35 ? 2 : 1;
      cars.push({ id: id++, row: r, x: (i * span) / n + rng() * 0.8 - 1, len, speed, type: BAD_TYPES[Math.floor(rng() * BAD_TYPES.length)] });
    }
  });
  // good posts: on road cells (never two on one cell), spread over the board
  const roadRows = rows.map((k, r) => (k === 'road' ? r : -1)).filter((r) => r >= 0);
  const goods: Good[] = [];
  for (let i = 0; i < cfg.goods; i++) {
    let c = 0;
    let r = 0;
    do {
      r = roadRows[(i + Math.floor(rng() * roadRows.length)) % roadRows.length];
      c = randInt(rng, 0, cols - 1);
    } while (goods.some((g) => g.c === c && g.r === r));
    const type = GOOD_TYPES[Math.floor(rng() * GOOD_TYPES.length)];
    goods.push({ c, r, type, colors: paletteFor(rng, type, false), liked: false });
  }
  return { cols, rows, gaps, cars, goods, frog: { c: Math.floor(cols / 2), r: rows.length - 1 }, result: null, locked: 0, hops: 0 };
}

/** Is a car covering the frog's cell (its centre)? */
export const hitBy = (s: FrogState): Car | undefined => {
  const fx = s.frog.c + 0.5;
  return s.cars.find((car) => car.row === s.frog.r && fx > car.x + 0.12 && fx < car.x + car.len - 0.12);
};

/** Move the cars by `dt` seconds (they wrap around), then check if one hit you. Mutates `s`. */
export function stepFrog(s: FrogState, dt: number): FrogState {
  if (s.result) return s;
  for (const car of s.cars) {
    car.x += car.speed * dt;
    if (car.speed > 0 && car.x > s.cols) car.x -= s.cols + car.len + 1;
    if (car.speed < 0 && car.x + car.len < 0) car.x += s.cols + car.len + 1;
  }
  if (s.locked > 0) s.locked = Math.max(0, s.locked - dt);
  if (hitBy(s)) s.result = 'lost';
  return s;
}

export type Dir = 'up' | 'down' | 'left' | 'right';
export const allLiked = (s: FrogState) => s.goods.every((g) => g.liked);

/** Hop one cell. Blocked by the edges, by a barrier (except at its gaps) and by the goal while posts are left. */
export function hopFrog(s: FrogState, dir: Dir): boolean {
  if (s.result) return false;
  const c = s.frog.c + (dir === 'left' ? -1 : dir === 'right' ? 1 : 0);
  const r = s.frog.r + (dir === 'up' ? -1 : dir === 'down' ? 1 : 0);
  if (c < 0 || c >= s.cols || r < 0 || r >= s.rows.length) return false;
  const k = s.rows[r];
  if ((k === 'fence' || k === 'river') && !s.gaps[r].includes(c)) return false;
  if (k === 'goal' && !allLiked(s)) {
    s.locked = 0.6;
    return false;
  }
  s.frog = { c, r };
  s.hops++;
  const g = s.goods.find((x) => x.c === c && x.r === r && !x.liked);
  if (g) g.liked = true;
  if (hitBy(s)) s.result = 'lost';
  else if (k === 'goal') s.result = 'won';
  return true;
}
