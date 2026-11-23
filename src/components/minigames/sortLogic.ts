/**
 * Feed Sort (a water-sort puzzle with posts), as pure functions (no React).
 *
 * A few feeds, each holding up to `depth` posts (index 0 = bottom, last = top, the newest post).
 * Each of the first `kinds` feeds is for one category (`want`); the others are spare feeds (`want` null).
 * Tap a feed, then another: its top posts of one category move over, as many as fit, but only onto an
 * empty feed or onto a post of the same category (any feed can hold anything on the way). Won when every
 * category's feed is full of that category (so the spare feeds end up empty).
 * Only good categories. Boards are rolled until the shortest solution is minMoves–maxMoves moves.
 */
import type { Balance } from '../../game/balance';
import { TYPES } from '../../game/content';
import type { TypeId } from '../../game/types';

/** the good categories (look.tsx has the same list; this file stays free of React Native) */
export const GOOD: TypeId[] = TYPES.filter((t) => t.positive).map((t) => t.id);

export type SortConfig = Balance['playables']['feedSort'];

export interface SortPost {
  id: number;
  type: TypeId;
}
export interface SortState {
  depth: number;
  feeds: SortPost[][];
  /** the category each feed is for (null = a spare feed) */
  want: (TypeId | null)[];
  moves: number;
  /** shortest solution of the starting board */
  par: number;
}

const top = <T>(a: T[]): T | undefined => a[a.length - 1];
const typeOf = (x: SortPost | TypeId): TypeId => (typeof x === 'string' ? x : x.type);

/** How many posts would move from `from` to `to` (0 = not allowed) */
export function pourCount(feeds: (SortPost | TypeId)[][], depth: number, from: number, to: number): number {
  if (from === to) return 0;
  const a = feeds[from].map(typeOf);
  const b = feeds[to].map(typeOf);
  if (!a.length || b.length >= depth) return 0;
  const t = top(a)!;
  if (b.length && top(b) !== t) return 0;
  let run = 0;
  for (let i = a.length - 1; i >= 0 && a[i] === t; i--) run++;
  return Math.min(run, depth - b.length);
}

/** This feed is done: full of the category it's for */
export const feedDone = (f: (SortPost | TypeId)[], depth: number, want: TypeId | null) => !!want && f.length === depth && f.every((p) => typeOf(p) === want);

/** Every category's feed full of that category */
export const isSorted = (feeds: (SortPost | TypeId)[][], depth: number, want: (TypeId | null)[]) =>
  feeds.every((f, i) => (want[i] ? feedDone(f, depth, want[i]) : f.length === 0));

/** Move the top posts from one feed to another. Returns how many moved (0 = not allowed). Mutates `s`. */
export function pour(s: SortState, from: number, to: number): number {
  const n = pourCount(s.feeds, s.depth, from, to);
  if (!n) return 0;
  const moved = s.feeds[from].splice(s.feeds[from].length - n, n);
  s.feeds[to].push(...moved);
  s.moves++;
  return n;
}

/** A shortest solution as [from, to] moves (breadth-first), or null if none within `limit` states */
export function sortPath(feeds: TypeId[][], depth: number, want: (TypeId | null)[], limit = 80000): [number, number][] | null {
  // category feeds are told apart by what they're for; spare feeds are interchangeable
  const key = (f: TypeId[][]) => {
    const spare: string[] = [];
    const own: string[] = [];
    f.forEach((x, i) => (want[i] ? own : spare).push(x.join(',')));
    return own.join('|') + '#' + spare.sort().join('|');
  };
  if (isSorted(feeds, depth, want)) return [];
  const seen = new Set([key(feeds)]);
  let layer: { f: TypeId[][]; path: [number, number][] }[] = [{ f: feeds, path: [] }];
  while (layer.length) {
    const next: typeof layer = [];
    for (const { f, path } of layer) {
      for (let i = 0; i < f.length; i++)
        for (let j = 0; j < f.length; j++) {
          const n = pourCount(f, depth, i, j);
          if (!n) continue;
          const g = f.map((x) => x.slice());
          g[j].push(...g[i].splice(g[i].length - n, n));
          const p: [number, number][] = [...path, [i, j]];
          if (isSorted(g, depth, want)) return p;
          const k = key(g);
          if (seen.has(k)) continue;
          seen.add(k);
          if (seen.size > limit) return null;
          next.push({ f: g, path: p });
        }
    }
    layer = next;
  }
  return null;
}
/** Shortest solution in moves, or -1 */
export const solveSort = (feeds: TypeId[][], depth: number, want: (TypeId | null)[]) => sortPath(feeds, depth, want)?.length ?? -1;

const shuffle = <T>(rng: () => number, a: T[]): T[] => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

export function newSort(cfg: SortConfig, rng: () => number): SortState {
  const kinds = shuffle(rng, GOOD.slice()).slice(0, cfg.kinds);
  const want: (TypeId | null)[] = [...kinds, ...Array<null>(cfg.empty).fill(null)];
  let best: { feeds: TypeId[][]; par: number } | null = null;
  const dist = (p: number) => (p < cfg.minMoves ? cfg.minMoves - p : Math.max(0, p - cfg.maxMoves));
  for (let tries = 0; tries < 300; tries++) {
    const pool = shuffle(rng, kinds.flatMap((t) => Array<TypeId>(cfg.depth).fill(t)));
    const feeds: TypeId[][] = [];
    for (let i = 0; i < cfg.kinds; i++) feeds.push(pool.slice(i * cfg.depth, (i + 1) * cfg.depth));
    for (let i = 0; i < cfg.empty; i++) feeds.push([]);
    // no feed starts all one category (too easy)
    if (feeds.some((f) => f.length && f.every((t) => t === f[0]))) continue;
    const par = solveSort(feeds, cfg.depth, want);
    if (par < 0) continue;
    if (!best || dist(par) < dist(best.par)) best = { feeds, par };
    if (dist(par) === 0) break;
  }
  let id = 0;
  return { depth: cfg.depth, want, feeds: best!.feeds.map((f) => f.map((type) => ({ id: id++, type }))), moves: 0, par: best!.par };
}

/** The types only (for the solver) */
export const sortTypes = (s: SortState): TypeId[][] => s.feeds.map((f) => f.map((p) => p.type));
