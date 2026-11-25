/**
 * Post Crush (match-3 with posts), as pure functions (no React).
 *
 * A grid of posts (rows × cols, row 0 at the top). Swap two neighbouring good posts: if that lines up 3 or
 * more of one category in a row or column, they're liked (cleared), the posts above fall down and new ones
 * drop in from the top; new lines clear too (cascades). A swap that lines nothing up is undone.
 *
 * Bad posts (Your ex, Ads, Doom news) can't be swapped or matched: they just sit in the grid (and fall like
 * the rest). A line cleared right next to one (up, down, left or right) makes it explode: it clears the 3 × 3
 * square around it, and every post cleared counts as a like. A bad post caught in a blast explodes too
 * (chain reaction). The board starts with `badStart` of them; new posts are bad at `badChance`, never more
 * than `badMax` on the board. It never starts with a line and always has a move (else it's reshuffled).
 */
import type { Balance } from '../../game/balance';
import type { TypeId } from '../../game/types';
import { GOOD } from './sortLogic';
import { BOMB_TYPES } from '../../game/minigames';

export type CrushConfig = Balance['playables']['postCrush'];

const BAD: TypeId[] = [...BOMB_TYPES];

export interface Gem {
  id: number;
  type: TypeId;
  bad: boolean;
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
  badChance: number;
  badMax: number;
}
export interface Cell {
  r: number;
  c: number;
}
/** One step of clearing: the line cells, the bad posts that blew up, and everything that goes */
export interface Clear {
  lines: Cell[];
  blasts: Cell[];
  cells: Cell[];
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

const badGem = (s: CrushState, rng: () => number, from: number): Gem => ({ id: s.nextId++, type: BAD[Math.floor(rng() * BAD.length)], bad: true, from });
export const badCount = (s: CrushState) => s.grid.reduce((n, row) => n + row.filter((g) => g.bad).length, 0);

/** Fill a board top-left to bottom-right without making any line, then drop in `bad` bad posts */
function fill(s: CrushState, rng: () => number, bad: number) {
  for (let tries = 0; tries < 50; tries++) {
    const g: Gem[][] = [];
    for (let r = 0; r < s.rows; r++) {
      g.push([]);
      for (let c = 0; c < s.cols; c++) {
        const ok = s.kinds.filter((t) => !makesLine(g, r, c, t));
        const type = ok[Math.floor(rng() * ok.length)];
        g[r].push({ id: s.nextId++, type, bad: false, from: r - s.rows });
      }
    }
    s.grid = g;
    // bad posts away from the top row, not touching each other
    const spots = shuffle(rng, Array.from({ length: (s.rows - 1) * s.cols }, (_, i) => ({ r: 1 + Math.floor(i / s.cols), c: i % s.cols })));
    let placed = 0;
    for (const p of spots) {
      if (placed >= bad) break;
      if (around(s, p).some((q) => g[q.r][q.c].bad)) continue;
      g[p.r][p.c] = badGem(s, rng, p.r - s.rows);
      placed++;
    }
    if (hasMove(s)) return;
  }
}

export function newCrush(cfg: CrushConfig, rng: () => number): CrushState {
  const s: CrushState = { rows: cfg.rows, cols: cfg.cols, kinds: shuffle(rng, GOOD.slice()).slice(0, cfg.kinds), grid: [], nextId: 0, cleared: 0, badChance: cfg.badChance, badMax: cfg.badMax };
  fill(s, rng, cfg.badStart);
  return s;
}

const inside = (s: CrushState, p: Cell) => p.r >= 0 && p.c >= 0 && p.r < s.rows && p.c < s.cols;
/** The 3 × 3 square around a cell (inside the board), the cell itself included */
const around = (s: CrushState, p: Cell): Cell[] => {
  const out: Cell[] = [];
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (inside(s, { r: p.r + dr, c: p.c + dc })) out.push({ r: p.r + dr, c: p.c + dc });
  return out;
};

/** Every cell in a line of 3+ good posts of one category */
export function findLines(s: CrushState): Cell[] {
  const hit = new Set<string>();
  const g = s.grid;
  const same = (a: Gem, b: Gem) => !a.bad && !b.bad && a.type === b.type;
  for (let r = 0; r < s.rows; r++)
    for (let c = 0; c < s.cols; ) {
      let e = c + 1;
      while (e < s.cols && same(g[r][e], g[r][c])) e++;
      if (e - c >= 3) for (let k = c; k < e; k++) hit.add(`${r},${k}`);
      c = e;
    }
  for (let c = 0; c < s.cols; c++)
    for (let r = 0; r < s.rows; ) {
      let e = r + 1;
      while (e < s.rows && same(g[e][c], g[r][c])) e++;
      if (e - r >= 3) for (let k = r; k < e; k++) hit.add(`${k},${c}`);
      r = e;
    }
  return [...hit].map((k) => {
    const [r, c] = k.split(',').map(Number);
    return { r, c };
  });
}

/** What the lines on the board clear: the lines, plus the blasts of every bad post next to them (chains included) */
export function findClear(s: CrushState): Clear {
  const lines = findLines(s);
  const key = (p: Cell) => `${p.r},${p.c}`;
  const gone = new Map(lines.map((p) => [key(p), p]));
  const blasts: Cell[] = [];
  const lit = new Set<string>();
  const queue: Cell[] = [];
  const light = (p: Cell) => {
    if (!inside(s, p) || !s.grid[p.r][p.c].bad || lit.has(key(p))) return;
    lit.add(key(p));
    queue.push(p);
  };
  for (const p of lines) for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) light({ r: p.r + dr, c: p.c + dc });
  while (queue.length) {
    const b = queue.shift()!;
    blasts.push(b);
    for (const q of around(s, b)) {
      gone.set(key(q), q);
      light(q); // a bad post in the blast blows up too
    }
  }
  return { lines, blasts, cells: [...gone.values()] };
}

export const adjacent = (a: Cell, b: Cell) => Math.abs(a.r - b.r) + Math.abs(a.c - b.c) === 1;

export function swapCells(s: CrushState, a: Cell, b: Cell) {
  const t = s.grid[a.r][a.c];
  s.grid[a.r][a.c] = s.grid[b.r][b.c];
  s.grid[b.r][b.c] = t;
}

/** Can these two be swapped at all? (neighbours, both good posts) */
export const canSwap = (s: CrushState, a: Cell, b: Cell) => inside(s, a) && inside(s, b) && adjacent(a, b) && !s.grid[a.r][a.c].bad && !s.grid[b.r][b.c].bad;

/** Would swapping these two line something up? */
export function swapMatches(s: CrushState, a: Cell, b: Cell): boolean {
  if (!canSwap(s, a, b)) return false;
  swapCells(s, a, b);
  const ok = findLines(s).length > 0;
  swapCells(s, a, b);
  return ok;
}

/** Every swap that lines something up */
export function allMoves(s: CrushState): [Cell, Cell][] {
  const out: [Cell, Cell][] = [];
  for (let r = 0; r < s.rows; r++)
    for (let c = 0; c < s.cols; c++) {
      if (swapMatches(s, { r, c }, { r, c: c + 1 })) out.push([{ r, c }, { r, c: c + 1 }]);
      if (swapMatches(s, { r, c }, { r: r + 1, c })) out.push([{ r, c }, { r: r + 1, c }]);
    }
  return out;
}
/** A swap that lines something up, if there is one */
export const findMove = (s: CrushState): [Cell, Cell] | null => allMoves(s)[0] ?? null;
export const hasMove = (s: CrushState) => findMove(s) !== null;

/** Clear these cells, let the rest fall and drop new posts in from the top. Mutates `s`. */
export function collapse(s: CrushState, cells: Cell[], rng: () => number) {
  const gone = new Set(cells.map((p) => `${p.r},${p.c}`));
  s.cleared += gone.size;
  let bad = badCount(s) - cells.filter((p) => s.grid[p.r][p.c].bad).length;
  for (let c = 0; c < s.cols; c++) {
    // what stays, bottom up, with the row it was on (it falls from there)
    const keep: { g: Gem; was: number }[] = [];
    for (let r = s.rows - 1; r >= 0; r--) if (!gone.has(`${r},${c}`)) keep.push({ g: s.grid[r][c], was: r });
    const fresh = s.rows - keep.length;
    for (let r = s.rows - 1, k = 0; r >= 0; r--, k++) {
      if (k < keep.length) {
        s.grid[r][c] = { ...keep[k].g, from: keep[k].was };
      } else if (bad < s.badMax && rng() < s.badChance) {
        bad++;
        s.grid[r][c] = badGem(s, rng, r - fresh);
      } else {
        const type = s.kinds[Math.floor(rng() * s.kinds.length)];
        s.grid[r][c] = { id: s.nextId++, type, bad: false, from: r - fresh };
      }
    }
  }
}

/** No moves left: a fresh board (keeps the score and about as many bad posts) */
export function reshuffle(s: CrushState, rng: () => number) {
  fill(s, rng, Math.min(s.badMax, badCount(s)));
}
