/**
 * Order Up!: customers sit down at four tables and want something from the counter. Taps queue up: at a dish the waiter
 * picks it up (once it's ready), at a table they put down what that customer wants. On a 360 × 700 board.
 */
import type { Balance } from '../../game/balance';
import type { Rng } from '../../game/rng';

export type OrderConfig = Balance['playables']['orderUp'];
export interface Customer {
  /** the how-many-th one */
  n: number;
  /** what's still missing */
  wants: string[];
  /** seconds left, of how many */
  left: number;
  of: number;
  critic: boolean;
  /** served or left angry, and when */
  mood: 'waiting' | 'happy' | 'angry';
  at: number;
}
export type Stop = { kind: 'dish'; i: number } | { kind: 'table'; i: number };
export interface Order {
  t: number;
  tables: { c: Customer | null; next: number }[];
  counter: { dish: string; ready: number }[];
  hands: string[];
  me: { x: number; y: number; dir: 1 | -1; moving: boolean };
  queue: Stop[];
  came: number;
  served: number;
  angry: number;
  combo: { n: number; at: number };
  result: 'won' | 'lost' | null;
}

export const TABLES = [{ x: 84, y: 304 }, { x: 276, y: 304 }, { x: 84, y: 512 }, { x: 276, y: 512 }];
export const SLOT_X = [51, 137, 223, 309];
const COUNTER_Y = 582;
/** how long a served or angry customer stays */
export const LEAVE_S = 1.1;
const CARRY = 2;
const QUEUE = 5;
export const placeOf = (s: Stop) => (s.kind === 'dish' ? { x: SLOT_X[s.i], y: COUNTER_Y } : { x: 180 + (TABLES[s.i].x < 180 ? -14 : 14), y: TABLES[s.i].y + 26 });

export function newOrder(cfg: OrderConfig, dishes: string[]): Order {
  return {
    t: 0,
    tables: [0.2, 1.4, 3.2, 5.5].map((next) => ({ c: null, next })),
    counter: dishes.slice(0, 4).map((dish) => ({ dish, ready: 0 })),
    hands: [],
    me: { x: 180, y: COUNTER_Y, dir: 1, moving: false },
    queue: [],
    came: 0,
    served: 0,
    angry: 0,
    combo: { n: 0, at: -99 },
    result: null,
  };
}

export function tapStop(s: Order, stop: Stop) {
  const last = s.queue[s.queue.length - 1];
  if (s.result || s.queue.length >= QUEUE || (last && last.kind === stop.kind && last.i === stop.i)) return;
  s.queue.push(stop);
}

function sit(s: Order, cfg: OrderConfig, rng: Rng): Customer {
  const n = ++s.came;
  const critic = n === cfg.critic;
  const k = Math.min(1, (n - 1) / (cfg.goal - 1));
  const first = Math.floor(rng() * 4);
  const picks = critic ? [first, (first + 1 + Math.floor(rng() * 3)) % 4] : [first];
  const of = (cfg.patienceStart + (cfg.patienceEnd - cfg.patienceStart) * k) * (critic ? cfg.criticPatience * 2 : 1);
  return { n, wants: picks.map((i) => s.counter[i].dish), left: of, of, critic, mood: 'waiting', at: s.t };
}

/** At a stop: true once it's done there (a dish that isn't ready yet: wait for it) */
function serve(s: Order, stop: Stop, cfg: OrderConfig): boolean {
  if (stop.kind === 'dish') {
    const d = s.counter[stop.i];
    if (d.ready > s.t) return false;
    // hands full: the oldest one goes back
    if (s.hands.length >= CARRY) s.hands.shift();
    s.hands.push(d.dish);
    d.ready = s.t + cfg.restock;
    return true;
  }
  const c = s.tables[stop.i].c;
  if (!c || c.mood !== 'waiting') return true;
  for (const w of [...c.wants]) {
    const i = s.hands.indexOf(w);
    if (i < 0) continue;
    s.hands.splice(i, 1);
    c.wants.splice(c.wants.indexOf(w), 1);
  }
  if (c.wants.length) return true;
  c.mood = 'happy';
  c.at = s.t;
  s.served++;
  s.combo = { n: s.t - s.combo.at <= cfg.comboS ? s.combo.n + 1 : 1, at: s.t };
  if (s.combo.n > 1) for (const { c: o } of s.tables) if (o?.mood === 'waiting') o.left = Math.min(o.of, o.left + cfg.comboBonus);
  return true;
}

export function stepOrder(s: Order, dt: number, cfg: OrderConfig, rng: Rng) {
  if (s.result) return;
  s.t += dt;
  for (const table of s.tables) {
    const c = table.c;
    if (!c) {
      if (s.t >= table.next) table.c = sit(s, cfg, rng);
    } else if (c.mood === 'waiting') {
      c.left -= dt;
      if (c.left <= 0) {
        c.mood = 'angry';
        c.at = s.t;
        s.angry++;
      }
    } else if (s.t - c.at > LEAVE_S) {
      table.c = null;
      table.next = s.t + 0.5 + rng();
    }
  }
  let go = cfg.speed * dt;
  s.me.moving = false;
  while (s.queue.length && go > 0) {
    const to = placeOf(s.queue[0]);
    const dist = Math.hypot(to.x - s.me.x, to.y - s.me.y);
    if (dist > go) {
      s.me.x += ((to.x - s.me.x) * go) / dist;
      s.me.y += ((to.y - s.me.y) * go) / dist;
      if (Math.abs(to.x - s.me.x) > 2) s.me.dir = to.x > s.me.x ? 1 : -1;
      s.me.moving = true;
      break;
    }
    [s.me.x, s.me.y] = [to.x, to.y];
    go -= dist;
    if (!serve(s, s.queue[0], cfg)) break;
    s.queue.shift();
  }
  if (s.served >= cfg.goal) s.result = 'won';
  else if (s.angry >= cfg.maxAngry || s.t >= cfg.seconds) s.result = 'lost';
}
