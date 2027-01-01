/**
 * Event triggers. Effects can react to what happens in a night through a CLOSED
 * list of actions, so every effect stays bounded, testable and explainable:
 *
 *   event (seen / like / hand / nightStart)
 *     → handlers on hooks, in order (`Hooks.on`)
 *       → Action[] → applyAction (clamped, logged, capped)
 *
 * Rules that keep it solid:
 *  - No chaining: applying an action never dispatches another event.
 *  - Caps: balance.events.maxActionsPerEvent and maxActionsPerNight.
 *  - Determinism: each event gets its own dice (night seed + event counter).
 *  - Values are computed when a post is SEEN, so feed/value actions affect later posts, never the one on screen.
 *  - Run changes (category / feed levels) go to `night.runDelta`: active right away, saved when the night is banked.
 */
import { BASE, type Balance } from './balance';
import { HandId } from './hands';
import { TYPE_MAP } from './content';
import { rngFor, Rng } from './rng';
import { NightBuff, NightState, Post, RunDelta, TypeId } from './types';
import { tr } from '../i18n';

export type GameEvent =
  | { type: 'nightStart' }
  | { type: 'seen'; post: Post; firstOfType: boolean }
  | { type: 'like'; post: Post; firstOfType: boolean }
  /** A hand scored (hands.ts): its kind, its runs' categories, its posts, dopamine × Rush = total; extra = what it added */
  | { type: 'hand'; id: HandId; types: TypeId[]; postIds: string[]; liked: boolean[]; points: number; mult: number; total: number; extra: number };
export type EventType = GameEvent['type'];
export type EventOf<T extends EventType> = Extract<GameEvent, { type: T }>;
export const EVENT_TYPES: EventType[] = ['nightStart', 'seen', 'like', 'hand'];

/** likes: hands (5 likes each) */
export type Charge = 'likes';
export const CHARGES: Charge[] = ['likes'];

/** Everything an event can do. Tonight-only unless it says "run". */
export type Action =
  | { kind: 'dopamine'; amount: number }
  /** ± sleepiness points */
  | { kind: 'sleep'; amount: number }
  | { kind: 'charges'; charge: Charge; amount: number }
  /** + base Seen 🧠 on that category tonight */
  | { kind: 'buff'; type: TypeId; seenAdd: number }
  /** run: category upgrade levels */
  | { kind: 'categoryLevel'; type: TypeId; action: 'see' | 'like'; amount: number }
  /** + a share of tonight's target, in 🧠 */
  | { kind: 'dopamineTarget'; pct: number }
  /** The post on screen becomes rare / viral (its Seen gets the difference now, its Like when you like it) */
  | { kind: 'postRarity'; rarity: 'rare' | 'trending' | 'viral' }
  /** Doubles the 🧠 earned tonight so far, adding at most `max` */
  | { kind: 'doubleEarned'; max: number };
export type ActionKind = Action['kind'];
export const ACTION_KINDS: ActionKind[] = ['dopamine', 'sleep', 'charges', 'buff', 'categoryLevel', 'doubleEarned', 'dopamineTarget', 'postRarity'];

export interface EventState {
  /** The night as it is right now (after earlier handlers of this event) */
  night: NightState;
  /** This event's dice (deterministic) */
  rng: Rng;
}
export type EventHandlers = { [K in EventType]?: (e: EventOf<K>, s: EventState) => Action[] | void };

/** What applyAction needs to know about the run (the engine's Ctx satisfies it). */
export interface ActionCtx {
  b: Balance;
  catSeen: Record<TypeId, number>;
  catLike: Record<TypeId, number>;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const ok = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const validType = (t: unknown): t is TypeId => typeof t === 'string' && t in TYPE_MAP;
/** Category actions never target ads (they'd cancel the ad penalty) */
const feedType = (t: unknown): t is TypeId => validType(t) && t !== 'ads';
/** A usable, non-zero amount */
const amt = (v: unknown): v is number => ok(v) && Math.round(v) !== 0;

// ---------- run levels (save + tonight's delta) ----------
export const catLevel = (actx: ActionCtx, d: RunDelta | undefined, which: 'see' | 'like', t: TypeId) =>
  clamp((which === 'see' ? actx.catSeen : actx.catLike)[t] + ((which === 'see' ? d?.catSeen : d?.catLike)?.[t] ?? 0), 0, actx.b.categoryPerk.maxLevel);

/** Merges a night's run delta into save-like levels (clamped). */
export function applyRunDelta<T extends { catSeen: Record<TypeId, number>; catLike: Record<TypeId, number> }>(
  levels: T,
  d: RunDelta | undefined,
  b: Balance,
): T {
  if (!d) return levels;
  const actx: ActionCtx = { b, catSeen: levels.catSeen, catLike: levels.catLike };
  const map = (rec: Record<TypeId, number>, f: (t: TypeId) => number) =>
    Object.fromEntries((Object.keys(rec) as TypeId[]).map((t) => [t, f(t)])) as Record<TypeId, number>;
  return {
    ...levels,
    catSeen: map(levels.catSeen, (t) => catLevel(actx, d, 'see', t)),
    catLike: map(levels.catLike, (t) => catLevel(actx, d, 'like', t)),
  };
}

// ---------- describing ----------
const signed = (v: number) => (v >= 0 ? `+${v}` : `−${Math.abs(v)}`);

/** Token text for an action ("[see] [type:pets] [+10] tonight"). */
export function describeAction(a: Action): string {
  switch (a.kind) {
    case 'dopamine':
      return a.amount >= 0 ? `[+${a.amount}]` : `−${Math.abs(a.amount)} 🧠`;
    case 'sleep':
      return tr`${signed(a.amount)}% sleepiness`;
    case 'charges':
      return tr`${signed(a.amount * BASE.hand.size)} [like:Likes] on this target`;
    case 'buff':
      return tr`[see] [type:${a.type}] [+${a.seenAdd}] on this target`;
    case 'categoryLevel':
      return tr`[${a.action}] [type:${a.type}] ${signed(a.amount)} level`;
    case 'dopamineTarget':
      return tr`+${Math.round(a.pct * 100)}% of the target 🧠`;
    case 'postRarity':
      return a.rarity === 'rare' ? tr('This post went [post:rare]') : a.rarity === 'trending' ? tr('This post went [post:trending]') : a.rarity === 'viral' ? tr('This post went [post:viral]') : tr('This post went common');
    case 'doubleEarned':
      return tr`Your 🧠 doubled (max [+${a.max}])`;
  }
}

// ---------- applying ----------
export interface ApplyOpts {
  /** Counts toward the night's event cap (events do; direct rewards don't) */
  counted?: boolean;
  /** Write it to the night's "Triggered" log (default yes). (off: what a post itself gives, not a trigger) */
  log?: boolean;
}

/**
 * Adds to a run delta, clamped when written (so +1 at max is refused and a later −1 still counts):
 * the stored delta always keeps base + delta inside [lo, hi].
 */
const addDelta = (rec: Partial<Record<TypeId, number>> | undefined, t: TypeId, base: number, v: number, lo: number, hi: number) => {
  const cur = rec?.[t] ?? 0;
  const next = clamp(base + cur + v, lo, hi) - base;
  return next === cur ? null : { ...rec, [t]: next };
};

/**
 * Applies one action. Invalid actions (unknown category, NaN…) do nothing.
 * Never ends the night by itself: the engine checks the end afterwards.
 */
export function applyAction(actx: ActionCtx, night: NightState, a: Action, source: string, opts: ApplyOpts = {}): NightState {
  const { b } = actx;
  let n: NightState | null = null;
  switch (a.kind) {
    case 'dopamine':
      if (amt(a.amount)) n = { ...night, earned: night.earned + Math.round(a.amount) };
      break;
    case 'sleep':
      if (amt(a.amount)) n = { ...night, sleepiness: clamp(night.sleepiness + Math.round(a.amount), 0, 100) };
      break;
    case 'charges': {
      if (!amt(a.amount)) break;
      const v = Math.round(a.amount);
      if (a.charge === 'likes') n = { ...night, likesLeft: Math.max(0, night.likesLeft + v * b.hand.size) };
      break;
    }
    case 'buff':
      if (feedType(a.type) && amt(a.seenAdd)) n = { ...night, buffs: [...night.buffs, { source, type: a.type, seenAdd: Math.round(a.seenAdd) } as NightBuff] };
      break;
    case 'categoryLevel': {
      if (!feedType(a.type) || !amt(a.amount)) break;
      const key = a.action === 'like' ? 'catLike' : 'catSeen';
      const d = addDelta(night.runDelta[key], a.type, actx[key][a.type], Math.round(a.amount), 0, b.categoryPerk.maxLevel);
      if (d) n = { ...night, runDelta: { ...night.runDelta, [key]: d } };
      break;
    }
    case 'doubleEarned': {
      if (!ok(a.max) || a.max <= 0) break;
      const add = Math.min(Math.round(a.max), Math.max(0, night.earned));
      n = { ...night, earned: night.earned + add };
      break;
    }
    case 'dopamineTarget':
      if (ok(a.pct) && a.pct > 0) n = { ...night, earned: night.earned + Math.max(1, Math.round(night.target * Math.min(a.pct, 10))) };
      break;
    case 'postRarity': {
      const i = night.index;
      const post = night.posts[i];
      const rank = { common: 0, rare: 1, trending: 2, viral: 3 } as const;
      // only a good, ordinary post (no ads / promos / playable ads) that isn't already that rare
      if (!post || post.playable || !TYPE_MAP[post.type]?.positive || !(a.rarity in rank) || rank[a.rarity] <= rank[post.rarity]) break;
      // its rarity works in the pot: the post, and its place in tonight's pot, get it
      const rarity = a.rarity;
      const next: Post = { ...post, rarity };
      const pot = night.pot && { ...night.pot, posts: night.pot.posts.map((p) => (p.id === post.id ? { ...p, rarity } : p)) };
      n = { ...night, posts: night.posts.map((q, j) => (j === i ? next : q)), ...(pot ? { pot } : {}) };
      break;
    }
  }
  if (!n) return night;
  if (opts.log === false) return { ...n, eventActions: night.eventActions + (opts.counted ? 1 : 0) };
  const log = [...(n.eventLog ?? []), { source, text: describeAction(a), at: night.seenCount }];
  return { ...n, eventLog: log.slice(Math.max(0, log.length - b.events.logSize)), eventActions: night.eventActions + (opts.counted ? 1 : 0) };
}

/** Applies a list of actions from one source (an event, a boss…). */
export function applyActions(actx: ActionCtx, night: NightState, actions: Action[], source: string, opts: ApplyOpts = {}): NightState {
  return actions.reduce((n, a) => applyAction(actx, n, a, source, opts), night);
}

/**
 * Handlers get the night read-only: the state and its lists are frozen (the engine never mutates
 * state, so freezing is safe), so a buggy handler can't change it behind the engine's back.
 */
function readOnly(n: NightState): NightState {
  if (Object.isFrozen(n)) return n;
  for (const v of Object.values(n)) if (v && typeof v === 'object') Object.freeze(v);
  return Object.freeze(n);
}

/** Anything that can react to events: hooks (in order). */
export interface EventListener {
  label?: string;
  on?: EventHandlers;
}

/**
 * Sends an event to every listener, in order, and applies what they return.
 * Bounded by balance.events caps; never dispatches further events.
 */
export function dispatch(actx: ActionCtx, listeners: EventListener[], night: NightState, event: GameEvent, opts: ApplyOpts = {}): NightState {
  const seq = night.eventSeq ?? 0;
  let n: NightState = { ...night, eventSeq: seq + 1 };
  if (!listeners.some((l) => l.on?.[event.type])) return n;
  const { maxActionsPerEvent, maxActionsPerNight } = actx.b.events;
  let used = 0;
  for (const [li, l] of listeners.entries()) {
    const h = l.on?.[event.type] as ((e: GameEvent, s: EventState) => Action[] | void) | undefined;
    if (!h) continue;
    let actions: Action[] | void;
    try {
      // each listener gets its own dice, so adding / moving one never changes another one's rolls
      const rng = rngFor(night.seed, 'event', seq, event.type, l.label ?? li);
      actions = h(event, { night: readOnly(n), rng });
    } catch {
      continue; // a broken handler never breaks the night
    }
    if (!Array.isArray(actions)) continue;
    for (const a of actions) {
      if (used >= maxActionsPerEvent || n.eventActions >= maxActionsPerNight) return n;
      if (!a || !ACTION_KINDS.includes(a.kind)) continue;
      const before = n;
      n = applyAction(actx, n, a, l.label ?? tr('Effect'), { ...opts, counted: true });
      if (n !== before) used++;
    }
  }
  return n;
}
