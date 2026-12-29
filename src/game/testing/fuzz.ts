/**
 * Fuzz / invariant harness: plays whole runs with random (seeded) choices — every night action,
 * the shop (friends, objects, packs, the voucher, new sets), skips — plus synthetic event listeners that fire on every
 * event and return random actions of every kind. After every step the invariants are checked.
 *
 * Used by src/game/__tests__/fuzz.test.ts (a few seeds) and `npm run fuzz` (many seeds).
 */
import { Hooks } from '../hooks';
import { runBalance } from '../runBalance';
import { TYPES } from '../content';
import { buyUpgrade, newSave, startAs } from '../economy';
import {
  applyResult,
  Ctx,
  ctxFromSave,
  finishNight,
  likeCurrent,
  nextPost,
  putBack,
  toggleSave,
  startNight,
} from '../engine';
import { Action, ACTION_KINDS, catLevel, CHARGES, EVENT_TYPES, EventHandlers } from '../events';
import { pick, rngFor, Rng } from '../rng';
import { isBossNight, skipNight, totalNights } from '../run';
import {
  buyVoucher,
  currentVoucher,
  ensureShop,
  voucherCost,
} from '../shop';
import { buyFriend, buyObject, friendCost, newFriendSet, newSetCost, objectCost, sellFriendAt } from '../friendShop';
import { applyPack, buyObjectPack, closeObjectPack, objectPackCost } from '../objectPack';
import { NightState, SaveData, TypeId } from '../types';
import { UPGRADES, upgradeMaxLevel } from '../economy';

export interface FuzzOpts {
  seed: number;
  /** Test mode (free shop) */
  test?: boolean;
  /** who plays: their pair's ability (abilities.ts) */
  character?: string;
  /** Add synthetic listeners that fire random actions on every event */
  chaos?: boolean;
  /** Start with random upgrades / levels */
  loaded?: boolean;
  maxNights?: number;
  /** Steps per night before forcing sleep */
  maxSteps?: number;
}

export interface FuzzResult {
  nights: number;
  steps: number;
  events: number;
  actions: number;
  won: boolean;
  over: boolean;
  /** JSON fingerprint (same opts → same fingerprint) */
  fingerprint: string;
}

const fail = (msg: string, ctx: string): never => {
  throw new Error(`fuzz invariant: ${msg} [${ctx}]`);
};

/** Deep check: every number anywhere is finite. */
function allFinite(v: unknown, path: string, where: string, seen = new Set<unknown>()) {
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) fail(`${path} = ${v}`, where);
    return;
  }
  if (!v || typeof v !== 'object' || seen.has(v)) return;
  seen.add(v);
  for (const [k, x] of Object.entries(v)) allFinite(x, `${path}.${k}`, where, seen);
}

export function checkNight(n: NightState, ctx: Ctx, where: string) {
  const { b } = ctx;
  allFinite(n, 'night', where);
  if (n.sleepiness < 0 || n.sleepiness > 100) fail(`sleepiness ${n.sleepiness}`, where);
  for (const k of ['handsLeft'] as const) if ((n[k] ?? 0) < 0) fail(`${k} ${n[k]}`, where);
  if ((n.pot?.posts.length ?? 0) >= b.hand.size) fail('a full hand did not score', where);
  if ((n.savesUsed ?? 0) > b.start.saves || (n.saved?.length ?? 0) > (n.savesUsed ?? 0)) fail(`saves: ${n.saved?.length} kept, ${n.savesUsed} used`, where);
  // (a post put back is in the feed again, but only once from here on)
  const ahead = n.posts.slice(n.index);
  if (new Set(ahead.map((p) => p.id)).size !== ahead.length) fail('a post comes twice', where);
  if (!Number.isInteger(n.earned)) fail(`earned not an integer: ${n.earned}`, where);
  if (n.eventActions > b.events.maxActionsPerNight) fail(`event actions ${n.eventActions}`, where);
  if (n.eventLog.length > b.events.logSize) fail(`event log ${n.eventLog.length}`, where);
  if (!n.ended && !n.posts[n.index]) fail('no post on screen', where);
  if (n.posts.some((p, i) => p.index !== i)) fail('post indices out of order', where);
  for (const p of n.posts) if (!Number.isInteger(p.viewReward) || !Number.isInteger(p.likeReward)) fail(`post ${p.id} reward not integer`, where);
  // effective run levels (save + tonight) stay in range, and so does the stored delta
  for (const t of TYPES) {
    for (const w of ['see', 'like'] as const) {
      const raw = (w === 'see' ? ctx.catSeen : ctx.catLike)[t.id] + ((w === 'see' ? n.runDelta.catSeen : n.runDelta.catLike)?.[t.id] ?? 0);
      if (raw < 0 || raw > b.categoryPerk.maxLevel || raw !== catLevel(ctx, n.runDelta, w, t.id)) fail(`run level ${w} ${t.id} = ${raw}`, where);
    }
  }
}

/** Freezes a night so any mutation (engine or handler) throws. */
export function deepFreeze<T>(v: T, seen = new Set<unknown>()): T {
  if (!v || typeof v !== 'object' || seen.has(v)) return v;
  seen.add(v);
  for (const x of Object.values(v as object)) deepFreeze(x, seen);
  return Object.freeze(v);
}

export function checkSave(s: SaveData, where: string) {
  const b = runBalance(s);
  allFinite(s, 'save', where);
  if (s.clout < 0) fail(`dopamine ${s.clout}`, where);
  for (const u of UPGRADES) if (s.upgrades[u.id] < 0 || s.upgrades[u.id] > upgradeMaxLevel(u.id, b)) fail(`upgrade ${u.id} ${s.upgrades[u.id]}`, where);
  for (const t of TYPES) {
    for (const rec of [s.catSeen, s.catLike]) if (rec[t.id] < 0 || rec[t.id] > b.categoryPerk.maxLevel) fail(`category level ${t.id} ${rec[t.id]}`, where);
  }
  // prices: non-negative multiples of the price step
  if (s.shop) {
    const step = b.shop.priceStep;
    const prices: [string, number][] = [['new set', newSetCost(s)]];
    for (const o of s.vouchers?.offers ?? []) prices.push([o.key, voucherCost(s, o)]);
    for (const o of s.shop.friends ?? []) prices.push([o.friend, friendCost(s, o.friend, o.buzz)]);
    for (const o of s.shop.objects ?? []) prices.push([o.object, objectCost(s, o.object)]);
    for (const o of s.shop.objectPacks ?? []) prices.push([`pack ${o.kind} ${o.size}`, objectPackCost(s, o.size, o.kind)]);
    for (const [what, c] of prices) if (c < 0 || c % step !== 0) fail(`${what} costs ${c}`, where);
  }
}

// ---------- chaos listeners ----------
const ALL_TYPES = TYPES.map((t) => t.id);
function randomAction(r: Rng): Action {
  const kind = pick(r, ACTION_KINDS);
  const t = pick(r, ALL_TYPES) as TypeId;
  const amt = Math.round((r() - 0.5) * 20);
  switch (kind) {
    case 'dopamine':
      return { kind, amount: amt };
    case 'sleep':
      return { kind, amount: r() < 0.2 ? amt + r() : amt };
    case 'charges':
      return { kind, charge: pick(r, CHARGES), amount: Math.round((r() - 0.3) * 4) };
    case 'buff':
      return { kind, type: t, seenAdd: amt };
    case 'categoryLevel':
      return { kind, type: t, action: r() < 0.5 ? 'see' : 'like', amount: Math.round((r() - 0.4) * 4) };
    case 'doubleEarned':
      return { kind, max: Math.floor(r() * 100) };
    case 'dopamineTarget':
      return { kind, pct: r() < 0.2 ? -r() : r() * 0.5 };
    case 'postRarity':
      return { kind, rarity: r() < 0.5 ? 'rare' : 'viral' };
  }
}

/** Listeners that answer every event with 0–4 random actions (and sometimes junk). */
export function chaosListeners(count = 2): Hooks[] {
  return Array.from({ length: count }, (_, i) => {
    const on: EventHandlers = {};
    for (const ev of EVENT_TYPES) {
      (on as Record<string, unknown>)[ev] = (_e: unknown, s: { rng: Rng }) => {
        const n = Math.floor(s.rng() * 5);
        const out: Action[] = Array.from({ length: n }, () => randomAction(s.rng));
        // malformed actions must be ignored, never crash or corrupt the night
        if (s.rng() < 0.05)
          out.push(
            { kind: 'dopamine', amount: NaN } as Action,
            { kind: 'charges', charge: 'likes' } as unknown as Action,
            { kind: 'buff', type: 'nope' as TypeId, seenAdd: 3 },
            null as unknown as Action,
          );
        if (s.rng() < 0.01) throw new Error('handler blew up');
        // handlers get a frozen night: trying to mutate it throws (and is ignored), never corrupts state
        if (s.rng() < 0.02) (s as unknown as { night: NightState }).night.eventLog.push(null as never);
        return out;
      };
    }
    return { label: `🧪 Chaos ${i + 1}`, on };
  });
}

// ---------- the run ----------
function loadUp(save: SaveData, r: Rng): SaveData {
  let s = { ...save, clout: 100000 };
  for (let i = 0; i < 15; i++) s = buyUpgrade(s, pick(r, UPGRADES).id);
  const b = runBalance(s);
  const lvl = () => Math.floor(r() * (b.categoryPerk.maxLevel + 1));
  s = { ...s, catSeen: Object.fromEntries(TYPES.map((t) => [t.id, lvl()])) as SaveData['catSeen'], catLike: Object.fromEntries(TYPES.map((t) => [t.id, lvl()])) as SaveData['catLike'] };
  return { ...s, clout: Math.floor(r() * 500) };
}

function playNight(save: SaveData, r: Rng, o: FuzzOpts, stats: { steps: number; events: number; actions: number }): NightState {
  const ctx = ctxFromSave(save);
  if (o.chaos) ctx.hooks = [...ctx.hooks, ...chaosListeners()];
  const maxSteps = o.maxSteps ?? 250;
  let n = deepFreeze(startNight(save, undefined, ctx));
  checkNight(n, ctx, `night ${save.day} start`);
  for (let step = 0; step < maxSteps; step++) {
    if (n.ended) break;
    const roll = r();
    const before = n;
    if (roll < 0.45) n = nextPost(ctx, n);
    else if (roll < 0.62) n = likeCurrent(n, ctx);
    else if (roll < 0.72) n = toggleSave(ctx, n);
    else if (roll < 0.78) n = putBack(ctx, n, Math.floor(r() * 2));
    else if (roll < 0.785) n = { ...n, ended: 'asleep' };
    else n = nextPost(ctx, n);
    n = deepFreeze(n);
    stats.steps++;
    stats.events += (n.eventSeq ?? 0) - (before.eventSeq ?? 0);
    stats.actions += n.eventActions - before.eventActions;
    if (n.eventActions - before.eventActions > ctx.b.events.maxActionsPerEvent * Math.max(1, (n.eventSeq ?? 0) - (before.eventSeq ?? 0)))
      fail(`too many actions in one step (${n.eventActions - before.eventActions})`, `night ${save.day} step ${step}`);
    checkNight(n, ctx, `night ${save.day} step ${step}`);
  }
  return n.ended ? n : { ...n, ended: 'asleep' };
}

function morning(save: SaveData, r: Rng): SaveData {
  let s = ensureShop(save);
  checkSave(s, `morning ${s.day}`);
  for (let i = 0; i < 12; i++) {
    const roll = r();
    const shop = s.shop!;
    if (s.objectPack) {
      const op = s.objectPack;
      const ids = [...op.posts].sort(() => r() - 0.5).slice(0, Math.floor(r() * 4));
      s = r() < 0.7 ? applyPack(s, Math.floor(r() * op.objects.length), ids) : closeObjectPack(s);
    } else if (roll < 0.25 && shop.friends!.length) s = buyFriend(s, pick(r, shop.friends!).id);
    else if (roll < 0.4 && shop.objects!.length) s = buyObject(s, pick(r, shop.objects!).id);
    else if (roll < 0.65) s = buyObjectPack(s, pick(r, shop.objectPacks!).id);
    else if (roll < 0.75 && currentVoucher(s)) s = buyVoucher(s, currentVoucher(s)!.id);
    else if (roll < 0.85) s = newFriendSet(s);
    else if (roll < 0.9 && s.friends.length) s = sellFriendAt(s, Math.floor(r() * s.friends.length));
    checkSave(s, `morning ${s.day} action ${i}`);
  }
  return closeObjectPack(s);
}

export function fuzzRun(o: FuzzOpts): FuzzResult {
  const r = rngFor('fuzz', o.seed);
  let save: SaveData = { ...startAs(newSave(o.seed), o.character), test: o.test, firstNightDone: true };
  if (o.loaded) save = loadUp(save, r);
  const stats = { steps: 0, events: 0, actions: 0 };
  const maxNights = o.maxNights ?? totalNights(save);
  let nights = 0;
  const trail: unknown[] = [];
  while (nights < maxNights && !save.runOver && !save.runWon) {
    if (!isBossNight(save.day) && r() < 0.1) {
      save = skipNight(save);
      checkSave(save, `skip ${save.day}`);
      trail.push(['skip', save.day, save.clout]);
      continue;
    }
    const night = playNight(save, r, o, stats);
    const ctx = ctxFromSave(save);
    const res = finishNight(ctx, night);
    allFinite(res, 'result', `night ${save.day} result`);
    save = applyResult(save, res);
    // keep the run going so later nights / shops get exercised too
    if (save.runOver) save = { ...save, runOver: false, clout: save.clout + 200 };
    checkSave(save, `after night ${res.day}`);
    trail.push([res.day, res.total, res.postsSeen, night.eventActions, save.clout]);
    nights++;
    if (save.runWon) break;
    save = morning(save, r);
  }
  return { nights, ...stats, won: save.runWon, over: save.runOver, fingerprint: JSON.stringify([trail, save.clout, save.catSeen, save.catLike]) };
}
