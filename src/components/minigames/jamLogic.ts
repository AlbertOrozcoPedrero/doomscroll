/**
 * Post Jam (Unblock Me / Rush Hour with posts), as pure functions (no React).
 *
 * A square board (size × size). Blocks are 1 cell thick and 2–3 long, lying across (h) or standing (v);
 * each only slides along its own length. One good post (2 across, on the exit row) has to get out through
 * the hole in the right wall; the bad posts are in the way. Coordinates: r from the top, c from the left;
 * a block's (r, c) is its top-left cell. Boards are rolled until the shortest solution is
 * minMoves–maxMoves slides (one slide = one block moved any distance).
 */
import type { Balance } from '../../game/balance';
import type { TypeId } from '../../game/types';
import { GOOD } from './sortLogic';
import { BOMB_TYPES } from '../../game/minigames';

export type JamConfig = Balance['playables']['postJam'];

export interface Block {
  id: number;
  r: number;
  c: number;
  len: number;
  dir: 'h' | 'v';
  good: boolean;
  type: TypeId;
}
export interface JamState {
  size: number;
  /** the row with the hole (on the right wall) */
  exitRow: number;
  /** blocks[0] is the good post */
  blocks: Block[];
  moves: number;
  par: number;
  won: boolean;
}

const BAD: TypeId[] = [...BOMB_TYPES];

const cellsOf = (b: Pick<Block, 'r' | 'c' | 'len' | 'dir'>) =>
  Array.from({ length: b.len }, (_, i) => (b.dir === 'h' ? [b.r, b.c + i] : [b.r + i, b.c]) as [number, number]);

function occupancy(size: number, blocks: Block[], skip = -1): boolean[][] {
  const g = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  for (const b of blocks) if (b.id !== skip) for (const [r, c] of cellsOf(b)) g[r][c] = true;
  return g;
}

/** How far a block can slide: [lowest, highest] start position along its axis (c for h, r for v) */
export function slideRange(s: JamState, id: number): [number, number] {
  const b = s.blocks.find((x) => x.id === id)!;
  const g = occupancy(s.size, s.blocks, id);
  const free = (p: number) => (b.dir === 'h' ? !g[b.r][p] : !g[p][b.c]);
  const pos = b.dir === 'h' ? b.c : b.r;
  let lo = pos;
  while (lo - 1 >= 0 && free(lo - 1)) lo--;
  let hi = pos;
  while (hi + b.len < s.size && free(hi + b.len)) hi++;
  return [lo, hi];
}

/** Slide a block to a new start position (clamped to where it can go). Mutates `s`; true if it moved. */
export function slideTo(s: JamState, id: number, to: number): boolean {
  if (s.won) return false;
  const b = s.blocks.find((x) => x.id === id)!;
  const [lo, hi] = slideRange(s, id);
  const p = Math.max(lo, Math.min(hi, Math.round(to)));
  const pos = b.dir === 'h' ? b.c : b.r;
  if (p === pos) return false;
  if (b.dir === 'h') b.c = p;
  else b.r = p;
  s.moves++;
  if (b.good && b.c + b.len === s.size) s.won = true;
  return true;
}

/** A shortest solution as [block id, new position] slides (breadth-first over block positions), or null */
export function jamPath(size: number, blocks: Block[], limit = 40000): [number, number][] | null {
  const n = blocks.length;
  const fixed = blocks.map((b) => (b.dir === 'h' ? b.r : b.c));
  const start = blocks.map((b) => (b.dir === 'h' ? b.c : b.r));
  const goal = size - blocks[0].len;
  if (start[0] === goal) return [];
  const seen = new Set([start.join(',')]);
  let layer: { pos: number[]; path: [number, number][] }[] = [{ pos: start, path: [] }];
  while (layer.length) {
    const next: typeof layer = [];
    for (const { pos, path } of layer) {
      const g = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
      for (let i = 0; i < n; i++)
        for (let k = 0; k < blocks[i].len; k++) {
          if (blocks[i].dir === 'h') g[fixed[i]][pos[i] + k] = true;
          else g[pos[i] + k][fixed[i]] = true;
        }
      for (let i = 0; i < n; i++) {
        const b = blocks[i];
        const free = (p: number) => (b.dir === 'h' ? !g[fixed[i]][p] : !g[p][fixed[i]]);
        const targets: number[] = [];
        for (let p = pos[i] - 1; p >= 0 && free(p); p--) targets.push(p);
        for (let p = pos[i] + 1; p + b.len - 1 < size && free(p + b.len - 1); p++) targets.push(p);
        for (const p of targets) {
          const step: [number, number][] = [...path, [b.id, p]];
          if (i === 0 && p === goal) return step;
          const q = pos.slice();
          q[i] = p;
          const k = q.join(',');
          if (seen.has(k)) continue;
          seen.add(k);
          next.push({ pos: q, path: step });
        }
      }
      if (seen.size > limit) return null;
    }
    layer = next;
  }
  return null;
}
/** Shortest solution in slides, or -1 */
export const solveJam = (size: number, blocks: Block[]) => jamPath(size, blocks)?.length ?? -1;

/**
 * Is the good post's way out held shut by a chain? True when at least one post in its way can't get off the
 * exit row in a single slide (something else has to move first). Boards without a chain feel like
 * "move each blocker once, done", even with many moves.
 */
export function chained(s: Pick<JamState, 'size' | 'exitRow' | 'blocks'>): boolean {
  const good = s.blocks[0];
  const st = { ...s, moves: 0, par: 0, won: false } as JamState;
  const inWay = s.blocks.filter((b) => b.dir === 'v' && b.c >= good.c + good.len && b.r <= s.exitRow && b.r + b.len > s.exitRow);
  return inWay.some((b) => {
    const [lo, hi] = slideRange(st, b.id);
    // a start position from lo..hi that doesn't cover the exit row
    for (let p = lo; p <= hi; p++) if (p > s.exitRow || p + b.len <= s.exitRow) return false;
    return true;
  });
}

export function newJam(cfg: JamConfig, rng: () => number): JamState {
  const size = cfg.size;
  const exitRow = Math.floor((size - 1) / 2);
  const ri = (lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));
  // how far a board is from what we want: shortest solution in range, enough different posts to move, a chain
  const score = (blocks: Block[], path: [number, number][]) => {
    const par = path.length;
    const d = par < cfg.minMoves ? cfg.minMoves - par : Math.max(0, par - cfg.maxMoves);
    const distinct = new Set(path.map((x) => x[0])).size;
    return d * 2 + Math.max(0, cfg.minDistinct - distinct) + (chained({ size, exitRow, blocks }) ? 0 : 1);
  };
  let best: { blocks: Block[]; par: number; score: number } | null = null;
  for (let tries = 0; tries < 600; tries++) {
    const good: Block = { id: 0, r: exitRow, c: ri(0, 1), len: 2, dir: 'h', good: true, type: GOOD[ri(0, GOOD.length - 1)] };
    const blocks: Block[] = [good];
    for (let k = 0, guard = 0; blocks.length <= cfg.blocks && guard < 200; guard++) {
      const len = rng() < 0.3 ? 3 : 2;
      // nothing lies across the exit row: it could never get out of the way
      const dir: Block['dir'] = rng() < 0.55 ? 'v' : 'h';
      const r = dir === 'h' ? ri(0, size - 1) : ri(0, size - len);
      const c = dir === 'h' ? ri(0, size - len) : ri(0, size - 1);
      if (dir === 'h' && r === exitRow) continue;
      const nb: Block = { id: blocks.length, r, c, len, dir, good: false, type: BAD[k++ % BAD.length] };
      const g = occupancy(size, blocks);
      if (cellsOf(nb).some(([y, x]) => g[y][x])) continue;
      blocks.push(nb);
    }
    if (blocks.length <= cfg.blocks) continue;
    // cheap filter first: most random boards are far too easy
    if (!chained({ size, exitRow, blocks }) && best && best.score === 0) continue;
    const path = jamPath(size, blocks);
    if (!path || path.length < 1) continue;
    const sc = score(blocks, path);
    if (!best || sc < best.score) best = { blocks, par: path.length, score: sc };
    if (sc === 0) break;
  }
  return { size, exitRow, blocks: best!.blocks, moves: 0, par: best!.par, won: false };
}
