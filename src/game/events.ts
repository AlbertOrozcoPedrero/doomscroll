/**
 * Event triggers. Apps, friends and items can react to what happens in a night through a CLOSED
 * list of actions, so every effect stays bounded, testable and explainable:
 *
 *   event (seen / like / share / report / save / follow / combo / item / nightStart)
 *     → handlers on apps (dock order) then friends (`AppHooks.on`)
 *       → Action[] → applyAction (clamped, logged, capped)
 *
 * Rules that keep it solid:
 *  - No chaining: applying an action never dispatches another event.
 *  - Caps: balance.events.maxActionsPerEvent and maxActionsPerNight.
 *  - Determinism: each event gets its own dice (night seed + event counter).
 *  - Values are computed when a post is SEEN, so feed/value actions affect later posts, never the one on screen.
 *  - Run changes (category / feed levels) go to `night.runDelta`: active right away, saved when the night is banked.
 */
import type { Balance } from './balance';
import { TYPE_MAP } from './content';
import { rngFor, Rng } from './rng';
import { ActiveCombo, NightBuff, NightState, Post, RunDelta, TypeId } from './types';

export type GameEvent =
  | { type: 'nightStart' }
  | { type: 'seen'; post: Post; firstOfType: boolean }
  | { type: 'like'; post: Post; firstOfType: boolean }
  | { type: 'share'; post: Post; friend: string }
  | { type: 'report'; post: Post }
  | { type: 'save'; post: Post }
  | { type: 'follow'; post: Post }
  /** One or more combos landed on a post */
  | { type: 'combo'; post: Post; hits: number }
  /** You used an item */
  | { type: 'item'; key: string };
export type EventType = GameEvent['type'];
export type EventOf<T extends EventType> = Extract<GameEvent, { type: T }>;
export const EVENT_TYPES: EventType[] = ['nightStart', 'seen', 'like', 'share', 'report', 'save', 'follow', 'combo', 'item'];

export type Charge = 'likes' | 'reports' | 'saves' | 'shares' | 'follows';
export const CHARGES: Charge[] = ['likes', 'reports', 'saves', 'shares', 'follows'];

/** Everything an event (or an item) can do. Tonight-only unless it says "run". */
export type Action =
  | { kind: 'dopamine'; amount: number }
  /** ± % of max battery */
  | { kind: 'battery'; pct: number }
  /** ± sleepiness points */
  | { kind: 'sleep'; amount: number }
  | { kind: 'charges'; charge: Charge; amount: number }
  /** Starts a combo on the next `window` posts of that category */
  | { kind: 'combo'; type: TypeId; mult?: number; add?: number; window: number; emoji?: string }
  /** + base Seen 🧠 on that category tonight */
  | { kind: 'buff'; type: TypeId; seenAdd: number }
  /** That category shows up × mult as often tonight */
  | { kind: 'feedTonight'; type: TypeId; mult: number }
  /** run: Show more / less levels */
  | { kind: 'feedLevel'; type: TypeId; amount: number }
  /** run: category upgrade levels */
  | { kind: 'categoryLevel'; type: TypeId; action: 'see' | 'like'; amount: number }
  /** An item goes into your bag */
  | { kind: 'item'; key: string };
export type ActionKind = Action['kind'];
export const ACTION_KINDS: ActionKind[] = ['dopamine', 'battery', 'sleep', 'charges', 'combo', 'buff', 'feedTonight', 'feedLevel', 'categoryLevel', 'item'];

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
  typeBias: Record<TypeId, number>;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const ok = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const validType = (t: unknown): t is TypeId => typeof t === 'string' && t in TYPE_MAP;

/** Actions that change which posts show up (the pre-generated next post must be re-rolled). */
export const affectsFeed = (a: Action) => a.kind === 'feedTonight' || a.kind === 'feedLevel';

// ---------- run levels (save + tonight's delta) ----------
export const catLevel = (actx: ActionCtx, d: RunDelta | undefined, which: 'see' | 'like', t: TypeId) =>
  clamp((which === 'see' ? actx.catSeen : actx.catLike)[t] + ((which === 'see' ? d?.catSeen : d?.catLike)?.[t] ?? 0), 0, actx.b.categoryPerk.maxLevel);
export const biasLevel = (actx: ActionCtx, d: RunDelta | undefined, t: TypeId) =>
  clamp(actx.typeBias[t] + (d?.typeBias?.[t] ?? 0), -actx.b.typeBias.maxLevel, actx.b.typeBias.maxLevel);

/** Merges a night's run delta into save-like levels (clamped). */
export function applyRunDelta<T extends { catSeen: Record<TypeId, number>; catLike: Record<TypeId, number>; typeBias: Record<TypeId, number> }>(
  levels: T,
  d: RunDelta | undefined,
  b: Balance,
): T {
  if (!d) return levels;
  const actx: ActionCtx = { b, catSeen: levels.catSeen, catLike: levels.catLike, typeBias: levels.typeBias };
  const map = (rec: Record<TypeId, number>, f: (t: TypeId) => number) =>
    Object.fromEntries((Object.keys(rec) as TypeId[]).map((t) => [t, f(t)])) as Record<TypeId, number>;
  return {
    ...levels,
    catSeen: map(levels.catSeen, (t) => catLevel(actx, d, 'see', t)),
    catLike: map(levels.catLike, (t) => catLevel(actx, d, 'like', t)),
    typeBias: map(levels.typeBias, (t) => biasLevel(actx, d, t)),
  };
}

// ---------- describing ----------
const CHARGE_ICON: Record<Charge, string> = { likes: 'heart', reports: 'flag', saves: 'bookmark', shares: 'share', follows: 'plus' };
const signed = (v: number) => (v >= 0 ? `+${v}` : `−${Math.abs(v)}`);

/** Token text for an action ("[see] [type:pets] [+10] tonight"). */
export function describeAction(a: Action, itemName?: (key: string) => string): string {
  switch (a.kind) {
    case 'dopamine':
      return a.amount >= 0 ? `[+${a.amount}]` : `−${Math.abs(a.amount)} 🧠`;
    case 'battery':
      return `${signed(a.pct)}% battery`;
    case 'sleep':
      return `${signed(a.amount)} sleepiness`;
    case 'charges':
      return `${signed(a.amount)} [icon:${CHARGE_ICON[a.charge]}] tonight`;
    case 'combo':
      return `next ${a.window === 1 ? '' : `${a.window} `}[type:${a.type}] ${a.add ? `[+${a.add}]` : `[mult:${a.mult ?? 1}]`}`.replace('  ', ' ');
    case 'buff':
      return `[see] [type:${a.type}] [+${a.seenAdd}] tonight`;
    case 'feedTonight':
      return `[type:${a.type}] ${a.mult >= 1 ? '+' : '−'}${Math.round(Math.abs(a.mult - 1) * 100)}% frequency tonight`;
    case 'feedLevel':
      return `Show ${a.amount >= 0 ? 'more' : 'less'} [type:${a.type}] ${signed(a.amount)} level`;
    case 'categoryLevel':
      return `[${a.action}] [type:${a.type}] ${signed(a.amount)} level`;
    case 'item':
      return `Got ${itemName ? itemName(a.key) : a.key}`;
  }
}

// ---------- applying ----------
export interface ApplyOpts {
  /** Counts toward the night's event cap (events do; items you use don't) */
  counted?: boolean;
  itemName?: (key: string) => string;
}

const addDelta = (rec: Partial<Record<TypeId, number>> | undefined, t: TypeId, v: number) => ({ ...rec, [t]: (rec?.[t] ?? 0) + v });

/**
 * Applies one action. Invalid actions (unknown category, NaN…) do nothing.
 * Never ends the night by itself: the engine checks the end afterwards.
 */
export function applyAction(actx: ActionCtx, night: NightState, a: Action, source: string, opts: ApplyOpts = {}): NightState {
  const { b } = actx;
  let n: NightState | null = null;
  switch (a.kind) {
    case 'dopamine':
      if (ok(a.amount)) n = { ...night, earned: night.earned + Math.round(a.amount) };
      break;
    case 'battery':
      if (ok(a.pct)) n = { ...night, battery: clamp(Math.round(night.battery + (night.batteryMax * a.pct) / 100), 0, night.batteryMax) };
      break;
    case 'sleep':
      if (ok(a.amount)) n = { ...night, sleepiness: clamp(night.sleepiness + a.amount, 0, 100) };
      break;
    case 'charges': {
      if (!ok(a.amount)) break;
      const v = Math.round(a.amount);
      if (a.charge === 'likes') n = { ...night, likesLeft: Math.max(0, night.likesLeft + v) };
      else if (a.charge === 'reports') n = { ...night, reportsLeft: Math.max(0, night.reportsLeft + v) };
      else if (a.charge === 'saves') n = { ...night, savesLeft: Math.max(0, night.savesLeft + v) };
      else if (a.charge === 'shares') n = { ...night, shareCharges: Math.max(0, (night.shareCharges ?? 0) + v) };
      else if (a.charge === 'follows') n = { ...night, followsLeft: Math.max(0, night.followsLeft + v) };
      break;
    }
    case 'combo': {
      if (!validType(a.type) || !ok(a.window)) break;
      const window = Math.max(1, Math.round(a.window));
      const add = ok(a.add) && a.add > 0 ? Math.round(a.add) : undefined;
      const mult = add ? 1 : ok(a.mult) ? Math.max(1, a.mult) : 1;
      if (!add && mult === 1) break;
      const combo: ActiveCombo = { match: { kind: 'type', id: a.type }, mult, ...(add ? { add } : {}), window, remaining: window, sourceEmoji: a.emoji ?? '⚡', key: `ev-${night.eventSeq}-${night.eventActions}-${night.eventLog.length}-${night.activeCombos.length}` };
      n = { ...night, activeCombos: [...night.activeCombos, combo] };
      break;
    }
    case 'buff':
      if (validType(a.type) && ok(a.seenAdd) && a.seenAdd !== 0) n = { ...night, buffs: [...night.buffs, { source, type: a.type, seenAdd: Math.round(a.seenAdd) } as NightBuff] };
      break;
    case 'feedTonight':
      if (validType(a.type) && ok(a.mult) && a.mult >= 0 && a.mult !== 1) n = { ...night, buffs: [...night.buffs, { source, type: a.type, weightMult: a.mult }] };
      break;
    case 'feedLevel':
      if (validType(a.type) && a.type !== 'ads' && ok(a.amount) && Math.round(a.amount) !== 0)
        n = { ...night, runDelta: { ...night.runDelta, typeBias: addDelta(night.runDelta.typeBias, a.type, Math.round(a.amount)) } };
      break;
    case 'categoryLevel': {
      if (!validType(a.type) || !ok(a.amount) || Math.round(a.amount) === 0) break;
      const key = a.action === 'like' ? 'catLike' : 'catSeen';
      n = { ...night, runDelta: { ...night.runDelta, [key]: addDelta(night.runDelta[key], a.type, Math.round(a.amount)) } };
      break;
    }
    case 'item': {
      if (typeof a.key !== 'string' || !a.key) break;
      const items = [...night.items, a.key];
      n = { ...night, items: items.slice(Math.max(0, items.length - b.items.slots)) };
      break;
    }
  }
  if (!n) return night;
  const log = [...n.eventLog, { source, text: describeAction(a, opts.itemName), at: night.seenCount }];
  return { ...n, eventLog: log.slice(Math.max(0, log.length - b.events.logSize)), eventActions: night.eventActions + (opts.counted ? 1 : 0) };
}

/** Applies a list of actions from one source (an item, a share…). */
export function applyActions(actx: ActionCtx, night: NightState, actions: Action[], source: string, opts: ApplyOpts = {}): NightState {
  return actions.reduce((n, a) => applyAction(actx, n, a, source, opts), night);
}

/** Anything that can react to events: apps (in dock order) and friends. */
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
  const rng = rngFor(night.seed, 'event', seq, event.type);
  let used = 0;
  for (const l of listeners) {
    const h = l.on?.[event.type] as ((e: GameEvent, s: EventState) => Action[] | void) | undefined;
    if (!h) continue;
    let actions: Action[] | void;
    try {
      actions = h(event, { night: n, rng });
    } catch {
      continue; // a broken handler never breaks the night
    }
    if (!Array.isArray(actions)) continue;
    for (const a of actions) {
      if (used >= maxActionsPerEvent || n.eventActions >= maxActionsPerNight) return n;
      if (!a || !ACTION_KINDS.includes(a.kind)) continue;
      const before = n;
      n = applyAction(actx, n, a, l.label ?? 'Effect', { ...opts, counted: true });
      if (n !== before) used++;
    }
  }
  return n;
}
