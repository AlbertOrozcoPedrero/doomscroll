/**
 * Bots for the simulation lab.
 *
 *  - random     : taps whatever, buys whatever it can afford. The floor: if it wins often, the game is too easy.
 *  - greedy     : sensible taps (likes good posts while it has likes, shares when it can, reports bad posts,
 *                 sleeps right before the night would end). Shop: buys what helps TONIGHT the most per 🧠
 *                 (a paired what-if of tomorrow night with and without the purchase).
 *  - lookahead  : plans its likes / shares on the upcoming feed (the posts are deterministic), values
 *                 permanent upgrades over the nights left, refreshes, and skips a night when the skip
 *                 is worth more than playing (or the night looks lost).
 *  - archetypes : lookahead players with a taste: a category specialist, a friend collector, a hoarder
 *                 (vouchers + items) and a skipper.
 */
import { TYPE_MAP, TYPES } from '../content';
import {
  canFollow,
  comboMatches,
  Ctx,
  followCurrent,
  isInteractive,
  likeCurrent,
  reportCurrent,
  saveCurrent,
  shareBrains,
  shareCurrent,
  shareTargets,
  foreseeCount,
  upcomingPosts,
  useItem,
} from '../engine';
import { FRIEND_MAP } from '../friends';
import { itemInfo } from '../items';
import { pick } from '../rng';
import { skipRewardFor, weekOf } from '../run';
import { applyChoice, buyOffer, buyVoucher, Choice, parseCategory, PACK_MAP } from '../shop';
import { NightState, Post, SaveData, TypeId } from '../types';
import { cardUsable, CardPick, Env, levelsOf, Policy, rolloutNight, ShopOption, withReplace } from './core';

const good = (p: Post) => isInteractive(p) && !!TYPE_MAP[p.type]?.positive;
const cur = (n: NightState) => n.posts[n.index];
const GOOD_TYPES = TYPES.filter((t) => t.positive).map((t) => t.id);

/** Posts left tonight (battery / sleepiness), roughly */
function postsLeft(ctx: Ctx, n: NightState): number {
  const per = ctx.b.battery.perSwipe || 2;
  const byBattery = n.battery / per;
  const sleepPer = Math.max(0.5, n.sleepiness / Math.max(1, n.index + 1));
  const bySleep = (100 - n.sleepiness) / sleepPer;
  return Math.max(1, Math.floor(Math.min(byBattery, bySleep)));
}

/** Is the night about to end (the next swipe or two)? */
function ending(ctx: Ctx, n: NightState): boolean {
  const sleepPer = Math.max(0.5, n.sleepiness / Math.max(1, n.index + 1));
  return n.sleepiness + 1.6 * sleepPer >= 100 || n.battery - 1.6 * (ctx.b.battery.perSwipe || 2) <= 0;
}

/** A combo's worth on a post: the first matching post in its window (in `after`) */
function comboWorth(p: Post, after: Post[]): number {
  if (!p.combo) return 0;
  const win = p.combo.untilHit ? after : after.slice(0, p.combo.window);
  const hit = win.find((q) => comboMatches(p.combo!.match, q));
  if (!hit) return 0;
  return p.combo.mult > 1 ? (p.combo.mult - 1) * hit.viewReward : p.combo.add ?? 0;
}
const shareWorth = (p: Post) => shareBrains(p) + (p.shareUp ?? 0) + (p.share?.next ? 6 : 0) + (p.share?.item || p.share?.pack ? 10 : 0);

// ---------- items ----------
/**
 * Tune In [type]: keep it until it pays. Use it when a waiting "next [type] post" bonus or combo would land
 * on it and the upcoming post isn't that category, or to replace a bad upcoming post (news, ad, your ex).
 * Not when the night is about to end.
 */
function tuneInNow(ctx: Ctx, n: NightState, type: TypeId): boolean {
  if (ending(ctx, n)) return false;
  const nextUp = n.posts[n.index + 1];
  if (n.tunedIn?.[n.index + 1] || (nextUp && nextUp.type === type)) return false;
  if (n.activeCombos.some((c) => c.match.kind === 'type' && c.match.id === type)) return true;
  return !!nextUp && !good(nextUp);
}
function useItems(ctx: Ctx, n: NightState, env: Env, willLike: boolean): NightState {
  if (env.off.has('items')) return n;
  const end = ending(ctx, n);
  for (let i = n.items.length - 1; i >= 0; i--) {
    const info = itemInfo(n.items[i]);
    const fam = info.family;
    if (fam === 'feed') {
      if (!env.off.has('tuneIn') && info.type && tuneInNow(ctx, n, info.type)) n = useItem(ctx, n, i);
      continue;
    }
    const use =
      fam === 'battery' ? n.battery < n.batteryMax * 0.25
      : fam === 'sleep' ? n.sleepiness > 75
      : fam === 'dopamine' ? end
      : fam === 'post' ? willLike && good(cur(n)) && cur(n).rarity === 'common'
      : true; // charges, packs, friends, upgrades: right away
    if (use) {
      const next = useItem(ctx, n, i);
      if (next !== n) n = next;
    }
  }
  return n;
}

// ---------- the night (shared by greedy / lookahead / archetypes) ----------
interface NightStyle {
  plan: boolean;
  pet?: (save: SaveData) => TypeId | null;
}

function smartPost(ctx: Ctx, n: NightState, env: Env, save: SaveData, st: NightStyle): NightState {
  const p = cur(n);
  const off = env.off;
  if (!isInteractive(p)) return useItems(ctx, n, env, false);
  if (!good(p)) {
    n = useItems(ctx, n, env, false);
    return !off.has('reports') && n.reportsLeft > 0 ? reportCurrent(ctx, n) : n;
  }
  const R = postsLeft(ctx, n);
  // planners only see what the player can foresee (the Reveal upgrade, friends, items); what they see stands in for the rest of the night
  const K = Math.min(R, 30, foreseeCount(ctx, n));
  const plan = st.plan && K > 0;
  const ahead = plan ? upcomingPosts(ctx, n, K) : [];
  const scale = K > 0 ? Math.max(1, R / K) : 1;
  const value = (q: Post, after: Post[]) => q.likeReward + comboWorth(q, after);
  const v = value(p, ahead);
  // like?
  let like = false;
  if (!off.has('likes') && n.likesLeft > 0 && !p.liked) {
    if (plan) {
      const better = ahead.filter((q, i) => good(q) && value(q, ahead.slice(i + 1)) > v).length;
      like = better * scale < n.likesLeft;
    } else {
      const seen = n.posts.slice(0, n.index).filter(good);
      const mean = seen.length ? seen.reduce((a, q) => a + q.likeReward, 0) / seen.length : 0;
      like = n.likesLeft >= R * 0.6 || v >= mean * (1 - n.likesLeft / R);
    }
  }
  n = useItems(ctx, n, env, like);
  if (like) n = likeCurrent(n, ctx);
  // share?
  const targets = off.has('shares') ? [] : shareTargets(ctx, n);
  if (targets.length) {
    let share = true;
    if (plan) {
      const w = shareWorth(cur(n));
      const left = n.shareCharges ?? 1;
      const better = ahead.filter((q) => q.share && shareTargets(ctx, n, q).length && shareWorth(q) > w).length;
      share = better * scale < left;
    }
    if (share) n = shareCurrent(ctx, n, targets[0]);
  }
  // save it for tomorrow (after like / share: a save rules those out)?
  const q = cur(n);
  if (!off.has('saves') && n.savesLeft > 0 && !q.saved && !q.comeback && (q.rarity !== 'common' || v >= 2 * (q.gen?.likeReward ?? q.likeReward))) n = saveCurrent(n, ctx);
  // follow?
  const pet = st.pet?.(save);
  if (!off.has('follows') && canFollow(n) && (pet ? q.type === pet : q.rarity !== 'common')) n = followCurrent(ctx, n);
  return n;
}

const smartSleep = (ctx: Ctx, n: NightState) => ending(ctx, n);

// ---------- valuing a purchase / card: paired what-if of tomorrow night ----------
/** How many nights a permanent change pays for (discounted) */
const horizon = (env: Env, plan: boolean) => {
  if (!plan) return 1;
  let h = 0;
  for (let k = 0; k < Math.min(env.nightsLeft, 8); k++) h += Math.pow(0.88, k);
  return h;
};
const permanent = (kind: string) => kind !== 'items';

type Taste = (save: SaveData, kind: string, key: string) => number;

function baseline(save: SaveData, night: Policy, env: Env): number {
  const k = `base:${save.day}:${save.shop?.rerolls ?? 0}:${save.friends.join(',')}:${save.items.length}:${levelsOf(save)}`;
  let v = env.memo.get(k);
  if (v === undefined) env.memo.set(k, (v = rolloutNight(save, night, env).total));
  return v;
}

function gainOf(save: SaveData, after: SaveData, kind: string, night: Policy, env: Env, plan: boolean): number {
  const d = rolloutNight({ ...after, dopamine: save.dopamine }, night, env).total - baseline(save, night, env);
  return d * (permanent(kind) ? horizon(env, plan) : 1);
}

/** Quick order for cards picked mid-night (no what-ifs there) */
function quickCardScore(save: SaveData, c: Choice, taste: Taste): number {
  const r = { common: 1, uncommon: 2, rare: 3, legend: 4 }[c.rarity ?? 'common'] ?? 1;
  const base = c.kind === 'friends' ? 6 : c.kind === 'category' ? 5 : c.kind === 'phone' ? 4 : c.kind === 'feed' ? 3 : 2;
  return (base + r) * taste(save, c.kind, c.key);
}

function smartCards(save: SaveData, choices: Choice[], picks: number, env: Env, night: Policy, plan: boolean, taste: Taste): CardPick[] {
  const usable = choices.filter((c) => cardUsable(save, c));
  let scored: { c: Choice; v: number }[];
  if (env.inNight || env.inRollout) scored = usable.map((c) => ({ c, v: quickCardScore(save, c, taste) }));
  else
    scored = usable.map((c) => {
      const pk = withReplace(save, c);
      const after = applyChoice(save, c, pk.replaceIndex);
      return { c, v: gainOf(save, after, c.kind, night, env, plan) * taste(save, c.kind, c.key) + 0.01 * quickCardScore(save, c, taste) };
    });
  return scored
    .sort((a, z) => z.v - a.v)
    .slice(0, picks)
    .map((x) => withReplace(save, x.c));
}

function smartShop(save: SaveData, opts: ShopOption[], env: Env, night: Policy, plan: boolean, taste: Taste): ShopOption | null {
  const values = new Map<string, number>();
  const buyable = opts.filter((o) => o.type !== 'refresh');
  // offers and vouchers: a what-if each (cached for the morning: their worth barely changes as you buy)
  for (const o of buyable) {
    if (o.type === 'pack') continue;
    const k = `opt:${save.day}:${save.shop?.rerolls ?? 0}:${o.id}`;
    let v = env.memo.get(k);
    if (v === undefined) {
      const after = o.type === 'voucher' ? buyVoucher({ ...save, dopamine: 1e9 }, o.id) : buyOffer({ ...save, dopamine: 1e9 }, o.id);
      v = gainOf(save, after, o.kind, night, env, plan);
      env.memo.set(k, v);
    }
    values.set(o.id, v * taste(save, o.kind, o.key));
  }
  // packs: picks × what a card of that kind seems worth today (+ the pleasure of choosing)
  const known = [...values.entries()].map(([id, v]) => ({ kind: buyable.find((o) => o.id === id)!.kind, v })).filter((x) => x.v > 0);
  const avg = (kind?: string) => {
    const xs = known.filter((x) => !kind || x.kind === kind).map((x) => x.v);
    return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
  };
  for (const o of buyable)
    if (o.type === 'pack') {
      const pk = PACK_MAP[o.key];
      const per = avg(pk.kind) || avg() || o.cost * 0.4;
      values.set(o.id, pk.picks * per * 1.15 * taste(save, pk.kind, o.key));
    }
  const best = buyable
    .map((o) => ({ o, r: (values.get(o.id) ?? 0) / Math.max(1, o.cost) }))
    .filter((x) => x.r > 0.05)
    .sort((a, z) => z.r - a.r)[0];
  if (best) return best.o;
  // nothing worth it: refresh once or twice if there's money for a buy after
  const refresh = opts.find((o) => o.type === 'refresh');
  if (refresh && plan && (save.shop?.rerolls ?? 0) < 2 && save.dopamine - refresh.cost >= 30) return refresh;
  return null;
}

function smartSkip(save: SaveData, env: Env, night: Policy, eager: number): boolean {
  const r = rolloutNight(save, night, env);
  // a night that looks lost: skipping can't lose
  if (!r.passed) return true;
  const sk = skipRewardFor(save);
  const worth = sk.kind === 'dopamine' ? sk.amount : sk.kind === 'item' ? 25 : sk.kind === 'category' ? 40 : 15;
  // playing banks the surplus and opens the shop
  return worth * eager > r.banked + 15;
}

// ---------- the bots ----------
const noTaste: Taste = () => 1;

export function makeSmart(id: string, label: string, plan: boolean, opts: { taste?: Taste; pet?: (s: SaveData) => TypeId | null; skip?: number } = {}): Policy {
  const taste = opts.taste ?? noTaste;
  const style: NightStyle = { plan, pet: opts.pet };
  // what-ifs play tomorrow night with the cheap style (no feed planning): ~10× faster, same ranking
  const fast: Policy = {
    id: `${id}-fast`,
    label,
    onPost: (ctx, n, env, save) => smartPost(ctx, n, env, save, { plan: false, pet: opts.pet }),
    sleepNow: (ctx, n) => smartSleep(ctx, n),
    pickCards: (save, choices, picks, env) => smartCards(save, choices, picks, env, fast, false, taste),
    shop: () => null,
  };
  const self: Policy = {
    id,
    label,
    onPost: (ctx, n, env, save) => smartPost(ctx, n, env, save, style),
    sleepNow: (ctx, n) => smartSleep(ctx, n),
    pickCards: (save, choices, picks, env) => smartCards(save, choices, picks, env, fast, plan, taste),
    shop: (save, o, env) => smartShop(save, o, env, fast, plan, taste),
    skip: opts.skip ? (save, env) => !env.inRollout && smartSkip(save, env, fast, opts.skip!) : undefined,
  };
  return self;
}

export const randomBot: Policy = {
  id: 'random',
  label: 'Random',
  onPost(ctx, n, env) {
    const r = env.rng;
    const off = env.off;
    if (!off.has('items') && n.items.length && r() < 0.15) n = useItem(ctx, n, Math.floor(r() * n.items.length));
    if (!off.has('likes') && r() < 0.5) n = likeCurrent(n, ctx);
    if (!off.has('reports') && r() < 0.15) n = reportCurrent(ctx, n);
    const t = off.has('shares') ? [] : shareTargets(ctx, n);
    if (t.length && r() < 0.5) n = shareCurrent(ctx, n, pick(r, t));
    if (!off.has('saves') && r() < 0.1) n = saveCurrent(n, ctx);
    if (!off.has('follows') && canFollow(n) && r() < 0.05) n = followCurrent(ctx, n);
    return n;
  },
  sleepNow: (_ctx, n, env) => n.sleepiness > 70 && env.rng() < 0.15,
  pickCards(save, choices, picks, env) {
    const left = choices.filter((c) => cardUsable(save, c));
    const out: CardPick[] = [];
    while (out.length < picks && left.length) out.push(withReplace(save, left.splice(Math.floor(env.rng() * left.length), 1)[0]));
    return out;
  },
  shop: (_s, opts, env) => (env.rng() < 0.7 ? pick(env.rng, opts) : null),
  skip: (_s, env) => env.rng() < 0.1,
};

export const greedyBot = makeSmart('greedy', 'Greedy', false);
export const lookaheadBot = makeSmart('lookahead', 'Lookahead', true, { skip: 1 });

/** The category a specialist plays: the good one it has most levels in (a seeded one at first) */
const petOf = (s: SaveData): TypeId => {
  const lv = (t: TypeId) => (s.catSeen[t] ?? 0) + (s.catLike[t] ?? 0) + Math.max(0, s.typeBias[t] ?? 0);
  const best = [...GOOD_TYPES].sort((a, z) => lv(z) - lv(a))[0];
  return lv(best) > 0 ? best : GOOD_TYPES[s.seed % GOOD_TYPES.length];
};
const keyType = (kind: string, key: string): TypeId | null => {
  if (kind === 'category') return key === 'viral' ? null : parseCategory(key).type;
  if (kind === 'feed') return key.split(':')[0] as TypeId;
  return null;
};
export const specialistBot = makeSmart('specialist', 'Specialist', true, {
  pet: petOf,
  skip: 1,
  taste: (s, kind, key) => {
    const pet = petOf(s);
    if (kind === 'friends') return FRIEND_MAP[key]?.types.includes(pet) ? 2 : 0.7;
    const t = keyType(kind, key);
    return t === null ? 1 : t === pet ? 2 : 0.5;
  },
});
export const collectorBot = makeSmart('collector', 'Friend collector', true, { skip: 1, taste: (_s, kind) => (kind === 'friends' ? 2.5 : 1) });
export const hoarderBot = makeSmart('hoarder', 'Hoarder', true, { skip: 1, taste: (_s, kind) => (kind === 'phone' || kind === 'items' ? 2 : 0.8) });
export const skipperBot = makeSmart('skipper', 'Skipper', true, { skip: 2.5 });

export const BOTS: Policy[] = [randomBot, greedyBot, lookaheadBot, specialistBot, collectorBot, hoarderBot, skipperBot];
export const BOT_MAP = Object.fromEntries(BOTS.map((b) => [b.id, b])) as Record<string, Policy>;

export const weekLabel = (day: number) => `W${weekOf(day)}`;
