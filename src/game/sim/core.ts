/**
 * Balance simulation lab: the run player.
 *
 * Plays whole runs (nights + mornings) with a Policy (a bot) making every decision a player makes:
 * per post (like / play), free packs and prizes,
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
import { friendsNow,
  canPlay,
  ctxFromSave,
  Ctx,
  finishMinigame,
  finishNight,
  handFacts,
  applyResult,
  nextPost,
  resolveLocationEvent,
  startNight,
  tick,
} from '../engine';
import { newSave, startAs } from '../economy';
import { SUITS } from '../deck';
import { rngFor, Rng } from '../rng';
import { HandId, scorePot } from '../hands';
import { bossFor, isBossNight, roundOf, skipNight, skipRewardFor, totalNights } from '../run';
import {
  applyChoice,
  buyOffer,
  buyVoucher,
  currentVoucher,
  Choice,
  closePack,
  ensureShop,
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
import { buyFriend, buyFriendWhy, buyObject, buyObjectWhy, friendCost, newFriendSet, newSetCost, objectCost, sellFriendAt } from '../friendShop';
import { friendIn, friendSellValue } from '../friends';
import { giftCost, openGift, openGiftWhy } from '../giftShop';
import { buyObjectPack, buyObjectPackWhy, closeObjectPack, objectPackCost, packKind } from '../objectPack';
import { applyObject, applyObjectWhy, likeCurrent, mustStay, paySeals } from '../engine';
import { addObject, giveTo, OBJECT_MAP, objectForSkip, ObjectGives, useUp } from '../objects';
import { runUse, runUseWhy } from '../objectUse';
import { Buzz, NightState, SaveData, UpgradeId } from '../types';

// ---------- what can be switched off (lift experiments) ----------
export const COMPONENTS = [
  'boosts',
  'vouchers',
  'packs',
  'refresh',
  'minigames',
  'skips',
  'likes',
  'friends',
  'objects',
  'gift',
] as const;
export type Component = (typeof COMPONENTS)[number];
export const COMPONENT_LABEL: Record<Component, string> = {
  boosts: 'Boosts (category levels)',
  vouchers: 'Vouchers (account)',
  packs: 'Buying packs',
  refresh: 'Shop refresh',
  minigames: 'Playable ads',
  skips: 'Skipping nights',
  likes: 'Likes',
  friends: 'Friends',
  objects: "Objects & object packs (Amazin' offer)",
  gift: 'Gift boxes',
};

export interface SimParams {
  difficulty: Difficulty;
  location: LocationId;
  /** Who plays (abilities.ts); missing: nobody, no ability */
  character?: string;
  /** Seconds a player spends per post (matters where sleepiness grows with time) */
  secondsPerPost: number;
  /** Chance to win a playable ad / a location event */
  minigameWin: number;
  eventWin: number;
  /** Components the bot never uses */
  off: Component[];
  /** The run starts with these: friends, and posts with a layer (what one thing is worth, whoever buys it) */
  give?: { friends?: string[]; posts?: { gives: ObjectGives; n: number }[]; clout?: number; /** this many posts of one category that are Viral, Gold Hour and #relatable at once */ gods?: number };
  /** Keep the save as it is after the shop, before these nights (RunRecord.boards) */
  boards?: number[];
  /** Stop after this many nights (default: the whole run) */
  maxNights?: number;
}

/** The old shop grid (boosts, their packs, its refresh): its code is there, but players can't open it */
export const OLD_SHOP: Component[] = ['boosts', 'packs', 'refresh'];
export const DEFAULT_PARAMS: SimParams = { difficulty: 'normal', location: 'bed', secondsPerPost: 3, minigameWin: 0.6, eventWin: 0.7, off: OLD_SHOP };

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
  | 'minigame'
  | 'shop.friend'
  | 'shop.sell'
  | 'shop.object'
  | 'shop.objectPack'
  | 'shop.gift'
  | 'shop.newSet'
  | 'object.use'
  | 'objectPack.use'
  /** an object used out of an open pack (options: all it had) */
  | 'objectPack.pick';
export interface Decision {
  t: DecisionType;
  day: number;
  /** What was picked: offer kind:key, pack id, 'won'/'lost' … */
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
  type: 'offer' | 'pack' | 'voucher' | 'refresh' | 'friend' | 'object' | 'objectPack' | 'gift' | 'newSet';
  /** offer / card kind (category, phone), pack kind, or friend / object / objectPack / gift / newSet */
  kind: string;
  key: string;
  cost: number;
  /** a friend that comes Hyped, Trending or Viral */
  buzz?: Buzz;
  /** your bar is full: it can only be bought by selling one of yours first */
  full?: boolean;
  /** (the bot's answer) sell the friend at this index first */
  sell?: number;
}

export interface CardPick {
  key: string;
}

export interface Env {
  p: SimParams;
  rng: Rng;
  off: Set<Component>;
  /** nights left in the run (incl. tonight) */
  nightsLeft: number;
  /** true while a night is being played  */
  inNight?: boolean;
  /** per-run scratch for bots (cached values…) */
  memo: Map<string, number>;
}

export interface Policy {
  id: string;
  label: string;
  /** What it does, in plain words (the dashboard's "The bots") */
  about?: string;
  /** One post: anything but swiping (like…). Return the night after. */
  onPost(ctx: Ctx, n: NightState, env: Env, save: SaveData): NightState;
  /** Go to sleep now (before the next swipe)? */
  /** Play the playable ad on screen? */
  play?(ctx: Ctx, n: NightState, env: Env): boolean;
  /** Cards to take from a pack / prize (at most `picks`) */
  pickCards(save: SaveData, choices: Choice[], picks: number, env: Env): CardPick[];
  /** Next thing to buy in the morning (null = done) */
  shop(save: SaveData, options: ShopOption[], env: Env): ShopOption | null;
  /** Skip tonight (never a boss)? */
  skip?(save: SaveData, env: Env): boolean;
  /** Use one of your objects on the post on screen now? (its index in save.objects, or null) */
  useObject?(ctx: Ctx, n: NightState, env: Env, save: SaveData): number | null;
  /** An object pack is open (save.objectPack): use it and return the save (core closes it after) */
  objectPack?(save: SaveData, env: Env): SaveData;
  /** The order it puts its friends in, once it has shopped */
  arrange?(friends: string[], save?: SaveData): string[];
}

// ---------- results ----------
export interface NightRecord {
  day: number;
  round: number;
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
  /** Hands scored, and the 🧠 they added */
  hands?: number;
  handBrains?: number;
  bank: number;
  /** how many category / feed / account levels the save has */
  levels: number;
  /** pot play (played nights only) */
  play?: NightPlay;
}

/** How the hands went tonight */
export interface NightPlay {
  /** hands scored, the 🧠 they gave, and how many of each kind */
  hands: number;
  handBrains: number;
  kinds: Partial<Record<HandId, number>>;
  /** a hand still open when the night ended, and what it'd have paid */
  endLostBrains: number;
  /** its hands' Rush, summed (divide by hands) */
  rush: number;
  biggest: number;
  /** good posts scrolled past, and posts put back from the saves (or thrown back by Clickbait) */
  skipped: number;
  putBack: number;
  handsLeft: number;
  objectsUsed: number;
  friends: number;
  /** posts with each layer that scored tonight */
  layers: Record<string, number>;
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
  boards?: SaveData[];
  final: { clout: number; levels: number; friends: string[]; layers: Record<string, number> };
}

// ---------- helpers ----------
export const levelsOf = (s: SaveData) =>
  Object.values(s.catSeen).reduce((a, v) => a + v, 0) +
  Object.values(s.catLike).reduce((a, v) => a + v, 0) +
  Object.values(s.upgrades).reduce((a, v) => a + v, 0);

/** How many posts of the deck have each layer (and how many posts of each category) */
export function layersIn(s: Pick<SaveData, 'deck'>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const c of s.deck ?? []) for (const k of [c.type, c.rarity !== 'common' ? c.rarity : null, c.filter, c.seal]) if (k) out[k] = (out[k] ?? 0) + 1;
  return out;
}

/** Is a pack / offer / card of this kind allowed with these components off? */
export function kindAllowed(kind: string, off: Set<Component>): boolean {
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
    if (c === null || c > s.clout) continue;
    out.push({ id: o.id, type: 'offer', kind: o.kind, key: o.key, cost: c });
  }
  if (!off.has('packs'))
    for (const p of s.shop.packs) {
      const kind = PACK_MAP[p.packId].kind;
      if (p.sold || !kindAllowed(kind, off)) continue;
      const c = packCost(s, p.packId);
      if (c <= s.clout) out.push({ id: p.id, type: 'pack', kind, key: p.packId, cost: c });
    }
  if (!off.has('vouchers'))
    for (const v of [currentVoucher(s)]) {
      if (!v) continue;
      const c = upgradeCost(v.key as UpgradeId, s.upgrades[v.key as UpgradeId], runBalance(s));
      if (Number.isFinite(c) && c <= s.clout) out.push({ id: v.id, type: 'voucher', kind: 'phone', key: v.key, cost: c });
    }
  if (!off.has('refresh') && refreshesLeft(s) > 0 && rerollCost(s) <= s.clout) out.push({ id: 'refresh', type: 'refresh', kind: 'refresh', key: 'refresh', cost: rerollCost(s) });
  if (!off.has('friends'))
    for (const f of s.shop.friends ?? []) {
      const o: ShopOption = { id: f.id, type: 'friend', kind: 'friend', key: f.friend, cost: friendCost(s, f.friend, f.buzz), ...(f.buzz ? { buzz: f.buzz } : {}) };
      if (!buyFriendWhy(s, f.id)) out.push(o);
      // (your bar is full: only bots that sell can take it)
      else if (!f.sold && s.friends.length >= runBalance(s).friends.slots && s.friends.some((id) => s.clout + friendSellValue(friendIn(s, id)!, runBalance(s), s.grown) >= o.cost)) out.push({ ...o, full: true });
    }
  if (!off.has('objects')) {
    for (const o of s.shop.objects ?? []) if (!buyObjectWhy(s, o.id)) out.push({ id: o.id, type: 'object', kind: 'object', key: o.object, cost: objectCost(s, o.object) });
    for (const o of s.shop.objectPacks ?? []) if (!buyObjectPackWhy(s, o.id)) out.push({ id: o.id, type: 'objectPack', kind: 'objectPack', key: `${packKind(o)}.${o.size}`, cost: objectPackCost(s, o.size, o.kind) });
  }
  if (!off.has('gift'))
    for (const g of s.shop.gift?.boxes ?? []) if (!openGiftWhy(s, g.id)) out.push({ id: g.id, type: 'gift', kind: 'gift', key: g.friend, cost: giftCost(s) });
  if ((!off.has('friends') || !off.has('objects')) && newSetCost(s) <= s.clout) out.push({ id: 'newSet', type: 'newSet', kind: 'newSet', key: 'newSet', cost: newSetCost(s) });
  return out;
}

/** Cards a bot may take (allowed) */
export const allowedCards = (_s: SaveData, choices: Choice[], off: Set<Component>) => choices.filter((c) => kindAllowed(c.kind, off));

// ---------- the night ----------
interface NightOut {
  night: NightState;
  save: SaveData;
  play?: NightPlay;
}

/** Cards from a free pack / prize: to the save right away. */
function takeCards(ctx: Ctx, n: NightState, save: SaveData, choices: Choice[], picks: number, policy: Policy, env: Env, t: DecisionType, log?: Decision[]): NightOut {
  const allowed = allowedCards(save, choices, env.off);
  const taken = policy.pickCards(save, allowed, picks, env).slice(0, picks);
  for (const pk of taken) {
    const c = allowed.find((x) => x.key === pk.key);
    if (!c) continue;
    save = applyChoice(save, c);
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
 * Returns the ended night and the save (upgrades taken mid-night land in it right away).
 */
export function playNight(save: SaveData, policy: Policy, env: Env, log?: Decision[]): NightOut {
  let ctx = ctxFromSave(save);
  let n = startNight(save, undefined, ctx);
  let guard = 0;
  const off = env.off;
  env = { ...env, inNight: true };
  const st: NightPlay = { hands: 0, handBrains: 0, kinds: {}, endLostBrains: 0, rush: 0, biggest: 0, skipped: 0, putBack: 0, handsLeft: 0, objectsUsed: 0, friends: ctx.friends.length, layers: {} };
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
    // objects on the post on screen (before its like)
    for (let k = 0; k < 3 && !off.has('objects') && policy.useObject && save.objects?.length; k++) {
      const i = policy.useObject(ctx, n, env, save);
      const id = i === null ? undefined : save.objects[i];
      if (i === null || !id || applyObjectWhy(ctx, n, id) || runUseWhy(save, OBJECT_MAP[id].gives, true)) break;
      n = applyObject(ctx, n, id);
      save = useUp(save, i);
      ctx = ctxFromSave(save);
      const g = OBJECT_MAP[id].gives;
      if (g.kind === 'level' || g.kind === 'run') {
        save = runUse(save, g, 'night', n.index, id);
        ctx = ctxFromSave(save);
      }
      st.objectsUsed++;
      log?.push({ t: 'object.use', day: n.day, key: id, kind: 'object' });
    }
    if (n.ended) break;
    n = policy.onPost(ctx, n, env, save);
    ({ night: n, save } = openGifts(ctx, n, save, policy, env, log));
    if (n.ended) break;
    n = tick(ctx, n, env.p.secondsPerPost);
    if (n.ended) break;
    // no skips left: it has to like it
    if (mustStay(n)) n = likeCurrent(n, ctx);
    // #motivation's clout is yours as its hand scores
    const paid = paySeals(save, n);
    if (paid !== save) ctx = ctxFromSave((save = paid));
    if (n.ended) break;
    const from = n.index;
    n = nextPost(ctx, n);
    const got = objectForSkip(save, n.posts[from], n.seed, ctx.b);
    if (got) save = addObject(save, got, ctx.b);
  }
  if (!n.ended) n = { ...n, ended: 'hands' };
  if (n.pot?.posts.length) st.endLostBrains = scorePot(ctx.b, n.pot, n.seenCount, () => '', friendsNow(ctx, n), handFacts(ctx, n), (n.hands ?? []).map((h) => h.id)).total;
  for (const h of n.hands ?? []) {
    st.hands++;
    st.handBrains += h.extra;
    st.kinds[h.id] = (st.kinds[h.id] ?? 0) + 1;
    st.rush += h.mult;
    st.biggest = Math.max(st.biggest, h.extra);
    for (const l of h.postLayers ?? []) for (const k of [l.rarity, l.filter, l.seal]) if (k) st.layers[k] = (st.layers[k] ?? 0) + 1;
  }
  st.skipped = n.skipped ?? 0;
  st.putBack = n.putBack ?? 0;
  st.handsLeft = n.handsLeft;
  return { night: n, save, play: st };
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
    if (o.type === 'friend' && o.sell !== undefined) {
      const sold = s.friends[o.sell];
      const after = buyFriend(sellFriendAt(s, o.sell), o.id);
      if (after.friends.includes(o.key)) {
        s = after;
        log.push({ t: 'shop.sell', day: s.day, key: sold, kind: 'sell' });
      }
    } else if (o.type === 'offer') s = buyOffer(s, o.id);
    else if (o.type === 'voucher') s = buyVoucher(s, o.id);
    else if (o.type === 'refresh') s = reroll(s);
    else if (o.type === 'friend') s = buyFriend(s, o.id);
    else if (o.type === 'object') s = buyObject(s, o.id);
    else if (o.type === 'gift') s = openGift(s, o.id);
    else if (o.type === 'newSet') s = newFriendSet(s);
    else if (o.type === 'objectPack') {
      s = buyObjectPack(s, o.id);
      if (s.objectPack) {
        const deckBefore = s.deck;
        const pack = s.objectPack;
        s = policy.objectPack ? policy.objectPack(s, env) : s;
        for (const i of s.objectPack?.used ?? []) log.push({ t: 'objectPack.pick', day: s.day, key: pack.objects[i], kind: o.key, options: pack.objects });
        if (s.deck !== deckBefore) log.push({ t: 'objectPack.use', day: s.day, key: o.key, kind: 'objectPack' });
        s = closeObjectPack(s);
      }
    } else {
      s = startPack(s, o.id);
      const op = s.openPack;
      if (op) {
        const picks = policy.pickCards(s, allowedCards(s, op.choices, env.off), op.picksLeft, env).slice(0, op.picksLeft);
        for (const pk of picks) {
          if (!s.openPack) break;
          const next = pickFromPack(s, pk.key);
          if (next !== s) log.push({ t: 'pack.pick', day: s.day, key: `${op.pack.kind}:${pk.key}`, kind: op.pack.kind, options: op.choices.map((c) => `${c.kind}:${c.key}`) });
          s = next;
        }
        s = closePack(s);
      }
    }
    if (s === before) break; // couldn't buy: stop
    log.push({ t: `shop.${o.type}` as DecisionType, day: s.day, key: o.key, kind: o.kind, cost: o.cost, options });
  }
  return policy.arrange ? { ...s, friends: policy.arrange(s.friends, s) } : s;
}

// ---------- the run ----------
/** A new run with something extra: friends in the bar, a layer on some posts (spread over the categories) */
function giveStart(save: SaveData, g: NonNullable<SimParams['give']>): SaveData {
  let deck = save.deck ?? [];
  const suits = SUITS.map((t) => deck.filter((c) => c.type === t).map((c) => c.id));
  let at = 0;
  for (const p of g.posts ?? []) {
    const bad = deck.filter((c) => c.type === 'ads').map((c) => c.id);
    const ids = Array.from({ length: p.n }, () => (p.gives.kind === 'delete' ? bad.shift() : suits[(save.seed + at) % 4][Math.floor(at++ / 4)]));
    deck = p.gives.kind === 'delete' ? deck.filter((c) => !ids.includes(c.id)) : deck.map((c) => (ids.includes(c.id) ? giveTo(p.gives, c) : c));
  }
  const one = SUITS[save.seed % 4];
  let gods = g.gods ?? 0;
  if (gods) deck = deck.map((c) => (c.type === one && gods-- > 0 ? { ...c, rarity: 'viral', filter: 'goldhour', seal: 'relatable' } : c));
  return { ...save, deck, friends: [...save.friends, ...(g.friends ?? [])], clout: save.clout + (g.clout ?? 0) };
}

export function simulateRun(seed: number, policy: Policy, params: Partial<SimParams> = {}): RunRecord {
  const p: SimParams = { ...DEFAULT_PARAMS, ...params };
  const env: Env = { p, rng: rngFor('sim', seed, policy.id), off: new Set(p.off), nightsLeft: 0, memo: new Map() };
  let save: SaveData = startAs({ ...newSave(seed), difficulty: p.difficulty, location: p.location, firstNightDone: true }, p.character);
  if (p.give) save = giveStart(save, p.give);
  const total = Math.min(p.maxNights ?? Infinity, totalNights(save));
  const nights: NightRecord[] = [];
  const decisions: Decision[] = [];
  let diedOn: number | null = null;
  let diedReason: string | null = null;
  const boards: SaveData[] = [];
  while (save.day <= total && !save.runOver && !save.runWon) {
    if (p.boards?.includes(save.day)) boards.push(save);
    env.nightsLeft = total - save.day + 1;
    const day = save.day;
    const base = { day, round: roundOf(day), boss: bossFor(save, day) };
    if (!isBossNight(day) && !env.off.has('skips') && policy.skip?.(save, env)) {
      const r = skipRewardFor(save);
      save = skipNight(save);
      decisions.push({ t: 'night.skip', day, key: r.kind });
      nights.push({ ...base, skipped: true, target: 0, total: 0, margin: 0, passed: true, reason: 'skipped', posts: 0, liked: 0, combos: 0, bank: save.clout, levels: levelsOf(save) });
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
      reason: r.reason,
      posts: r.postsSeen,
      liked: r.liked,
      combos: r.comboHits,
      hands: (r.hands ?? []).length,
      handBrains: (r.hands ?? []).reduce((a, h) => a + h.extra, 0),
      bank: save.clout,
      levels: levelsOf(save),
      play: played.play,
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
    ...(p.boards ? { boards } : {}),
    final: { clout: save.clout, levels: levelsOf(save), friends: save.friends, layers: layersIn(save) },
  };
}

