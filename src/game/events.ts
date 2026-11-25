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
import { isItemKey, itemActions } from './items';
import { PACK_KIND_INFO, PACK_NAMES } from './packNames';
import { rngFor, Rng, weightedPick } from './rng';
import { ActiveCombo, NightBuff, NightState, Post, RunDelta, RunInfo, TypeId } from './types';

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
  /** Starts a combo on the next `window` posts of that category (`untilHit`: on the next post of that category, whenever it comes) */
  | { kind: 'combo'; type: TypeId; mult?: number; add?: number; window: number; emoji?: string; untilHit?: boolean }
  /** + base Seen 🧠 on that category tonight */
  | { kind: 'buff'; type: TypeId; seenAdd: number }
  /** That category shows up × mult as often tonight */
  | { kind: 'feedTonight'; type: TypeId; mult: number }
  /** run: Show more / less levels */
  | { kind: 'feedLevel'; type: TypeId; amount: number }
  /** run: category upgrade levels */
  | { kind: 'categoryLevel'; type: TypeId; action: 'see' | 'like'; amount: number }
  /** An item goes into your bag */
  | { kind: 'item'; key: string }
  /** A free pack: it opens as soon as nothing else is on screen (`random-basic` / `random-trending` / `random-viral`: any kind, that size) */
  | { kind: 'pack'; packId: string }
  /** + a share of tonight's target, in 🧠 */
  | { kind: 'dopamineTarget'; pct: number }
  /** The post on screen becomes rare / viral (its Seen gets the difference now, its Like when you like it) */
  | { kind: 'postRarity'; rarity: 'rare' | 'trending' | 'viral' }
  /** Doubles the 🧠 earned tonight so far, adding at most `max` */
  | { kind: 'doubleEarned'; max: number }
  /** The post on screen is saved for free (it may come back tomorrow) */
  | { kind: 'savePost' }
  /** A friend leaves you: they stop working now and are gone when the night is banked */
  | { kind: 'leave'; friend: string }
  /** Reveal this many more upcoming posts tonight (on top of your own); 1 less each scroll */
  | { kind: 'reveal'; amount: number }
  /** The next post is this category: the first upcoming feed slot not already tuned (Tune In items) */
  | { kind: 'tuneIn'; type: TypeId };
export type ActionKind = Action['kind'];
export const ACTION_KINDS: ActionKind[] = ['dopamine', 'battery', 'sleep', 'charges', 'combo', 'buff', 'feedTonight', 'feedLevel', 'categoryLevel', 'item', 'pack', 'doubleEarned', 'dopamineTarget', 'postRarity', 'savePost', 'leave', 'reveal', 'tuneIn'];

export interface EventState {
  /** The night as it is right now (after earlier handlers of this event) */
  night: NightState;
  /** This event's dice (deterministic) */
  rng: Rng;
  /** The run (counters that last, category of the night…) when the engine knows it */
  run?: RunInfo;
}
export type EventHandlers = { [K in EventType]?: (e: EventOf<K>, s: EventState) => Action[] | void };

/** What applyAction needs to know about the run (the engine's Ctx satisfies it). */
export interface ActionCtx {
  b: Balance;
  catSeen: Record<TypeId, number>;
  catLike: Record<TypeId, number>;
  typeBias: Record<TypeId, number>;
  /** The run, for handlers that read it */
  run?: RunInfo;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const ok = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const validType = (t: unknown): t is TypeId => typeof t === 'string' && t in TYPE_MAP;
/** Category actions never target ads (they'd cancel the ad penalty; ads have the Ad Blocker) */
const feedType = (t: unknown): t is TypeId => validType(t) && t !== 'ads';
/** A usable, non-zero amount */
const amt = (v: unknown): v is number => ok(v) && Math.round(v) !== 0;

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

/** The random packs items open: any kind, this size */
export const RANDOM_PACK_NAME: Record<string, string> = { 'random-basic': 'Mystery Pack', 'random-trending': 'Trending Mystery Pack', 'random-viral': 'Viral Mystery Pack' };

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
      return `${signed(a.amount)}% sleepiness`;
    case 'charges':
      return `${signed(a.amount)} [icon:${CHARGE_ICON[a.charge]}] tonight`;
    case 'combo':
      if (a.untilHit) return `Next ${a.add ? '[see]' : '[both]'} [type:${a.type}] post: ${a.add ? `[+${a.add}]` : `[mult:${a.mult ?? 1}]`}`;
      return `If next is [type:${a.type}]${a.window === 1 ? '' : ` (×${a.window})`}: ${a.add ? `[see] [+${a.add}]` : `[both] [mult:${a.mult ?? 1}]`}`;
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
    case 'pack':
      return `Got a free ${PACK_NAMES[a.packId] ?? RANDOM_PACK_NAME[a.packId] ?? 'pack'}`;
    case 'dopamineTarget':
      return `+${Math.round(a.pct * 100)}% of tonight's target 🧠`;
    case 'postRarity':
      return `This post went ${a.rarity}`;
    case 'doubleEarned':
      return `Tonight's 🧠 doubled (max [+${a.max}])`;
    case 'savePost':
      return 'Saved this post for tomorrow';
    case 'leave':
      return 'Left you';
    case 'reveal':
      return `[icon:lighthouse] Reveal ${a.amount} more upcoming posts (1 less each scroll)`;
    case 'tuneIn':
      return `The next post is [type:${a.type}]`;
  }
}

// ---------- applying ----------
export interface ApplyOpts {
  /** Counts toward the night's event cap (events do; items you use don't) */
  counted?: boolean;
  itemName?: (key: string) => string;
  /** Write it to the night's "Triggered" log (default yes). A share's own bonus isn't a trigger, so it isn't logged. */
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
    case 'battery':
      // no battery (feature flag): nothing to charge or drain
      if (amt(a.pct) && b.features.battery) n = { ...night, battery: clamp(Math.round(night.battery + (night.batteryMax * a.pct) / 100), 0, night.batteryMax) };
      break;
    case 'sleep':
      if (amt(a.amount)) n = { ...night, sleepiness: clamp(night.sleepiness + Math.round(a.amount), 0, 100) };
      break;
    case 'charges': {
      if (!amt(a.amount)) break;
      const v = Math.round(a.amount);
      if (a.charge === 'likes') n = { ...night, likesLeft: Math.max(0, night.likesLeft + v) };
      else if (a.charge === 'reports') n = { ...night, reportsLeft: Math.max(0, night.reportsLeft + v) };
      else if (a.charge === 'saves') n = { ...night, savesLeft: Math.max(0, night.savesLeft + v) };
      else if (a.charge === 'shares') n = { ...night, shareCharges: Math.max(0, (night.shareCharges ?? 0) + v) };
      else if (a.charge === 'follows') n = { ...night, followsLeft: Math.max(0, night.followsLeft + v) };
      break;
    }
    case 'combo': {
      if (!feedType(a.type) || !ok(a.window)) break;
      const window = clamp(Math.round(a.window), 1, 10);
      const add = ok(a.add) && a.add > 0 ? Math.round(a.add) : undefined;
      const mult = add ? 1 : ok(a.mult) ? clamp(a.mult, 1, 10) : 1;
      if (!add && mult === 1) break;
      const combo: ActiveCombo = { match: { kind: 'type', id: a.type }, mult, ...(add ? { add } : {}), window: a.untilHit ? 1 : window, remaining: a.untilHit ? 1 : window, ...(a.untilHit ? { untilHit: true } : {}), sourceEmoji: a.emoji ?? '⚡', key: `ev-${night.eventSeq}-${(night.comboSeq ?? 0)}` };
      n = { ...night, activeCombos: [...night.activeCombos, combo], comboSeq: (night.comboSeq ?? 0) + 1 };
      break;
    }
    case 'buff':
      if (feedType(a.type) && amt(a.seenAdd)) n = { ...night, buffs: [...night.buffs, { source, type: a.type, seenAdd: Math.round(a.seenAdd) } as NightBuff] };
      break;
    case 'feedTonight':
      if (feedType(a.type) && ok(a.mult) && a.mult >= 0 && a.mult !== 1) n = { ...night, buffs: [...night.buffs, { source, type: a.type, weightMult: Math.min(a.mult, 10) }] };
      break;
    case 'feedLevel':
      if (feedType(a.type) && amt(a.amount)) {
        const m = b.typeBias.maxLevel;
        const d = addDelta(night.runDelta.typeBias, a.type, actx.typeBias[a.type], Math.round(a.amount), -m, m);
        if (d) n = { ...night, runDelta: { ...night.runDelta, typeBias: d } };
      }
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
    case 'item': {
      if (typeof a.key !== 'string' || !isItemKey(a.key)) break;
      // a "Free … Pack" item won at night isn't put in the bag: the pack opens right away instead
      const gift = itemActions(a.key, b).find((x) => x.kind === 'pack');
      if (gift && gift.kind === 'pack') return applyAction(actx, night, gift, source, opts);
      // a full bag takes no more (Balatro): the item is lost
      if (night.items.length >= b.items.slots) break;
      n = { ...night, items: [...night.items, a.key] };
      break;
    }
    case 'pack': {
      if (typeof a.packId !== 'string') break;
      // a random pack: any kind (as often as in the shop), the size the item says
      let packId = a.packId;
      if (packId in RANDOM_PACK_NAME) {
        const kinds = PACK_KIND_INFO.map((k) => k.kind).filter((k) => b.packs.kinds[k].weight > 0);
        const kind = weightedPick(rngFor(night.seed, 'randompack', night.packSeq ?? 0), kinds, kinds.map((k) => b.packs.kinds[k].weight));
        const tier = packId.slice('random-'.length);
        packId = tier === 'basic' ? kind : `${kind}-${tier}`;
      }
      if (!(packId in PACK_NAMES)) break;
      const queue = night.pendingPacks ?? [];
      n = { ...night, pendingPacks: [...queue, { id: `gift-${night.seed}-${night.packSeq ?? 0}`, packId }], packSeq: (night.packSeq ?? 0) + 1 };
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
      if (!post || post.appAd || post.playable || !TYPE_MAP[post.type]?.positive || !(a.rarity in rank) || rank[a.rarity] <= rank[post.rarity]) break;
      // a post already seen: the new edition's effect goes on top of what it's worth now
      const ed = b.editions;
      const k = a.rarity === 'trending' ? 1 + ed.trendingMult : a.rarity === 'viral' ? ed.viralXMult : 1;
      const up = (v: number) => (v <= 0 ? v : a.rarity === 'rare' ? v + ed.rarePoints : Math.round(v * k));
      const seenExtra = Math.max(0, up(post.viewReward) - post.viewReward);
      const likeReward = post.liked ? post.likeReward : up(post.likeReward);
      const label = a.rarity === 'viral' ? '🔥 Went viral' : a.rarity === 'trending' ? '⚡ Went trending' : '✨ Went rare';
      const step = (delta: number) => ({ source: `${label} (${source})`, delta, ...(k !== 1 ? { mult: k } : {}) });
      const next: Post = {
        ...post,
        rarity: a.rarity,
        viewReward: post.viewReward + seenExtra,
        likeReward,
        viewSteps: [...post.viewSteps, step(seenExtra)],
        likeSteps: post.liked ? post.likeSteps : [...post.likeSteps, step(likeReward - post.likeReward)],
      };
      n = { ...night, earned: night.earned + seenExtra, posts: night.posts.map((q, j) => (j === i ? next : q)) };
      break;
    }
    case 'savePost': {
      const post = night.posts[night.index];
      if (!post || post.saved || post.reported || post.appAd || post.playable || post.type === 'ads') break;
      const saved: Post = { ...post, saved: true };
      n = { ...night, posts: night.posts.map((q, j) => (j === night.index ? saved : q)), saved: [...night.saved, saved], savedCount: night.savedCount + 1 };
      break;
    }
    case 'reveal':
      if (amt(a.amount) && a.amount > 0) n = { ...night, revealBonus: Math.min(b.foresee.max, (night.revealBonus ?? 0) + Math.round(a.amount)) };
      break;
    case 'tuneIn': {
      if (!feedType(a.type)) break;
      // the first upcoming slot that isn't seen, tuned already or a saved post coming back
      const tuned = night.tunedIn ?? {};
      let j = night.index + 1;
      while (night.posts[j]?.seen || tuned[j] || night.comebacks?.[j]) j++;
      n = { ...night, tunedIn: { ...tuned, [j]: a.type } };
      break;
    }
    case 'leave':
      if (typeof a.friend === 'string' && !(night.left ?? []).includes(a.friend)) n = { ...night, left: [...(night.left ?? []), a.friend] };
      break;
  }
  if (!n) return night;
  if (opts.log === false) return { ...n, eventActions: night.eventActions + (opts.counted ? 1 : 0) };
  const log = [...(n.eventLog ?? []), { source, text: describeAction(a, opts.itemName), at: night.seenCount }];
  return { ...n, eventLog: log.slice(Math.max(0, log.length - b.events.logSize)), eventActions: night.eventActions + (opts.counted ? 1 : 0) };
}

/** Applies a list of actions from one source (an item, a share…). */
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
  let used = 0;
  for (const [li, l] of listeners.entries()) {
    const h = l.on?.[event.type] as ((e: GameEvent, s: EventState) => Action[] | void) | undefined;
    if (!h) continue;
    let actions: Action[] | void;
    try {
      // each listener gets its own dice, so adding / moving an app never changes another one's rolls
      const rng = rngFor(night.seed, 'event', seq, event.type, l.label ?? li);
      actions = h(event, { night: readOnly(n), rng, run: actx.run });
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
