/**
 * Bots for the simulation lab: one per play style, for the pot (hands.ts: every good post you see goes into the pot,
 * a like cashes it out as dopamine × Rush; Ads break it, Clickbait burns half and cashes the rest, Your ex takes a
 * like, Rage bait blocks likes for a few posts; the last like ends the night).
 *
 *  - random     : likes half the posts, buys and uses whatever. The floor: if it wins, the game is too easy.
 *  - careful    : cashes out as soon as the pot is worth ~¾ of its share of what the night still needs.
 *  - pusher     : pushes its luck: holds the pot until it's worth twice its share.
 *  - streaker   : builds the deck around one category (category friends, category objects, Black & White,
 *                 #relatable), turns posts into it, and cashes at its share.
 *  - collector  : friends and objects first, uses its objects as soon as they fit; cashes at its share.
 *  - planner    : the ceiling: cashes when holding one more post is worth less than cashing now (the risk from
 *                 the bad posts left in this pass of the deck), values everything over the nights left.
 *  - skipper    : the planner, skipping every night whose skip reward beats a night's pay (and nights that look lost).
 *
 * Every smart bot: never spends its last like unless that pot passes the night (or the night is ending), stops
 * liking once the night is passed (unused likes pay clout), cashes before a bad post it can foresee (Reveal),
 * and buys in the morning by a paired what-if (tomorrow night with and without it), weighted by its taste.
 */
import { badOf, dealtThisPass, SUITS } from '../deck';
import { applyObjectWhy, canLike, Ctx, foreseeCount, isInteractive, likeCurrent, potNow, upcomingPosts } from '../engine';
import { buyFriend, buyObject } from '../friendShop';
import { FRIEND_MAP } from '../friends';
import { openGift } from '../giftShop';
import { chainPostId, potStreaks } from '../hands';
import { runBalance } from '../locations';
import { applyPack, applyPackWhy, buyObjectPack, maxPosts, packPosts, picksLeft } from '../objectPack';
import { OBJECT_MAP, ObjectDef } from '../objects';
import { pick } from '../rng';
import { skipRewardFor, weekOf } from '../run';
import { applyChoice, buyOffer, buyVoucher, Choice, parseCategory, PACK_MAP } from '../shop';
import { DeckCard, NightState, Post, SaveData, TypeId } from '../types';
import { CardPick, Env, levelsOf, Policy, rolloutNight, ShopOption } from './core';

const cur = (n: NightState) => n.posts[n.index];
const isGood = (p: Post | undefined) => !!p && isInteractive(p) && !p.playable;

// ---------- reading the night ----------
/** Posts left tonight, roughly (sleepiness per post so far) */
function postsLeft(ctx: Ctx, n: NightState): number {
  const per = Math.max(ctx.b.sleep.basePerPost * 0.3, n.sleepiness / Math.max(1, n.seenCount));
  return Math.max(0, Math.floor((100 - n.sleepiness) / per));
}

/** The pot before the post on screen joined it: its last streak's category and length */
function potTail(n: NightState): { type: TypeId | null; len: number } {
  const p = cur(n);
  const posts = (n.pot?.posts ?? []).filter((x) => chainPostId(x.id) !== p?.id);
  if (!posts.length) return { type: null, len: 0 };
  const g = potStreaks(posts).groups;
  const last = g[g.length - 1];
  return { type: last?.type ?? null, len: last?.size ?? 0 };
}

/** What's left in this pass of the deck (what a player counting the deck view knows), as shares */
function passRisk(n: NightState) {
  const deck = (n.deck ?? []).filter((c) => !n.deleted?.includes(c.id));
  const dealt = dealtThisPass(n);
  let left = deck.filter((c) => !dealt.has(c.id));
  if (!left.length) left = deck;
  const N = Math.max(1, left.length);
  const bad = (k: string) => left.filter((c) => badOf(c) === k).length / N;
  const good: Partial<Record<TypeId, number>> = {};
  for (const c of left) if (c.type !== 'ads') good[c.type] = (good[c.type] ?? 0) + 1 / N;
  return { ad: bad('ad'), clickbait: bad('clickbait'), ex: bad('ex'), rage: bad('ragebait'), good };
}

interface CashStyle {
  /** cash once the pot is worth this × its share of what's still needed (share = needed / likes left) */
  share: number;
  /** cash by expected value instead (planner) */
  ev?: boolean;
}

/** Cash the pot out on the post on screen now? */
function wantsCash(ctx: Ctx, n: NightState, style: CashStyle): boolean {
  if (!canLike(n) || !isGood(cur(n))) return false;
  const pot = potNow(ctx, n);
  if (!pot || n.earned >= n.target) return false;
  const needed = n.target - n.earned;
  const V = pot.total;
  const R = postsLeft(ctx, n);
  if (V >= needed || R <= 2) return true;
  // the last like ends the night: only on a pot that passes it
  if (n.likesLeft <= 1) return false;
  // a bad post coming (Reveal): an Ad or Clickbait hits the pot; Your ex on 2 likes leaves 1; Rage bait locks it in
  const next = foreseeCount(ctx) > 0 ? upcomingPosts(ctx, n, 1)[0] : undefined;
  const share = needed / n.likesLeft;
  if (next?.bad && (next.bad === 'ad' || next.bad === 'clickbait' || next.bad === 'ragebait') && V >= share * 0.3) return true;
  if (!style.ev) return V >= share * style.share;
  // expected value of one more post vs cashing now
  const r = passRisk(n);
  const tail = { type: cur(n).type, len: 0 };
  const g = potStreaks(n.pot!.posts).groups;
  tail.len = g[g.length - 1]?.size ?? 1;
  const k = Math.max(1, n.pot!.posts.length);
  const add = pot.points / k;
  let hold = 0;
  for (const [t, p] of Object.entries(r.good) as [TypeId, number][]) {
    const dRush = t === tail.type ? tail.len * ctx.b.pot.streakStep : 0;
    hold += p * (pot.points + add) * (pot.mult + dRush);
  }
  hold += r.clickbait * V * 0.5 + r.ex * V * (n.likesLeft > 2 ? 1 : 0.5) + r.rage * V * 0.85;
  // a like spent on a small pot is a like missing later
  return V >= hold && V >= share * 0.5;
}

// ---------- objects at night ----------
type Taste = (save: SaveData, kind: string, key: string) => number;

interface ObjStyle {
  /** use layers as soon as a good post fits, not only on the post it cashes on */
  eager: boolean;
  /** the category it builds towards (category objects turn posts into it) */
  pet?: (save: SaveData) => TypeId;
}

function nightObject(ctx: Ctx, n: NightState, save: SaveData, cash: CashStyle, os: ObjStyle): number | null {
  const objs = save.objects ?? [];
  const p = cur(n);
  if (!p || !objs.length) return null;
  const tail = potTail(n);
  const breaks = isGood(p) && tail.type !== null && p.type !== tail.type && p.filter !== 'bw';
  const cashing = wantsCash(ctx, n, cash);
  const pet = os.pet?.(save);
  for (let i = 0; i < objs.length; i++) {
    const o = OBJECT_MAP[objs[i]];
    if (!o || applyObjectWhy(ctx, n, o.id)) continue;
    const g = o.gives;
    if (!isGood(p)) {
      // bad posts: delete the worst ones (an Ad first)
      if (g.kind === 'delete' && (p.bad === 'ad' || p.bad === 'clickbait' || os.eager)) return i;
      continue;
    }
    if (g.kind === 'delete') {
      // the streaker deletes posts of other categories
      if (pet && p.type !== pet && os.eager) return i;
      continue;
    }
    if (g.kind === 'type') {
      if (breaks && g.id === tail.type) return i;
      if (pet && g.id === pet && p.type !== pet) return i;
      continue;
    }
    if (g.kind === 'filter' && g.id === 'bw') {
      if (breaks) return i;
      continue;
    }
    // multipliers (Viral, Trending, Gold Hour, Sparkle): best on the post that cashes; +dopamine / hashtags: any good post
    const mult = (g.kind === 'rarity' && g.id !== 'rare') || g.kind === 'filter';
    if (mult ? cashing || (os.eager && tail.len >= 1) : os.eager || tail.len >= 1 || cashing) return i;
  }
  return null;
}

// ---------- object packs in the morning ----------
/** The category most of the deck is (its biggest suit) */
const mainSuit = (deck: DeckCard[]): TypeId =>
  [...SUITS].sort((a, z) => deck.filter((c) => c.type === z).length - deck.filter((c) => c.type === a).length)[0];

const badRank = (c: DeckCard) => ['ad', 'clickbait', 'ragebait', 'ex'].indexOf(badOf(c) ?? 'ex');

/** Which of the pack's posts this object would go on (empty: not worth using) */
function packTargets(save: SaveData, o: ObjectDef, suit: TypeId): string[] {
  const max = maxPosts(o, runBalance(save));
  const posts = packPosts(save);
  const g = o.gives;
  let pickd: DeckCard[];
  if (g.kind === 'delete') pickd = posts.filter((c) => c.type === 'ads').sort((a, z) => badRank(a) - badRank(z));
  else if (g.kind === 'type') pickd = g.id === suit ? posts.filter((c) => c.type !== 'ads' && c.type !== suit) : [];
  else pickd = posts.filter((c) => c.type === suit).concat(posts.filter((c) => c.type !== 'ads' && c.type !== suit));
  return pickd.slice(0, max).map((c) => c.id);
}

function usePack(save: SaveData, env: Env, night: Policy, plan: boolean, pet: ((s: SaveData) => TypeId) | undefined, quick: boolean): SaveData {
  let s = save;
  for (let guard = 0; guard < 3 && s.objectPack && picksLeft(s) > 0; guard++) {
    const suit = pet?.(s) ?? mainSuit(s.deck ?? []);
    const op = s.objectPack;
    const cands = op.objects
      .map((id, i) => ({ i, o: OBJECT_MAP[id], ids: packTargets(s, OBJECT_MAP[id], suit) }))
      .filter((c) => c.ids.length && !applyPackWhy(s, c.i, c.ids));
    if (!cands.length) break;
    let best = cands[0];
    if (quick || env.inRollout) {
      // deleting bad posts first, then a category, then the rarest layer
      const rank = (o: ObjectDef) => (o.gives.kind === 'delete' ? 0 : o.gives.kind === 'type' ? 1 : o.tier === 'rare' ? 2 : o.tier === 'uncommon' ? 3 : 4);
      best = [...cands].sort((a, z) => rank(a.o) - rank(z.o))[0];
    } else {
      let bv = -Infinity;
      for (const c of cands) {
        const v = gainOf(s, applyPack(s, c.i, c.ids), night, env, plan);
        if (v > bv) [bv, best] = [v, c];
      }
      if (bv <= 0) break;
    }
    s = applyPack(s, best.i, best.ids);
  }
  return s;
}

// ---------- valuing a purchase: paired what-if of tomorrow night ----------
/** How many nights a permanent change pays for (discounted) */
const horizon = (env: Env, plan: boolean) => {
  if (!plan) return 1;
  let h = 0;
  for (let k = 0; k < Math.min(env.nightsLeft, 8); k++) h += Math.pow(0.88, k);
  return h;
};

/** Everything about a save that changes tomorrow night */
const stateKey = (s: SaveData) =>
  [
    s.day,
    s.shop?.rerolls ?? 0,
    s.shop?.friendSets ?? 0,
    levelsOf(s),
    (s.friends ?? []).join(','),
    (s.objects ?? []).join(','),
    (s.deck ?? []).map((c) => `${c.type[0]}${c.rarity[0]}${c.filter ?? ''}${c.seal ?? ''}`).join(''),
    s.nextNightBuffs.map((b) => b.friend ?? b.source).join(','),
  ].join('|');

function baseline(save: SaveData, night: Policy, env: Env): number {
  const k = `base:${stateKey(save)}`;
  let v = env.memo.get(k);
  if (v === undefined) env.memo.set(k, (v = rolloutNight(save, night, env).total));
  return v;
}

function gainOf(save: SaveData, after: SaveData, night: Policy, env: Env, plan: boolean): number {
  const d = rolloutNight({ ...after, clout: save.clout }, night, env).total - baseline(save, night, env);
  return d * horizon(env, plan);
}

/** Quick order for cards picked mid-night (no what-ifs there) */
function quickCardScore(save: SaveData, c: Choice, taste: Taste): number {
  const r = { common: 1, uncommon: 2, rare: 3, legend: 4 }[c.rarity ?? 'common'] ?? 1;
  const base = c.kind === 'category' ? 5 : c.kind === 'phone' ? 4 : 2;
  return (base + r) * taste(save, c.kind, c.key);
}

function smartCards(save: SaveData, choices: Choice[], picks: number, env: Env, night: Policy, plan: boolean, taste: Taste): CardPick[] {
  const scored =
    env.inNight || env.inRollout
      ? choices.map((c) => ({ c, v: quickCardScore(save, c, taste) }))
      : choices.map((c) => ({ c, v: gainOf(save, applyChoice(save, c), night, env, plan) * taste(save, c.kind, c.key) + 0.01 * quickCardScore(save, c, taste) }));
  return scored
    .sort((a, z) => z.v - a.v)
    .slice(0, picks)
    .map((x) => ({ key: x.c.key }));
}

/** The save after buying `o` (money no object), for its what-if */
function afterBuying(save: SaveData, o: ShopOption, env: Env, night: Policy, plan: boolean, pet?: (s: SaveData) => TypeId): SaveData | null {
  const rich = { ...save, clout: 1e9 };
  switch (o.type) {
    case 'offer':
      return buyOffer(rich, o.id);
    case 'voucher':
      return buyVoucher(rich, o.id);
    case 'friend':
      return buyFriend(rich, o.id);
    case 'object':
      return buyObject(rich, o.id);
    case 'gift':
      return openGift(rich, o.id);
    case 'objectPack': {
      const opened = buyObjectPack(rich, o.id);
      return opened.objectPack ? { ...usePack(opened, env, night, plan, pet, true), objectPack: null } : null;
    }
    default:
      return null;
  }
}

function smartShop(save: SaveData, opts: ShopOption[], env: Env, night: Policy, plan: boolean, taste: Taste, pet?: (s: SaveData) => TypeId): ShopOption | null {
  const values = new Map<string, number>();
  const buyable = opts.filter((o) => o.type !== 'refresh' && o.type !== 'newSet');
  for (const o of buyable) {
    if (o.type === 'pack') continue;
    const k = `opt:${stateKey(save)}:${o.id}`;
    let v = env.memo.get(k);
    if (v === undefined) {
      const after = afterBuying(save, o, env, night, plan, pet);
      // a gift is for one night only
      v = after ? gainOf(save, after, night, env, plan && o.type !== 'gift') : 0;
      env.memo.set(k, v);
    }
    values.set(o.id, v * taste(save, o.kind, o.key));
  }
  // card packs: picks × what a card of that kind seems worth today
  const known = buyable.filter((o) => (o.kind === 'category' || o.kind === 'phone') && (values.get(o.id) ?? 0) > 0).map((o) => ({ kind: o.kind, v: values.get(o.id)! }));
  const avg = (kind?: string) => {
    const xs = known.filter((x) => !kind || x.kind === kind).map((x) => x.v);
    return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
  };
  for (const o of buyable)
    if (o.type === 'pack') {
      const pk = PACK_MAP[o.key];
      values.set(o.id, pk.picks * (avg(pk.kind) || avg() || o.cost * 0.4) * 1.15 * taste(save, pk.kind, o.key));
    }
  const best = buyable
    .map((o) => ({ o, r: (values.get(o.id) ?? 0) / Math.max(1, o.cost) }))
    .filter((x) => x.r > 0.05)
    .sort((a, z) => z.r - a.r)[0];
  if (best) return best.o;
  // nothing worth it: a new set of friends / objects, or a refresh, once, if money is left for a buy after
  if (!plan) return null;
  const newSet = opts.find((o) => o.type === 'newSet');
  if (newSet && (save.shop?.friendSets ?? 0) < 1 && save.clout - newSet.cost >= 6) return newSet;
  const refresh = opts.find((o) => o.type === 'refresh');
  if (refresh && (save.shop?.rerolls ?? 0) < 1 && save.clout - refresh.cost >= 8) return refresh;
  return null;
}

function smartSkip(save: SaveData, env: Env, night: Policy): boolean {
  const r = rolloutNight(save, night, env);
  // a night that looks lost: skipping can't lose
  if (!r.passed) return true;
  const sk = skipRewardFor(save);
  const worth = sk.kind === 'clout' ? sk.amount * 2 : sk.kind === 'category' ? 10 : 4;
  // playing pays the night's clout and opens the shop
  return worth > runBalance(save).clout.perNight.normal + 4;
}

// ---------- building a bot ----------
const noTaste: Taste = () => 1;

interface BotOpts {
  about: string;
  cash: CashStyle;
  taste?: Taste;
  eager?: boolean;
  pet?: (s: SaveData) => TypeId;
  skip?: boolean;
}

function makeBot(id: string, label: string, o: BotOpts): Policy {
  const taste = o.taste ?? noTaste;
  const os: ObjStyle = { eager: !!o.eager, pet: o.pet };
  // what-ifs play tomorrow night the same way, without nested what-ifs
  const fast: Policy = {
    id: `${id}-fast`,
    label,
    onPost: (ctx, n, env) => (!env.off.has('likes') && wantsCash(ctx, n, o.cash) ? likeCurrent(n, ctx) : n),
    useObject: (ctx, n, _env, save) => nightObject(ctx, n, save, o.cash, os),
    pickCards: (save, choices, picks, env) => smartCards(save, choices, picks, env, fast, false, taste),
    shop: () => null,
  };
  return {
    ...fast,
    id,
    about: o.about,
    pickCards: (save, choices, picks, env) => smartCards(save, choices, picks, env, fast, true, taste),
    shop: (save, opts, env) => smartShop(save, opts, env, fast, true, taste, o.pet),
    objectPack: (save, env) => usePack(save, env, fast, true, o.pet, false),
    skip: o.skip ? (save, env) => !env.inRollout && smartSkip(save, env, fast) : undefined,
  };
}

/** The category a streaker builds: the suit its deck has most of (ties: by seed) */
const petOf = (s: SaveData): TypeId => {
  const deck = s.deck ?? [];
  const n = (t: TypeId) => deck.filter((c) => c.type === t).length;
  const best = [...SUITS].sort((a, z) => n(z) - n(a))[0];
  return n(best) > (deck.length - deck.filter((c) => c.type === 'ads').length) / SUITS.length ? best : SUITS[s.seed % SUITS.length];
};
const typeOfKey = (kind: string, key: string): TypeId | null => {
  if (kind === 'category') return key === 'viral' ? null : parseCategory(key).type;
  if (kind === 'friend' || kind === 'gift') {
    const t = FRIEND_MAP[key]?.target;
    return t?.kind === 'type' ? t.id : null;
  }
  if (kind === 'object') {
    const g = OBJECT_MAP[key]?.gives;
    return g?.kind === 'type' ? g.id : null;
  }
  return null;
};
const streakTaste: Taste = (s, kind, key) => {
  const t = typeOfKey(kind, key);
  if (t) return t === petOf(s) ? 2 : 0.4;
  if (kind === 'object') return key === 'make.bw' || key === 'make.relatable' || key === 'make.delete' ? 1.6 : 0.8;
  if (kind === 'friend') return /^(bw|relatable)\./.test(key) ? 1.5 : 0.8;
  if (kind === 'objectPack') return 1.5;
  return 1;
};
const collectorTaste: Taste = (_s, kind) => (kind === 'friend' || kind === 'object' || kind === 'objectPack' || kind === 'gift' ? 2 : 0.6);

// ---------- the bots ----------
/** What every bot but Random does (the dashboard lists it once, above the bots) */
export const SMART_RULES = [
  "Its share: what the night still needs ÷ its likes left.",
  'Cashes out at once when the pot alone passes the night, or when the night is about to end (2 posts of sleep left or less).',
  'Never spends its last like unless that pot passes the night (the last like ends the night).',
  'Stops liking once the night is passed (likes left pay clout).',
  'With Reveal: cashes out before an Ad, Clickbait or Rage bait it can see coming, if the pot is worth 30% of its share or more.',
  "Shop: plays tomorrow night with and without each thing (same feed) and buys the best gain per clout, times the nights left for anything permanent; stops when nothing gains 0.05 per clout. If nothing is worth it: one New set, then one Refresh, if money stays for a buy.",
  'Objects at night: Delete on an Ad or Clickbait; a category object or Black & White on a post that breaks the streak; Viral, Trending, Gold Hour and Sparkle on the post it cashes out on; Hyped and hashtags on a post that continues a streak.',
  "Object packs: tries each object on the pack's posts (Delete on bad posts, its category on the others, layers on its main category) and keeps the best what-if.",
];

export const randomBot: Policy = {
  id: 'random',
  label: 'Random',
  about: 'Likes each post with a 50% chance. Uses one of its objects on 15% of posts, on whatever is on screen. In the shop, 70% chance each step to buy a random thing it can afford. Skips 10% of nights. None of the rules below.',
  onPost(ctx, n, env) {
    if (!env.off.has('likes') && env.rng() < 0.5) n = likeCurrent(n, ctx);
    return n;
  },
  useObject: (_ctx, _n, env, save) => (env.rng() < 0.15 ? Math.floor(env.rng() * (save.objects?.length ?? 0)) : null),
  pickCards(_save, choices, picks, env) {
    const left = choices.slice();
    const out: CardPick[] = [];
    while (out.length < picks && left.length) out.push({ key: left.splice(Math.floor(env.rng() * left.length), 1)[0].key });
    return out;
  },
  shop: (_s, opts, env) => (env.rng() < 0.7 ? pick(env.rng, opts) : null),
  objectPack(save, env) {
    const op = save.objectPack!;
    const posts = packPosts(save);
    const i = Math.floor(env.rng() * op.objects.length);
    const p = posts[Math.floor(env.rng() * posts.length)];
    return p ? applyPack(save, i, [p.id]) : save;
  },
  skip: (_s, env) => env.rng() < 0.1,
};

export const carefulBot = makeBot('careful', 'Careful casher', {
  about: 'Cashes out as soon as the pot is worth ¾ of its share. Never skips.',
  cash: { share: 0.75 },
});
export const pusherBot = makeBot('pusher', 'Pot pusher', {
  about: 'Holds the pot until it is worth twice its share. Never skips.',
  cash: { share: 2 },
});
export const streakerBot = makeBot('streaker', 'Streak builder', {
  about:
    "Builds around one category: the one its deck has most posts of. Cashes out at its share. Shop: that category's friends, boosts and objects count double, other categories' 0.4×; Black & White, #relatable and Delete objects 1.6×, Black & White and #relatable friends 1.5×, object packs 1.5×. At night it turns posts into its category and deletes posts of other categories. Never skips.",
  cash: { share: 1 },
  taste: streakTaste,
  pet: petOf,
  eager: true,
});
export const collectorBot = makeBot('collector', 'Friends & objects', {
  about: 'Cashes out at its share. Shop: friends, objects, object packs and gift boxes count double, everything else 0.6×. Uses its layer objects on the first good post that fits, not waiting for the post it cashes on. Never skips.',
  cash: { share: 1 },
  taste: collectorTaste,
  eager: true,
});
export const plannerBot = makeBot('planner', 'Planner', {
  about:
    "Counts the deck: from what's left in this pass, the chance the next post continues the streak, is another category, or is an Ad, Clickbait, Your ex or Rage bait. Cashes out when seeing one more post is worth no more, on average, than cashing now (and the pot is worth half its share or more). Never skips.",
  cash: { share: 1, ev: true },
});
export const skipperBot = makeBot('skipper', 'Skipper', {
  about:
    "Plays like the Planner. Before each night that can be skipped (not Saturday or Sunday): skips if a what-if says it would lose that night, or if the skip reward is clout or a category level; plays when the reward is a buff (+likes or +Seen). The clout reward (4, +1 a week) always beats a night's pay (3), so it skips every weekday whose reward is clout: about half of them.",
  cash: { share: 1, ev: true },
  skip: true,
});

export const BOTS: Policy[] = [randomBot, carefulBot, pusherBot, streakerBot, collectorBot, plannerBot, skipperBot];
export const BOT_MAP = Object.fromEntries(BOTS.map((b) => [b.id, b])) as Record<string, Policy>;

export const weekLabel = (day: number) => `W${weekOf(day)}`;