/**
 * Balance simulation lab: the run player.
 *
 * Plays whole runs (nights + mornings) with a Policy (a bot) making every decision a player makes:
 * per post (like / share / report / save / follow / items / play / go to sleep), free packs and prizes,
 * the morning shop (offers, packs, vouchers, refresh) and skipping nights.
 *
 * Every decision is logged as a `Decision` with the same shape real-player telemetry will use later
 * (see docs/ROADMAP.md "Telemetry"), so bots and humans can be compared on the same reports.
 *
 * Pure and deterministic: same seed + policy + params → same result.
 */
import { LocationId, runBalance } from '../locations';
import { Difficulty } from '../balance';
import { upgradeCost } from '../economy';
import {
  canPlay,
  ctxFromSave,
  Ctx,
  finishMinigame,
  finishNight,
  goToSleep,
  applyResult,
  nextPost,
  resolveLocationEvent,
  startNight,
  tick,
} from '../engine';
import { applyActions } from '../events';
import { friendMaxLevel, FRIEND_MAP } from '../friends';
import { itemInfo } from '../items';
import { newSave } from '../economy';
import { rngFor, Rng } from '../rng';
import { bossFor, isBossNight, skipNight, skipRewardFor, totalNights, weekOf, weekdayOf } from '../run';
import {
  applyChoice,
  buyOffer,
  buyVoucher,
  Choice,
  closePack,
  ensureShop,
  friendsFull,
  giftPack,
  offerCost,
  PACK_MAP,
  packCost,
  pickFromPack,
  prizeChoices,
  refreshesLeft,
  reroll,
  rerollCost,
  startPack,
} from '../shop';
import { NightState, SaveData, UpgradeId } from '../types';

// ---------- what can be switched off (lift experiments) ----------
export const COMPONENTS = [
  'friends',
  'boosts',
  'trends',
  'vouchers',
  'items',
  'packs',
  'refresh',
  'minigames',
  'skips',
  'sleepBonus',
  'likes',
  'shares',
  'reports',
  'saves',
  'follows',
] as const;
export type Component = (typeof COMPONENTS)[number];
export const COMPONENT_LABEL: Record<Component, string> = {
  friends: 'Friends',
  boosts: 'Boosts (category levels)',
  trends: 'Trends (feed)',
  vouchers: 'Vouchers (account)',
  items: 'Items',
  packs: 'Buying packs',
  refresh: 'Shop refresh',
  minigames: 'Playable ads',
  skips: 'Skipping nights',
  sleepBonus: 'Go-to-sleep bonus',
  likes: 'Likes',
  shares: 'Shares',
  reports: 'Reports',
  saves: 'Saves',
  follows: 'Follows',
};

export interface SimParams {
  difficulty: Difficulty;
  location: LocationId;
  /** Seconds a player spends per post (matters where sleepiness grows with time) */
  secondsPerPost: number;
  /** Chance to win a playable ad / a location event */
  minigameWin: number;
  eventWin: number;
  /** Components the bot never uses */
  off: Component[];
  /** Stop after this many nights (default: the whole run) */
  maxNights?: number;
}

export const DEFAULT_PARAMS: SimParams = { difficulty: 'normal', location: 'bed', secondsPerPost: 3, minigameWin: 0.6, eventWin: 0.7, off: [] };

// ---------- decisions (same shape as future telemetry) ----------
export type DecisionType =
  | 'shop.offer'
  | 'shop.pack'
  | 'shop.voucher'
  | 'shop.refresh'
  | 'pack.pick'
  | 'prize.pick'
  | 'gift.pick'
  | 'night.skip'
  | 'night.play'
  | 'item.use'
  | 'minigame';
export interface Decision {
  t: DecisionType;
  day: number;
  /** What was picked: offer kind:key, pack id, item key, 'won'/'lost' … */
  key: string;
  kind?: string;
  cost?: number;
  /** What else was on the table (keys), when it's a choice */
  options?: string[];
}

// ---------- the policy (bot) interface ----------
/** A buyable thing in the morning */
export interface ShopOption {
  id: string;
  type: 'offer' | 'pack' | 'voucher' | 'refresh';
  /** offer / card kind (friends, items, feed, category, phone) or pack kind */
  kind: string;
  key: string;
  cost: number;
}

export interface CardPick {
  key: string;
  /** a friend to replace when the friend bar is full */
  replaceIndex?: number;
}

export interface Env {
  p: SimParams;
  rng: Rng;
  off: Set<Component>;
  /** nights left in the run (incl. tonight) */
  nightsLeft: number;
  /** true while a night is being played (cheap decisions: no rollouts) */
  inNight?: boolean;
  /** true inside a rollout (a bot's what-if): no nested what-ifs */
  inRollout?: boolean;
  /** per-run scratch for bots (cached values…) */
  memo: Map<string, number>;
}

export interface Policy {
  id: string;
  label: string;
  /** One post: anything but swiping (like, share, items…). Return the night after. */
  onPost(ctx: Ctx, n: NightState, env: Env, save: SaveData): NightState;
  /** Go to sleep now (before the next swipe)? */
  sleepNow(ctx: Ctx, n: NightState, env: Env): boolean;
  /** Play the playable ad on screen? */
  play?(ctx: Ctx, n: NightState, env: Env): boolean;
  /** Cards to take from a pack / prize (at most `picks`) */
  pickCards(save: SaveData, choices: Choice[], picks: number, env: Env): CardPick[];
  /** Next thing to buy in the morning (null = done) */
  shop(save: SaveData, options: ShopOption[], env: Env): ShopOption | null;
  /** Skip tonight (non-boss nights only)? */
  skip?(save: SaveData, env: Env): boolean;
}

// ---------- results ----------
export interface NightRecord {
  day: number;
  week: number;
  weekday: number;
  boss: string | null;
  skipped: boolean;
  target: number;
  total: number;
  /** total / target */
  margin: number;
  passed: boolean;
  reason: string;
  posts: number;
  liked: number;
  combos: number;
  bank: number;
  friends: number;
  items: number;
  /** how many category / feed / account levels the save has */
  levels: number;
}

export interface RunRecord {
  seed: number;
  policy: string;
  params: SimParams;
  won: boolean;
  /** nights survived (passed or skipped) */
  survived: number;
  /** the night lost (null = won) */
  diedOn: number | null;
  diedReason: string | null;
  nights: NightRecord[];
  decisions: Decision[];
  final: { friends: string[]; items: number; dopamine: number; levels: number };
}

// ---------- helpers ----------
export const levelsOf = (s: SaveData) =>
  Object.values(s.catSeen).reduce((a, v) => a + v, 0) +
  Object.values(s.catLike).reduce((a, v) => a + v, 0) +
  Object.values(s.typeBias).reduce((a, v) => a + Math.abs(v), 0) +
  Object.values(s.upgrades).reduce((a, v) => a + v, 0);

/** Is a pack / offer / card of this kind allowed with these components off? */
export function kindAllowed(kind: string, off: Set<Component>): boolean {
  if (kind === 'friends') return !off.has('friends');
  if (kind === 'items') return !off.has('items');
  if (kind === 'feed') return !off.has('trends');
  if (kind === 'category') return !off.has('boosts');
  if (kind === 'phone') return !off.has('vouchers');
  return true;
}

/** Everything buyable right now (affordable, allowed). */
export function shopOptions(s: SaveData, off: Set<Component>): ShopOption[] {
  const out: ShopOption[] = [];
  if (!s.shop) return out;
  for (const o of s.shop.offers) {
    if (o.sold || !kindAllowed(o.kind, off)) continue;
    const c = offerCost(s, o);
    if (c === null || c > s.dopamine) continue;
    out.push({ id: o.id, type: 'offer', kind: o.kind, key: o.key, cost: c });
  }
  if (!off.has('packs'))
    for (const p of s.shop.packs) {
      const kind = PACK_MAP[p.packId].kind;
      if (p.sold || !kindAllowed(kind, off)) continue;
      const c = packCost(s, p.packId);
      if (c <= s.dopamine) out.push({ id: p.id, type: 'pack', kind, key: p.packId, cost: c });
    }
  if (!off.has('vouchers'))
    for (const v of s.vouchers?.offers ?? []) {
      if (v.sold) continue;
      const c = upgradeCost(v.key as UpgradeId, s.upgrades[v.key as UpgradeId], runBalance(s));
      if (Number.isFinite(c) && c <= s.dopamine) out.push({ id: v.id, type: 'voucher', kind: 'phone', key: v.key, cost: c });
    }
  if (!off.has('refresh') && refreshesLeft(s) > 0 && rerollCost(s) <= s.dopamine) out.push({ id: 'refresh', type: 'refresh', kind: 'refresh', key: 'refresh', cost: rerollCost(s) });
  return out;
}

/** The friend to drop for a new one: the weakest (lowest level, commons first), never the starter. */
export function weakestFriendIndex(s: SaveData): number {
  const rank = { common: 0, uncommon: 1, rare: 2, legend: 3 } as Record<string, number>;
  let best = -1;
  let bestScore = Infinity;
  s.friends.forEach((id, i) => {
    const f = FRIEND_MAP[id];
    if (!f || f.starter) return;
    const score = rank[f.rarity] * 100 + (s.friendLevels?.[id] ?? 1);
    if (score < bestScore) (bestScore = score), (best = i);
  });
  return best;
}

/** Can this card be taken as it is (friends: room, or a level up of one you have)? */
export function cardUsable(s: SaveData, c: Choice): boolean {
  if (c.kind !== 'friends') return true;
  if (s.friends.includes(c.key)) return (s.friendLevels?.[c.key] ?? 1) < friendMaxLevel(c.key);
  return !friendsFull(s) || weakestFriendIndex(s) >= 0;
}

/** Cards a bot may take (allowed + usable) */
export const allowedCards = (s: SaveData, choices: Choice[], off: Set<Component>) => choices.filter((c) => kindAllowed(c.kind, off) && cardUsable(s, c));

/** Fill in the replace index for friends when the bar is full */
export function withReplace(s: SaveData, c: Choice): CardPick {
  if (c.kind === 'friends' && friendsFull(s) && !s.friends.includes(c.key)) return { key: c.key, replaceIndex: weakestFriendIndex(s) };
  return { key: c.key };
}

// ---------- the night ----------
interface NightOut {
  night: NightState;
  save: SaveData;
}

/** Cards from a free pack / prize: items go to tonight's bag, the rest to the save right away. */
function takeCards(ctx: Ctx, n: NightState, save: SaveData, choices: Choice[], picks: number, policy: Policy, env: Env, t: DecisionType, log?: Decision[]): NightOut {
  const allowed = allowedCards(save, choices, env.off);
  const taken = policy.pickCards(save, allowed, picks, env).slice(0, picks);
  for (const pk of taken) {
    const c = allowed.find((x) => x.key === pk.key);
    if (!c) continue;
    if (c.kind === 'items') n = applyActions(ctx, n, [{ kind: 'item', key: c.key }], 'sim', { log: false });
    else save = applyChoice(save, c, pk.replaceIndex);
    log?.push({ t, day: n.day, key: `${c.kind}:${c.key}`, kind: c.kind, options: choices.map((x) => `${x.kind}:${x.key}`) });
  }
  return { night: n, save };
}

function openGifts(ctx: Ctx, n: NightState, save: SaveData, policy: Policy, env: Env, log?: Decision[]): NightOut {
  let guard = 0;
  while (n.pendingPacks?.length && guard++ < 20) {
    const [first, ...rest] = n.pendingPacks;
    n = { ...n, pendingPacks: rest };
    const open = giftPack(save, first.packId, first.id);
    if (!open) continue;
    ({ night: n, save } = takeCards(ctx, n, save, open.choices, open.picksLeft, policy, env, 'gift.pick', log));
  }
  return { night: n, save };
}

/**
 * Plays one night. `log` collects decisions (left out in rollouts).
 * Returns the ended night and the save (friends / upgrades taken mid-night land in it right away).
 */
export function playNight(save: SaveData, policy: Policy, env: Env, log?: Decision[]): NightOut {
  const ctx = ctxFromSave(save);
  let n = startNight(save, undefined, ctx);
  let guard = 0;
  const off = env.off;
  env = { ...env, inNight: true };
  while (!n.ended && guard++ < 800) {
    // the location event starts on its post
    const ev = n.locEvent;
    if (ev && !ev.result && n.index >= ev.at) n = resolveLocationEvent(ctx, n, env.rng() < env.p.eventWin);
    ({ night: n, save } = openGifts(ctx, n, save, policy, env, log));
    if (n.ended) break;
    // a playable ad
    if (canPlay(n) && !off.has('minigames') && (policy.play?.(ctx, n, env) ?? true)) {
      const post = n.posts[n.index];
      const won = env.rng() < env.p.minigameWin;
      n = finishMinigame(ctx, n, won);
      log?.push({ t: 'minigame', day: n.day, key: won ? 'won' : 'lost' });
      if (won && !n.ended) ({ night: n, save } = takeCards(ctx, n, save, prizeChoices(save, post.id), ctx.b.playables.winPicks, policy, env, 'prize.pick', log));
      if (n.ended) break;
    }
    const items = n.items.length;
    n = policy.onPost(ctx, n, env, save);
    if (log && n.items.length < items) log.push({ t: 'item.use', day: n.day, key: 'item', kind: 'item' });
    ({ night: n, save } = openGifts(ctx, n, save, policy, env, log));
    if (n.ended) break;
    n = tick(ctx, n, env.p.secondsPerPost);
    if (n.ended) break;
    if (!off.has('sleepBonus') && policy.sleepNow(ctx, n, env)) {
      n = goToSleep(n);
      break;
    }
    n = nextPost(ctx, n);
  }
  if (!n.ended) n = goToSleep(n);
  return { night: n, save };
}

/** Score of tonight for a save (a paired rollout: same seed → same feed). */
export function rolloutNight(save: SaveData, policy: Policy, env: Env): { total: number; banked: number; passed: boolean } {
  const e: Env = { ...env, rng: rngFor('rollout', save.seed, save.day), inRollout: true };
  const { night } = playNight(save, policy, e);
  const r = finishNight(ctxFromSave(save), night);
  return { total: r.total, banked: r.banked ?? 0, passed: r.passed };
}

// ---------- the morning ----------
function morning(save: SaveData, policy: Policy, env: Env, log: Decision[]): SaveData {
  let s = ensureShop(save);
  for (let guard = 0; guard < 40; guard++) {
    const opts = shopOptions(s, env.off);
    if (!opts.length) break;
    const o = policy.shop(s, opts, env);
    if (!o) break;
    const before = s;
    const options = opts.map((x) => `${x.type}:${x.key}`);
    if (o.type === 'offer') s = buyOffer(s, o.id);
    else if (o.type === 'voucher') s = buyVoucher(s, o.id);
    else if (o.type === 'refresh') s = reroll(s);
    else {
      s = startPack(s, o.id);
      const op = s.openPack;
      if (op) {
        const picks = policy.pickCards(s, allowedCards(s, op.choices, env.off), op.picksLeft, env).slice(0, op.picksLeft);
        for (const pk of picks) {
          if (!s.openPack) break;
          const next = pickFromPack(s, pk.key, pk.replaceIndex);
          if (next !== s) log.push({ t: 'pack.pick', day: s.day, key: `${op.pack.kind}:${pk.key}`, kind: op.pack.kind, options: op.choices.map((c) => `${c.kind}:${c.key}`) });
          s = next;
        }
        s = closePack(s);
      }
    }
    if (s === before) break; // couldn't buy: stop
    log.push({ t: o.type === 'offer' ? 'shop.offer' : o.type === 'pack' ? 'shop.pack' : o.type === 'voucher' ? 'shop.voucher' : 'shop.refresh', day: s.day, key: o.key, kind: o.kind, cost: o.cost, options });
  }
  return s;
}

// ---------- the run ----------
export function simulateRun(seed: number, policy: Policy, params: Partial<SimParams> = {}): RunRecord {
  const p: SimParams = { ...DEFAULT_PARAMS, ...params };
  const env: Env = { p, rng: rngFor('sim', seed, policy.id), off: new Set(p.off), nightsLeft: 0, memo: new Map() };
  let save: SaveData = { ...newSave(seed), difficulty: p.difficulty, location: p.location, firstNightDone: true };
  const total = Math.min(p.maxNights ?? Infinity, totalNights(save));
  const nights: NightRecord[] = [];
  const decisions: Decision[] = [];
  let diedOn: number | null = null;
  let diedReason: string | null = null;
  while (save.day <= total && !save.runOver && !save.runWon) {
    env.nightsLeft = total - save.day + 1;
    const day = save.day;
    const base = { day, week: weekOf(day), weekday: weekdayOf(day), boss: bossFor(save, day) };
    if (!isBossNight(day) && !env.off.has('skips') && policy.skip?.(save, env)) {
      const r = skipRewardFor(save);
      save = skipNight(save);
      decisions.push({ t: 'night.skip', day, key: r.kind });
      nights.push({ ...base, skipped: true, target: 0, total: 0, margin: 0, passed: true, reason: 'skipped', posts: 0, liked: 0, combos: 0, bank: save.dopamine, friends: save.friends.length, items: save.items.length, levels: levelsOf(save) });
      continue;
    }
    const played = playNight(save, policy, env, decisions);
    save = played.save;
    const r = finishNight(ctxFromSave(save), played.night);
    save = applyResult(save, r);
    decisions.push({ t: 'night.play', day, key: r.passed ? 'passed' : 'failed' });
    nights.push({
      ...base,
      skipped: false,
      target: r.target,
      total: r.total,
      margin: r.target ? r.total / r.target : 0,
      passed: r.passed,
      reason: r.wentToSleep ? 'slept' : r.reason,
      posts: r.postsSeen,
      liked: r.liked,
      combos: r.comboHits,
      bank: save.dopamine,
      friends: save.friends.length,
      items: save.items.length,
      levels: levelsOf(save),
    });
    if (!r.passed) {
      diedOn = day;
      diedReason = r.reason;
      break;
    }
    if (save.runWon || save.day > total) break;
    save = morning(save, policy, env, decisions);
  }
  return {
    seed,
    policy: policy.id,
    params: p,
    won: diedOn === null && nights.length >= total,
    survived: nights.filter((x) => x.passed).length,
    diedOn,
    diedReason,
    nights,
    decisions,
    final: { friends: save.friends, items: save.items.length, dopamine: save.dopamine, levels: levelsOf(save) },
  };
}

export const describeItem = (k: string) => itemInfo(k).name;
