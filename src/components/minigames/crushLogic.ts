/**
 * Post Crush (match-3 with posts), as pure functions (no React).
 *
 * A grid of good posts (rows × cols, row 0 at the top). Swap two neighbours: if that lines up 3 or more
 * of one category in a row or column, they're liked (cleared), the posts above fall down and new ones
 * drop in from the top; new lines clear too (cascades). A swap that lines nothing up is undone.
 * The board never starts with a line and always has a move (else it's reshuffled).
 */
import type { Balance } from '../../game/balance';
import type { TypeId } from '../../game/types';
import { GOOD } from './sortLogic';

export type CrushConfig = Balance['playables']['postCrush'];

export interface Gem {
  id: number;
  type: TypeId;
  /** the row it fell from (for the drop animation; negative = from above the board) */
  from: number;
}
export interface CrushState {
  rows: number;
  cols: number;
  kinds: TypeId[];
  grid: Gem[][];
  nextId: number;
  cleared: number;
}
export interface Cell {
  r: number;
  c: number;
}

const shuffle = <T>(rng: () => number, a: T[]): T[] => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const makesLine = (g: (Gem | null)[][], r: number, c: number, t: TypeId) =>
  (c >= 2 && g[r][c - 1]?.type === t && g[r][c - 2]?.type === t) || (r >= 2 && g[r - 1]?.[c]?.type === t && g[r - 2]?.[c]?.type === t);

/** Fill a board top-left to bottom-right without making any line */
function fill(s: CrushState, rng: () => number) {
  for (let tries = 0; tries < 50; tries++) {
    const g: Gem[][] = [];
    for (let r = 0; r < s.rows; r++) {
      g.push([]);
      for (let c = 0; c < s.cols; c++) {
        const ok = s.kinds.filter((t) => !makesLine(g, r, c, t));
        const type = ok[Math.floor(rng() * ok.length)];
        g[r].push({ id: s.nextId++, type, from: r - s.rows });
      }
    }
    s.grid = g;
    if (hasMove(s)) return;
  }
}

export function newCrush(cfg: CrushConfig, rng: () => number): CrushState {
  const s: CrushState = { rows: cfg.rows, cols: cfg.cols, kinds: shuffle(rng, GOOD.slice()).slice(0, cfg.kinds), grid: [], nextId: 0, cleared: 0 };
  fill(s, rng);
  return s;
}

/** Every cell in a line of 3+ */
export function findLines(s: CrushState): Cell[] {
  const hit = new Set<string>();
  const g = s.grid;
  for (let r = 0; r < s.rows; r++)
    for (let c = 0; c < s.cols; ) {
      let e = c + 1;
      while (e < s.cols && g[r][e].type === g[r][c].type) e++;
      if (e - c >= 3) for (let k = c; k < e; k++) hit.add(`${r},${k}`);
      c = e;
    }
  for (let c = 0; c < s.cols; c++)
    for (let r = 0; r < s.rows; ) {
      let e = r + 1;
      while (e < s.rows && g[e][c].type === g[r][c].type) e++;
      if (e - r >= 3) for (let k = r; k < e; k++) hit.add(`${k},${c}`);
      r = e;
    }
  return [...hit].map((k) => {
    const [r, c] = k.split(',').map(Number);
    return { r, c };
  });
}

export const adjacent = (a: Cell, b: Cell) => Math.abs(a.r - b.r) + Math.abs(a.c - b.c) === 1;
const inside = (s: CrushState, p: Cell) => p.r >= 0 && p.c >= 0 && p.r < s.rows && p.c < s.cols;

export function swapCells(s: CrushState, a: Cell, b: Cell) {
  const t = s.grid[a.r][a.c];
  s.grid[a.r][a.c] = s.grid[b.r][b.c];
  s.grid[b.r][b.c] = t;
}

/** Would swapping these two line something up? */
export function swapMatches(s: CrushState, a: Cell, b: Cell): boolean {
  if (!inside(s, a) || !inside(s, b) || !adjacent(a, b)) return false;
  swapCells(s, a, b);
  const ok = findLines(s).length > 0;
  swapCells(s, a, b);
  return ok;
}

/** A swap that lines something up, if there is one */
export function findMove(s: CrushState): [Cell, Cell] | null {
  for (let r = 0; r < s.rows; r++)
    for (let c = 0; c < s.cols; c++) {
      if (swapMatches(s, { r, c }, { r, c: c + 1 })) return [{ r, c }, { r, c: c + 1 }];
      if (swapMatches(s, { r, c }, { r: r + 1, c })) return [{ r, c }, { r: r + 1, c }];
    }
  return null;
}
export const hasMove = (s: CrushState) => findMove(s) !== null;

/** Clear these cells, let the rest fall and drop new posts in from the top. Mutates `s`. */
export function collapse(s: CrushState, cells: Cell[], rng: () => number) {
  const gone = new Set(cells.map((p) => `${p.r},${p.c}`));
  s.cleared += gone.size;
  for (let c = 0; c < s.cols; c++) {
    // what stays, bottom up, with the row it was on (it falls from there)
    const keep: { g: Gem; was: number }[] = [];
    for (let r = s.rows - 1; r >= 0; r--) if (!gone.has(`${r},${c}`)) keep.push({ g: s.grid[r][c], was: r });
    const fresh = s.rows - keep.length;
    for (let r = s.rows - 1, k = 0; r >= 0; r--, k++) {
      if (k < keep.length) {
        s.grid[r][c] = { ...keep[k].g, from: keep[k].was };
      } else {
        // new posts stack above the board, in order
        const type = s.kinds[Math.floor(rng() * s.kinds.length)];
        s.grid[r][c] = { id: s.nextId++, type, from: r - fresh };
      }
    }
  }
}

/** Resting: every post where it is (no drop animation) */
export const settle = (s: CrushState) => s.grid.forEach((row, r) => row.forEach((g, c) => (row[c] = { ...g, from: r })));

/** No moves left: a fresh board (keeps the score) */
export function reshuffle(s: CrushState, rng: () => number) {
  fill(s, rng);
}
