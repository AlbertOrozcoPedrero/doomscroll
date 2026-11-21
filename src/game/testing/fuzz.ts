/**
 * Fuzz / invariant harness: plays whole runs with random (seeded) choices — every night action,
 * items, shop offers, packs, refreshes, skips — plus synthetic event listeners that fire on every
 * event and return random actions of every kind. After every step the invariants are checked.
 *
 * Used by src/game/__tests__/fuzz.test.ts (a few seeds) and `npm run fuzz` (many seeds).
 */
import { AppHooks } from '../apps';
import { runBalance } from '../locations';
import { Difficulty, getBalance } from '../balance';
import { TYPES } from '../content';
import { buyUpgrade, newSave, rarityOdds } from '../economy';
import {
  applyResult,
  canFollow,
  canUnfollow,
  Ctx,
  ctxFromSave,
  finishNight,
  followCurrent,
  goToSleep,
  likeCurrent,
  likeSaved,
  nextPost,
  reportCurrent,
  revive,
  shareCurrent,
  shareTargets,
  showSaved,
  startNight,
  tick,
  toggleSave,
  unfollowCurrent,
  useItem,
} from '../engine';
import { Action, ACTION_KINDS, catLevel, biasLevel, CHARGES, EVENT_TYPES, EventHandlers } from '../events';
import { FRIENDS, friendMaxLevel } from '../friends';
import { allItemKeys, isItemKey } from '../items';
import { APPS } from '../apps';
import { pick, rngFor, Rng } from '../rng';
import { isBossNight, skipNight, totalNights } from '../run';
import {
  buyOffer,
  closePack,
  ensureShop,
  installApp,
  offerCost,
  packCost,
  pickFromPack,
  reroll,
  rerollCost,
  startPack,
  unfriend,
  uninstallApp,
} from '../shop';
import { NightState, SaveData, TypeId } from '../types';
import { UPGRADES, upgradeMaxLevel } from '../economy';

export interface FuzzOpts {
  seed: number;
  difficulty?: Difficulty;
  /** Add synthetic listeners that fire random actions on every event */
  chaos?: boolean;
  /** Start with random apps / friends / levels / items */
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
  if (n.battery < 0 || n.battery > n.batteryMax + 1e-9) fail(`battery ${n.battery}/${n.batteryMax}`, where);
  if (n.sleepiness < 0 || n.sleepiness > 100) fail(`sleepiness ${n.sleepiness}`, where);
  for (const k of ['likesLeft', 'reportsLeft', 'savesLeft', 'followsLeft', 'shareCharges'] as const) if ((n[k] ?? 0) < 0) fail(`${k} ${n[k]}`, where);
  if (!Number.isInteger(n.earned)) fail(`earned not an integer: ${n.earned}`, where);
  if (n.items.length > b.items.slots) fail(`items ${n.items.length} > ${b.items.slots}`, where);
  if (n.eventActions > b.events.maxActionsPerNight) fail(`event actions ${n.eventActions}`, where);
  if (n.eventLog.length > b.events.logSize) fail(`event log ${n.eventLog.length}`, where);
  if (!n.ended && !n.posts[n.index]) fail('no post on screen', where);
  if (n.posts.some((p, i) => p.index !== i)) fail('post indices out of order', where);
  for (const p of n.posts) if (!Number.isInteger(p.viewReward) || !Number.isInteger(p.likeReward)) fail(`post ${p.id} reward not integer`, where);
  for (const c of n.activeCombos) if (c.remaining < 1 || c.mult < 1) fail(`combo ${c.key} remaining ${c.remaining} mult ${c.mult}`, where);
  for (const bf of n.buffs) if (bf.weightMult !== undefined && bf.weightMult < 0) fail('negative weight buff', where);
  const keys = new Set(n.activeCombos.map((c) => c.key));
  if (keys.size !== n.activeCombos.length) fail(`duplicate combo keys ${n.activeCombos.map((c) => c.key).join(',')}`, where);
  // effective run levels (save + tonight) stay in range, and so does the stored delta
  for (const t of TYPES) {
    for (const w of ['see', 'like'] as const) {
      const raw = (w === 'see' ? ctx.catSeen : ctx.catLike)[t.id] + ((w === 'see' ? n.runDelta.catSeen : n.runDelta.catLike)?.[t.id] ?? 0);
      if (raw < 0 || raw > b.categoryPerk.maxLevel || raw !== catLevel(ctx, n.runDelta, w, t.id)) fail(`run level ${w} ${t.id} = ${raw}`, where);
    }
    const bias = ctx.typeBias[t.id] + (n.runDelta.typeBias?.[t.id] ?? 0);
    if (Math.abs(bias) > b.typeBias.maxLevel || bias !== biasLevel(ctx, n.runDelta, t.id)) fail(`run bias ${t.id} = ${bias}`, where);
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
  if (s.dopamine < 0) fail(`dopamine ${s.dopamine}`, where);
  for (const u of UPGRADES) if (s.upgrades[u.id] < 0 || s.upgrades[u.id] > upgradeMaxLevel(u.id, b)) fail(`upgrade ${u.id} ${s.upgrades[u.id]}`, where);
  for (const t of TYPES) {
    if (Math.abs(s.typeBias[t.id]) > b.typeBias.maxLevel) fail(`typeBias ${t.id} ${s.typeBias[t.id]}`, where);
    for (const rec of [s.catSeen, s.catLike]) if (rec[t.id] < 0 || rec[t.id] > b.categoryPerk.maxLevel) fail(`category level ${t.id} ${rec[t.id]}`, where);
  }
  for (const [id, l] of Object.entries(s.friendLevels ?? {})) if (l < 1 || l > friendMaxLevel(id)) fail(`friend ${id} level ${l}`, where);
  if (new Set(s.apps).size !== s.apps.length) fail('duplicate apps', where);
  if (new Set(s.friends).size !== s.friends.length) fail('duplicate friends', where);
  if (s.items.length > b.items.slots) fail(`items ${s.items.length}`, where);
  if (s.items.some((k) => !isItemKey(k))) fail(`bad item ${s.items}`, where);
  const odds = rarityOdds(s.upgrades.algorithm, b);
  if (odds.rare + odds.viral > 1) fail('rarity odds > 1', where);
  // prices: non-negative multiples of the price step (or null = unavailable)
  if (s.shop) {
    const step = b.shop.priceStep;
    for (const o of s.shop.offers) {
      const c = offerCost(s, o);
      if (c !== null && (c < 0 || c % step !== 0)) fail(`offer ${o.kind}:${o.key} costs ${c}`, where);
    }
    for (const p of s.shop.packs) {
      const c = packCost(s, p.packId);
      if (c < 0 || c % step !== 0) fail(`pack ${p.packId} costs ${c}`, where);
    }
    const r = rerollCost(s);
    if (r < 0 || r % step !== 0) fail(`reroll costs ${r}`, where);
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
    case 'battery':
      return { kind, pct: r() < 0.2 ? amt + r() : amt };
    case 'sleep':
      return { kind, amount: r() < 0.2 ? amt + r() : amt };
    case 'charges':
      return { kind, charge: pick(r, CHARGES), amount: Math.round((r() - 0.3) * 4) };
    case 'combo':
      return r() < 0.5 ? { kind, type: t, mult: 1 + Math.floor(r() * 3), window: 1 + Math.floor(r() * 3) } : { kind, type: t, add: 1 + Math.floor(r() * 10), window: 1 + Math.floor(r() * 3) };
    case 'buff':
      return { kind, type: t, seenAdd: amt };
    case 'feedTonight':
      return { kind, type: t, mult: Math.round(r() * 300) / 100 };
    case 'feedLevel':
      return { kind, type: t, amount: Math.round((r() - 0.5) * 4) };
    case 'categoryLevel':
      return { kind, type: t, action: r() < 0.5 ? 'see' : 'like', amount: Math.round((r() - 0.4) * 4) };
    case 'item':
      return { kind, key: pick(r, allItemKeys()) };
    case 'pack':
      return { kind, packId: r() < 0.8 ? pick(r, ['items', 'feed-trending', 'friends-viral', 'phone', 'random-basic', 'random-viral']) : 'nope' };
    case 'doubleEarned':
      return { kind, max: Math.floor(r() * 100) };
    case 'dopamineTarget':
      return { kind, pct: r() < 0.2 ? -r() : r() * 0.5 };
    case 'postRarity':
      return { kind, rarity: r() < 0.5 ? 'rare' : 'viral' };
  }
}

/** Listeners that answer every event with 0–4 random actions (and sometimes junk). */
export function chaosListeners(count = 2): AppHooks[] {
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
            { kind: 'battery', pct: Infinity },
            { kind: 'combo', type: 'pets', mult: 1e9, window: -4 },
            { kind: 'feedTonight', type: 'food', mult: 1e9 },
            { kind: 'charges', charge: 'likes' } as unknown as Action,
            { kind: 'item', key: 'tagboost:cute' },
            { kind: 'buff', type: 'nope' as TypeId, seenAdd: 3 },
            null as unknown as Action,
          );
        if (s.rng() < 0.01) throw new Error('handler blew up');
        // handlers get a frozen night: trying to mutate it throws (and is ignored), never corrupts state
        if (s.rng() < 0.02) (s as unknown as { night: NightState }).night.items.push('powerbank');
        return out;
      };
    }
    return { label: `🧪 Chaos ${i + 1}`, on };
  });
}

// ---------- the run ----------
function loadUp(save: SaveData, r: Rng): SaveData {
  let s = { ...save, dopamine: 100000 };
  for (const a of APPS) if (r() < 0.3) s = installApp(s, a.id);
  for (const f of FRIENDS) if (!f.starter && r() < 0.3) s = { ...s, friends: [...s.friends, f.id], friendLevels: { ...s.friendLevels, [f.id]: 1 + Math.floor(r() * friendMaxLevel(f.id)) } };
  for (let i = 0; i < 15; i++) s = buyUpgrade(s, pick(r, UPGRADES).id);
  const b = runBalance(s);
  const lvl = () => Math.floor(r() * (b.categoryPerk.maxLevel + 1));
  s = { ...s, catSeen: Object.fromEntries(TYPES.map((t) => [t.id, lvl()])) as SaveData['catSeen'], catLike: Object.fromEntries(TYPES.map((t) => [t.id, lvl()])) as SaveData['catLike'] };
  s = { ...s, items: Array.from({ length: b.items.slots }, () => pick(r, allItemKeys())) };
  return { ...s, dopamine: Math.floor(r() * 500) };
}

function playNight(save: SaveData, r: Rng, o: FuzzOpts, stats: { steps: number; events: number; actions: number }): NightState {
  const ctx = ctxFromSave(save);
  if (o.chaos) ctx.apps = [...ctx.apps, ...chaosListeners()];
  const maxSteps = o.maxSteps ?? 250;
  let n = deepFreeze(startNight(save, undefined, ctx));
  checkNight(n, ctx, `night ${save.day} start`);
  for (let step = 0; step < maxSteps; step++) {
    if (n.ended) {
      if (n.revivesLeft > 0 && r() < 0.5) n = revive(ctx, n);
      else break;
    }
    const roll = r();
    const before = n;
    if (roll < 0.45) n = nextPost(ctx, n);
    else if (roll < 0.58) n = likeCurrent(n, ctx);
    else if (roll < 0.63) n = reportCurrent(ctx, n);
    else if (roll < 0.67) n = toggleSave(n, ctx);
    else if (roll < 0.7) n = canFollow(n) ? followCurrent(ctx, n) : n;
    else if (roll < 0.72) n = canUnfollow(n) ? unfollowCurrent(ctx, n) : n;
    else if (roll < 0.76) {
      const t = shareTargets(ctx, n);
      n = t.length ? shareCurrent(ctx, n, pick(r, t)) : n;
    } else if (roll < 0.8) n = n.saved.length ? showSaved(ctx, n, pick(r, n.saved).id) : n;
    else if (roll < 0.82) n = n.saved.length ? likeSaved(n, pick(r, n.saved).id, ctx) : n;
    else if (roll < 0.88) n = n.items.length ? useItem(ctx, n, Math.floor(r() * n.items.length)) : n;
    else if (roll < 0.97) n = tick(ctx, n, r() * 5);
    else if (roll < 0.975) n = goToSleep(n);
    else n = nextPost(ctx, n);
    n = deepFreeze(n);
    stats.steps++;
    stats.events += (n.eventSeq ?? 0) - (before.eventSeq ?? 0);
    stats.actions += n.eventActions - before.eventActions;
    if (n.eventActions - before.eventActions > ctx.b.events.maxActionsPerEvent * Math.max(1, (n.eventSeq ?? 0) - (before.eventSeq ?? 0)))
      fail(`too many actions in one step (${n.eventActions - before.eventActions})`, `night ${save.day} step ${step}`);
    checkNight(n, ctx, `night ${save.day} step ${step}`);
  }
  return n.ended ? n : goToSleep(n);
}

function morning(save: SaveData, r: Rng): SaveData {
  let s = ensureShop(save);
  checkSave(s, `morning ${s.day}`);
  for (let i = 0; i < 12; i++) {
    const roll = r();
    if (s.openPack) {
      const op = s.openPack;
      const left = op.choices.filter((c) => !op.taken.includes(c.key));
      s = left.length && r() < 0.8 ? pickFromPack(s, pick(r, left).key, s.friends.length ? 0 : undefined) : closePack(s);
    } else if (roll < 0.35 && s.shop!.offers.length) s = buyOffer(s, pick(r, s.shop!.offers).id);
    else if (roll < 0.6 && s.shop!.packs.length) s = startPack(s, pick(r, s.shop!.packs).id);
    else if (roll < 0.7) s = reroll(s);
    else if (roll < 0.75 && s.apps.length) s = uninstallApp(s, pick(r, s.apps));
    else if (roll < 0.78 && s.friends.length) s = unfriend(s, pick(r, s.friends));
    checkSave(s, `morning ${s.day} action ${i}`);
  }
  return closePack(s);
}

export function fuzzRun(o: FuzzOpts): FuzzResult {
  const r = rngFor('fuzz', o.seed);
  let save: SaveData = { ...newSave(o.seed), difficulty: o.difficulty ?? 'normal', firstNightDone: true };
  if (o.loaded) save = loadUp(save, r);
  const stats = { steps: 0, events: 0, actions: 0 };
  const maxNights = o.maxNights ?? totalNights(save);
  let nights = 0;
  const trail: unknown[] = [];
  while (nights < maxNights && !save.runOver && !save.runWon) {
    if (!isBossNight(save.day) && r() < 0.1) {
      save = skipNight(save);
      checkSave(save, `skip ${save.day}`);
      trail.push(['skip', save.day, save.dopamine]);
      continue;
    }
    const night = playNight(save, r, o, stats);
    const ctx = ctxFromSave(save);
    const res = finishNight(ctx, night);
    allFinite(res, 'result', `night ${save.day} result`);
    save = applyResult(save, res);
    // keep the run going so later nights / shops get exercised too
    if (save.runOver) save = { ...save, runOver: false, dopamine: save.dopamine + 200 };
    checkSave(save, `after night ${res.day}`);
    trail.push([res.day, res.total, res.postsSeen, night.eventActions, save.dopamine]);
    nights++;
    if (save.runWon) break;
    save = morning(save, r);
  }
  return { nights, ...stats, won: save.runWon, over: save.runOver, fingerprint: JSON.stringify([trail, save.dopamine, save.catSeen, save.catLike, save.typeBias, save.items, save.apps, save.friends]) };
}
