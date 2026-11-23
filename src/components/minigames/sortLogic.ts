/**
 * Feed Sort (a water-sort puzzle with posts), as pure functions (no React).
 *
 * A few feeds, each holding up to `depth` posts (index 0 = bottom, last = top, the newest post).
 * Tap a feed, then another: its top posts of one category move over, as many as fit, but only onto an
 * empty feed or onto a post of the same category. Won when every feed is empty or full of one category.
 * Only good categories. Boards are rolled until the shortest solution is minMoves–maxMoves moves.
 */
import type { Balance } from '../../game/balance';
import type { TypeId } from '../../game/types';
import { TYPES } from '../../game/content';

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
  moves: number;
  /** shortest solution of the starting board */
  par: number;
}

const top = <T>(a: T[]): T | undefined => a[a.length - 1];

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
const typeOf = (x: SortPost | TypeId): TypeId => (typeof x === 'string' ? x : x.type);

/** Every feed empty or full of one category */
export const isSorted = (feeds: (SortPost | TypeId)[][], depth: number) =>
  feeds.every((f) => f.length === 0 || (f.length === depth && f.every((p) => typeOf(p) === typeOf(f[0]))));

/** A feed that's done: full, one category */
export const feedDone = (f: SortPost[], depth: number) => f.length === depth && f.every((p) => p.type === f[0].type);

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
export function sortPath(feeds: TypeId[][], depth: number, limit = 60000): [number, number][] | null {
  const key = (f: TypeId[][]) => f.map((x) => x.join(',')).sort().join('|');
  if (isSorted(feeds, depth)) return [];
  const seen = new Set([key(feeds)]);
  let layer: { f: TypeId[][]; path: [number, number][] }[] = [{ f: feeds, path: [] }];
  while (layer.length) {
    const next: typeof layer = [];
    for (const { f, path } of layer) {
      for (let i = 0; i < f.length; i++)
        for (let j = 0; j < f.length; j++) {
          const n = pourCount(f, depth, i, j);
          if (!n) continue;
          // pointless: a whole one-category feed into an empty one
          if (f[j].length === 0 && n === f[i].length) continue;
          const g = f.map((x) => x.slice());
          g[j].push(...g[i].splice(g[i].length - n, n));
          const p: [number, number][] = [...path, [i, j]];
          if (isSorted(g, depth)) return p;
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
export const solveSort = (feeds: TypeId[][], depth: number) => sortPath(feeds, depth)?.length ?? -1;

const shuffle = <T>(rng: () => number, a: T[]): T[] => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

export function newSort(cfg: SortConfig, rng: () => number): SortState {
  const kinds = shuffle(rng, GOOD.slice()).slice(0, cfg.kinds);
  let best: { feeds: TypeId[][]; par: number } | null = null;
  for (let tries = 0; tries < 300; tries++) {
    const pool = shuffle(rng, kinds.flatMap((t) => Array<TypeId>(cfg.depth).fill(t)));
    const feeds: TypeId[][] = [];
    for (let i = 0; i < cfg.kinds; i++) feeds.push(pool.slice(i * cfg.depth, (i + 1) * cfg.depth));
    for (let i = 0; i < cfg.empty; i++) feeds.push([]);
    // no feed starts done, and no feed is topped by a long run of one category (too easy)
    if (feeds.some((f) => f.length && f.every((t) => t === f[0]))) continue;
    const par = solveSort(feeds, cfg.depth);
    if (par < 0) continue;
    const fit = par >= cfg.minMoves && par <= cfg.maxMoves;
    const dist = (p: number) => (p < cfg.minMoves ? cfg.minMoves - p : Math.max(0, p - cfg.maxMoves));
    if (!best || dist(par) < dist(best.par)) best = { feeds, par };
    if (fit) break;
  }
  let id = 0;
  return { depth: cfg.depth, feeds: best!.feeds.map((f) => f.map((type) => ({ id: id++, type }))), moves: 0, par: best!.par };
}

/** The types only (for the solver) */
export const sortTypes = (s: SortState): TypeId[][] => s.feeds.map((f) => f.map((p) => p.type));
