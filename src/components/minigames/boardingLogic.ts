/**
 * Final Boarding: a crowd of followers runs to the plane. Pairs of gates change how many there are, things in the way
 * keep some behind, and the plane has a number of seats to fill. x goes from -1 to 1 across the way; z is how far.
 */
import type { Balance } from '../../game/balance';
import type { Rng } from '../../game/rng';
import { tr } from '../../i18n';

export type BoardingConfig = Balance['playables']['boarding'];
export interface Op {
  kind: '+' | '-' | 'x' | '/';
  n: number;
  why: string;
}
export type Block = 'trolley' | 'wet' | 'tour';
export interface Boarding {
  t: number;
  z: number;
  x: number;
  /** where the finger wants it */
  want: number;
  n: number;
  gates: { z: number; ops: [Op, Op]; took?: 0 | 1 }[];
  blocks: { z: number; x: number; kind: Block; hit?: boolean }[];
  /** moving walkways: from, to, and which side */
  walks: { from: number; to: number; side: 0 | 1 }[];
  end: number;
  seats: number;
  /** what just happened to the crowd, for the number that pops up */
  pop: { by: number; at: number } | null;
  /** at the plane: how many are in, and since when */
  boarded: number;
  since: number | null;
  result: 'won' | 'lost' | null;
}

export const GAP = 36;
const FIRST = 34;
export const WIDTH: Record<Block, number> = { trolley: 0.27, wet: 0.17, tour: 0.4 };
/** a tour group walks towards you */
const TOUR_SPEED = 4;
const STEER = 3.4;
const STEER_WALK = 1.5;
/** passengers a second through the door */
const BOARD = 26;

export const apply = (n: number, op: Op) => Math.max(0, op.kind === '+' ? n + op.n : op.kind === '-' ? n - op.n : op.kind === 'x' ? n * op.n : Math.floor(n / op.n));
export const crowdR = (n: number) => Math.min(0.46, 0.1 + 0.035 * Math.sqrt(n));

const PLUS = [tr('tour bus'), tr('group chat'), tr('free wifi')];
const MINUS = [tr('lost passport'), tr('passport line'), tr('duty free')];
const from = <T,>(rng: Rng, l: T[]) => l[Math.floor(rng() * l.length)];

export function newBoarding(cfg: BoardingConfig, rng: Rng): Boarding {
  const gates: Boarding['gates'] = [];
  const blocks: Boarding['blocks'] = [];
  for (let i = 0; i < cfg.gates; i++) {
    const z = FIRST + i * GAP;
    const plus = (): Op => ({ kind: '+', n: 5 + Math.floor(rng() * 4) * 2 + i, why: from(rng, PLUS) });
    const twice: Op = { kind: 'x', n: 2, why: tr('group photo') };
    const bad = (): Op => (rng() < 0.45 ? { kind: '/', n: 2, why: tr('middle seat') } : { kind: '-', n: 4 + i * 2, why: from(rng, MINUS) });
    // every third pair is two good ones: which is better depends on how many you are
    const good = i % 3 === 1 ? twice : plus();
    const other = i % 3 === 2 ? twice : bad();
    gates.push({ z, ops: rng() < 0.5 ? [good, other] : [other, good] });
    if (i === cfg.gates - 1) break;
    for (const dz of [13, 24]) {
      const kind: Block = i > 0 && dz === 13 && i % 2 === 0 ? 'tour' : rng() < 0.55 ? 'trolley' : 'wet';
      const w = 1 - WIDTH[kind];
      blocks.push({ z: z + dz + (kind === 'tour' ? 8 : 0), x: (rng() * 2 - 1) * w, kind });
    }
  }
  const walks = [1, 4].filter((i) => i < cfg.gates - 1).map((i) => ({ from: FIRST + i * GAP + 6, to: FIRST + (i + 1) * GAP - 6, side: (rng() < 0.5 ? 0 : 1) as 0 | 1 }));
  // the most you could bring, taking the best side every time
  let best = [cfg.start];
  for (const g of gates) best = [Math.max(...best.flatMap((n) => g.ops.map((op) => apply(n, op))))];
  return { t: 0, z: 0, x: 0, want: 0, n: cfg.start, gates, blocks, walks, end: FIRST + (cfg.gates - 1) * GAP + 26, seats: Math.max(10, Math.round(best[0] * cfg.seats)), pop: null, boarded: 0, since: null, result: null };
}

export function steer(s: Boarding, x: number) {
  s.want = Math.max(-1, Math.min(1, x));
}
export const onWalkway = (s: Boarding) => s.walks.some((w) => s.z >= w.from && s.z <= w.to && (w.side ? s.x > 0 : s.x < 0));

export function stepBoarding(s: Boarding, dt: number, cfg: BoardingConfig) {
  if (s.result) return;
  s.t += dt;
  if (s.since !== null) {
    s.boarded = Math.min(s.n, s.seats, Math.floor((s.t - s.since) * BOARD));
    if (s.boarded >= Math.min(s.n, s.seats)) s.result = s.boarded >= s.seats ? 'won' : 'lost';
    return;
  }
  const walk = onWalkway(s);
  const room = 1 - crowdR(s.n);
  const want = Math.max(-room, Math.min(room, s.want));
  const max = (walk ? STEER_WALK : STEER) * dt;
  s.x += Math.max(-max, Math.min(max, want - s.x));
  s.z += cfg.speed * (walk ? cfg.walkway : 1) * dt;
  const set = (n: number) => {
    s.pop = { by: n - s.n, at: s.t };
    s.n = n;
  };
  for (const g of s.gates)
    if (g.took === undefined && s.z >= g.z) {
      g.took = s.x < 0 ? 0 : 1;
      set(apply(s.n, g.ops[g.took]));
    }
  for (const b of s.blocks) {
    if (b.kind === 'tour' && b.z - s.z < 60) b.z -= TOUR_SPEED * dt;
    if (b.hit !== undefined || s.z < b.z) continue;
    const r = crowdR(s.n);
    const over = Math.min(s.x + r, b.x + WIDTH[b.kind]) - Math.max(s.x - r, b.x - WIDTH[b.kind]);
    b.hit = over > 0.04;
    if (b.hit) set(s.n - Math.min(s.n, Math.max(1, Math.round(s.n * Math.min(1, over / (2 * r)) * cfg.hit))));
  }
  if (s.n <= 0) s.result = 'lost';
  else if (s.z >= s.end) s.since = s.t;
}
