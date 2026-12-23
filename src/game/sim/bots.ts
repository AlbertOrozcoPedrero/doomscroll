/**
 * Bots for the simulation lab: one per play style, for hands (hands.ts: every like puts the post in your hand, 5 make
 * a hand and score as dopamine × the hand's Rush; scrolling past a good post costs sleep, saving it doesn't).
 *
 *  - random     : likes half the posts, saves some, buys and uses whatever. The floor: if it wins, the game is too easy.
 *  - careful    : likes what fits a hand of two categories; no saves.
 *  - pusher     : chases one category per hand, saves the others.
 *  - streaker   : the deck around one category (category friends, category objects), and chases it.
 *  - collector  : friends and objects first, uses its objects as soon as they fit; hands of two categories.
 *  - planner    : the ceiling: plays each choice out a few times on what it can know (the next posts, what's left of the
 *                 deck) and takes the best; values everything over the nights left.
 *  - skipper    : the planner, skipping every night whose skip reward beats a night's pay (and nights that look lost).
 *
 * Every smart bot buys in the morning by a paired what-if (tomorrow night with and without it), weighted by its taste.
 */
import { BadKind, badOf, dealtThisPass, SUITS } from '../deck';
import { applyObjectWhy, canLike, Ctx, isInteractive, likeCurrent, nextPost, putBack, skipsBlocked, skipsLeft, toggleSave, upcomingPosts } from '../engine';
import { catLevel } from '../events';
import { buyFriend, buyObject } from '../friendShop';
import { FRIEND_MAP } from '../friends';
import { openGift } from '../giftShop';
import { cardSteps, ChainPost, handOf } from '../hands';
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

// ---------- playing the hand ----------
/** A post as the bots see it: what it adds to a hand (its steps, with your friends), and its category */
interface Card {
  type: TypeId;
  wild: boolean;
  dead: boolean;
  chips: number;
  add: number;
  x: number;
}
const DEAD: Card = { type: 'ads', wild: false, dead: true, chips: 0, add: 0, x: 1 };

function cardOf(ctx: Ctx, p: Pick<ChainPost, 'type' | 'rarity' | 'filter' | 'seal'> & { seen: number }): Card {
  const c: Card = { type: p.type, wild: p.filter === 'bw', dead: false, chips: 0, add: 0, x: 1 };
  for (const st of cardSteps(ctx.b, { id: 'x', ...p, ...(p.rarity === 'common' ? { rarity: undefined } : {}) }, p.type, ctx.friends)) {
    if (st.to === 'chips') c.chips += st.value;
    else if (st.op === 'add') c.add += st.value;
    else c.x *= st.value;
  }
  return c;
}
const cardOfPost = (ctx: Ctx, p: Post) => cardOf(ctx, { type: p.type, rarity: p.rarity, filter: p.filter, seal: p.seal, seen: p.viewReward });

/** the categories in a hand (wild and dead cards don't count) */
const catsOf = (hand: Card[]) => new Set(hand.filter((c) => !c.dead && !c.wild).map((c) => c.type));
/** Does it fit a hand of at most `cats` categories? */
function fits(hand: Card[], c: Card, cats: number): boolean {
  if (c.wild) return true;
  const have = catsOf(hand);
  return have.has(c.type) || have.size < cats;
}

/** What a hand of cards is worth */
function worth(ctx: Ctx, hand: Card[]): number {
  const shape = handOf(hand.map((c, i) => ({ id: `${i}`, type: c.type, seen: 0, ...(c.wild ? { wild: true } : {}), ...(c.dead ? { dead: true } : {}) })));
  let chips = 0;
  let mult = ctx.b.hand.rush[shape.id];
  for (const c of hand) {
    chips += c.chips;
    mult = (mult + c.add) * c.x;
  }
  return chips * mult;
}

type Move = { kind: 'like' | 'skip' | 'save' } | { kind: 'back'; i: number };

/** The night boiled down to cards, to play it out quickly */
interface Table {
  feed: (Card | BadKind)[];
  hand: Card[];
  saved: Card[];
  skips: number;
  rage: number;
  /** Your ex: posts still to like, no saving or skipping */
  ex: number;
  hands: number;
  score: number;
}

function put(ctx: Ctx, t: Table, c: Card) {
  t.hand.push(c);
  if (t.hand.length >= ctx.b.hand.size) {
    t.score += worth(ctx, t.hand);
    t.hand = [];
    t.hands--;
  }
}
/** Past the bad posts, up to the next good one; false: the night is over */
function toGood(ctx: Ctx, t: Table, rng: () => number): boolean {
  while (t.hands > 0 && t.feed.length && typeof t.feed[0] === 'string') {
    const bad = t.feed.shift();
    if (bad === 'ad') put(ctx, t, DEAD);
    else if (bad === 'ex') t.ex = ctx.b.badPosts.exLikes;
    else if (bad === 'clickbait') {
      for (const c of t.saved) t.feed.splice(Math.floor(rng() * ctx.b.badPosts.clickbaitSpread), 0, c);
      t.saved = [];
    } else t.rage = ctx.b.badPosts.rageBaitPosts;
  }
  return t.hands > 0 && t.feed.length > 0;
}
function move(ctx: Ctx, t: Table, m: Move) {
  if (m.kind === 'back') return (t.ex = Math.max(0, t.ex - 1)), put(ctx, t, t.saved.splice(m.i, 1)[0]);
  const c = t.feed.shift() as Card;
  if (t.rage) t.rage--;
  if (m.kind === 'like') (t.ex = Math.max(0, t.ex - 1)), put(ctx, t, c);
  else if (m.kind === 'save') t.saved.push(c);
  else t.skips--;
}
/** The rule of thumb: like what fits (`cats` categories a hand), use the saves that fit, save the others, then skip them */
function thumb(t: Table, cats: number, saves: number): Move {
  const c = t.feed[0] as Card;
  const have = catsOf(t.hand);
  const i = t.saved.findIndex((s) => have.has(s.type));
  if (i >= 0) return { kind: 'back', i };
  if (fits(t.hand, c, cats)) return { kind: 'like' };
  if (t.ex) return { kind: 'like' };
  if (t.saved.length < saves) return { kind: 'save' };
  return t.skips > 0 && !t.rage ? { kind: 'skip' } : { kind: 'like' };
}

function tableOf(ctx: Ctx, n: NightState): Table {
  return {
    feed: [cardOfPost(ctx, cur(n))],
    hand: (n.pot?.posts ?? []).map((p) => (p.dead ? DEAD : cardOf(ctx, p))),
    saved: (n.saved ?? []).map((p) => cardOfPost(ctx, p)),
    skips: skipsLeft(ctx, n),
    rage: skipsBlocked(n) ? n.rageUntil! - n.seenCount + 1 : 0,
    ex: n.exLikes ?? 0,
    hands: n.handsLeft,
    score: 0,
  };
}

/** The best move, by playing each out `tries` times on what a player can know */
function planned(ctx: Ctx, n: NightState, env: Env, tries: number): Move {
  const now = tableOf(ctx, n);
  const saves = ctx.b.start.saves;
  const moves: Move[] = [{ kind: 'like' }];
  if (now.skips > 0 && !now.rage && !now.ex) moves.push({ kind: 'skip' });
  if (now.saved.length < saves && !now.ex) moves.push({ kind: 'save' });
  now.saved.forEach((_, i) => moves.push({ kind: 'back', i }));
  if (moves.length === 1) return moves[0];
  const seen = upcomingPosts(ctx, n).filter((p) => !p.playable).map((p) => p.bad ?? cardOfPost(ctx, p));
  const dealt = dealtThisPass(n);
  const cards = (n.deck ?? []).map((c) => ({ id: c.id, card: badOf(c) ?? cardOf(ctx, { type: c.type, rarity: c.rarity, filter: c.filter, seal: c.seal, seen: ctx.b.categories[c.type].view[0] + catLevel(ctx, n.runDelta, 'see', c.type) * ctx.b.categoryPerk.seenPerLevel }) }));
  const known = new Set(upcomingPosts(ctx, n).map((p) => p.card));
  const left = cards.filter((c) => !dealt.has(c.id) && !known.has(c.id)).map((c) => c.card);
  const need = Math.max(1, n.target - n.earned);
  const totals = moves.map(() => [0, 0]);
  const mix = (xs: (Card | BadKind)[]) => {
    const out = xs.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(env.rng() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  for (let k = 0; k < tries; k++) {
    const feed = [...now.feed, ...seen, ...mix(left), ...mix(cards.map((c) => c.card))];
    const luck = env.rng();
    moves.forEach((m, j) =>
      [1, 2].forEach((cats, c) => {
        const t: Table = { ...now, feed: feed.slice(), hand: now.hand.slice(), saved: now.saved.slice() };
        const rng = () => luck;
        move(ctx, t, m);
        for (let g = 0; g < 90 && toGood(ctx, t, rng); g++) move(ctx, t, thumb(t, cats, saves));
        // reaching the target is what counts; what's over it, a little
        totals[j][c] += Math.min(t.score, need) + (env.inRollout ? 1 : 0.1) * Math.max(0, t.score - need);
      }),
    );
  }
  const best = totals.map((x) => Math.max(...x));
  return moves[best.indexOf(Math.max(...best))];
}

interface HandStyle {
  /** categories in a hand, at most */
  cats: number;
  saves: boolean;
  /** plays each move out this many times instead (planner); not inside what-ifs */
  tries?: number;
  /** it starts its hands with this category */
  pet?: (save: SaveData) => TypeId;
}

/** Plays the post on screen: likes it, saves it (or puts saved ones back first), or leaves it to be skipped */
function playPost(ctx: Ctx, night: NightState, env: Env, save: SaveData, style: HandStyle): NightState {
  let n = night;
  for (let guard = 0; guard < 6 && !n.ended && isGood(cur(n)) && canLike(n) && !cur(n).saved; guard++) {
    let m: Move;
    if (style.tries && !env.inRollout) m = planned(ctx, n, env, style.tries);
    else {
      const t = tableOf(ctx, n);
      m = thumb(t, style.cats, style.saves ? ctx.b.start.saves : 0);
      const pet = style.pet?.(save);
      // (a hand starts with its category, while there are skips)
      if (pet && m.kind === 'like' && !catsOf(t.hand).size && cur(n).type !== pet && t.skips > 3 && !t.rage && !t.ex) m = { kind: 'skip' };
    }
    if (m.kind !== 'back') return m.kind === 'like' ? likeCurrent(n, ctx) : m.kind === 'save' ? toggleSave(ctx, n) : n;
    n = likeCurrent(putBack(ctx, n, m.i), ctx);
    // on to the post it had pushed down
    if (!n.ended) n = nextPost(ctx, n);
  }
  return n;
}

// ---------- objects at night ----------
type Taste = (save: SaveData, kind: string, key: string) => number;

interface ObjStyle {
  /** use layers as soon as a good post fits, not only on the post it cashes on */
  eager: boolean;
  /** the category it builds towards (category objects turn posts into it) */
  pet?: (save: SaveData) => TypeId;
}

function nightObject(ctx: Ctx, n: NightState, save: SaveData, hs: HandStyle, os: ObjStyle): number | null {
  const objs = save.objects ?? [];
  const p = cur(n);
  if (!p || !objs.length) return null;
  const hand = tableOf(ctx, n).hand;
  const good = isGood(p) && canLike(n);
  // it would go into the hand; `off`: it doesn't match what's in it
  const fit = good && fits(hand, cardOfPost(ctx, p), hs.cats);
  const cats = catsOf(hand);
  const off = good && cats.size > 0 && !cats.has(p.type) && p.filter !== 'bw';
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
      if (off && cats.has(g.id)) return i;
      if (pet && g.id === pet && p.type !== pet) return i;
      continue;
    }
    if (g.kind === 'filter' && g.id === 'bw') {
      if (off) return i;
      continue;
    }
    // multipliers (Viral, Trending, Gold Hour, Sparkle): on a post that goes in late; +dopamine / hashtags: any that goes in
    const mult = (g.kind === 'rarity' && g.id !== 'rare') || g.kind === 'filter';
    if (fit && (os.eager || !mult || hand.length >= 2)) return i;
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
  hand: HandStyle;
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
    onPost: (ctx, n, env, save) => (env.off.has('likes') ? n : playPost(ctx, n, env, save, o.hand)),
    useObject: (ctx, n, _env, save) => nightObject(ctx, n, save, o.hand, os),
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
  'Likes a post that fits its hand (the categories it already has, or a new one while it has room for one), saves one that doesn\'t if a save is free, else scrolls past it.',
  'Puts a saved post back as soon as its category is in the hand.',
  'Out of skips (or Rage bait): the post goes into the hand, whatever it is.',
  "Shop: plays tomorrow night with and without each thing (same feed) and buys the best gain per clout, times the nights left for anything permanent; stops when nothing gains 0.05 per clout. If nothing is worth it: one New set, then one Refresh, if money stays for a buy.",
  'Objects at night: Delete on an Ad or Clickbait; a category object or Black & White on a post that doesn\'t match its hand; Viral, Trending, Gold Hour and Sparkle on its 3rd post or later; Hyped and hashtags on any post that goes into its hand.',
  "Object packs: tries each object on the pack's posts (Delete on bad posts, its category on the others, layers on its main category) and keeps the best what-if.",
];

export const randomBot: Policy = {
  id: 'random',
  label: 'Random',
  about: 'Likes each post with a 50% chance, saves 10%, puts a save back on 10% of posts. Uses one of its objects on 15% of posts, on whatever is on screen. In the shop, 70% chance each step to buy a random thing it can afford. Skips 10% of nights. None of the rules below.',
  onPost(ctx, n, env) {
    if (env.off.has('likes')) return n;
    if (n.saved?.length && env.rng() < 0.1) n = putBack(ctx, n, 0);
    const roll = env.rng();
    if (roll < 0.5) n = likeCurrent(n, ctx);
    else if (roll < 0.6) n = toggleSave(ctx, n);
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

export const carefulBot = makeBot('careful', 'Careful', {
  about: 'Hands of two categories. No saves. Never skips a night.',
  hand: { cats: 2, saves: false },
});
export const pusherBot = makeBot('pusher', 'One-category chaser', {
  about: 'Hands of one category, whichever comes first; saves the others. Never skips a night.',
  hand: { cats: 1, saves: true },
});
export const streakerBot = makeBot('streaker', 'Deck builder', {
  about:
    "Builds around one category: the one its deck has most posts of. Hands start with it, two categories at most. Shop: that category's friends, boosts and objects count double, other categories' 0.4×; Black & White, #relatable and Delete objects 1.6×, Black & White and #relatable friends 1.5×, object packs 1.5×. At night it turns posts into its category and deletes posts of other categories. Never skips.",
  hand: { cats: 2, saves: true, pet: petOf },
  taste: streakTaste,
  pet: petOf,
  eager: true,
});
export const collectorBot = makeBot('collector', 'Friends & objects', {
  about: 'Hands of two categories. Shop: friends, objects, object packs and gift boxes count double, everything else 0.6×. Uses its layer objects on the first good post that fits. Never skips.',
  hand: { cats: 2, saves: true },
  taste: collectorTaste,
  eager: true,
});
export const plannerBot = makeBot('planner', 'Planner', {
  about:
    "On each post plays every choice out 12 times on what a player can know (the next posts it sees, the cards left in the deck) and takes the one that gets closest to the target. Never skips a night.",
  hand: { cats: 2, saves: true, tries: 12 },
});
export const skipperBot = makeBot('skipper', 'Skipper', {
  about:
    "Plays like the Planner. Before each night that can be skipped (not Saturday or Sunday): skips if a what-if says it would lose that night, or if the skip reward is clout or a category level; plays when the reward is a buff (+1 hand or +Seen). The clout reward (4, +1 a week) always beats a night's pay (3), so it skips every weekday whose reward is clout: about half of them.",
  hand: { cats: 2, saves: true, tries: 12 },
  skip: true,
});

export const BOTS: Policy[] = [randomBot, carefulBot, pusherBot, streakerBot, collectorBot, plannerBot, skipperBot];
export const BOT_MAP = Object.fromEntries(BOTS.map((b) => [b.id, b])) as Record<string, Policy>;

export const weekLabel = (day: number) => `W${weekOf(day)}`;