/**
 * The night as cards on a table: a fast copy of the hand rules (hands.ts, engine.ts), for the bots to think ahead with.
 * They play it thousands of times: to choose a move at night, and to judge what a purchase is worth.
 *
 * It only holds what a player can know: the posts already on screen, the ones shown as coming next, and which posts
 * are left in the feed (in an order it makes up). __tests__/simTable.test.ts checks its scores against the real ones.
 */
import { BadKind, badOf, dealtDeck, dealtThisPass, FILTERS, isWild, SEALS, SUITS } from '../deck';
import { Ctx, friendsNow, handFacts, isOld, savesLeft, skipsLeft, upcomingPosts } from '../engine';
import { catLevel } from '../events';
import { againFriends, backPays, FriendDef, handEffect, handPays, badPays, buzzEffect, handHas, isHandFriend, likePays, HandFacts, NO_FACTS } from '../friends';
import { bossFactor, cardSteps, ChainPost, fill, HandId, handTotal, mostMade, takeOut, timesOf } from '../hands';
import { applySeen, HookState } from '../hooks';
import { mulberry32, Rng } from '../rng';
import { DeckCard, NightState, Post, TypeId } from '../types';

/** A post as it scores: +chips dopamine, and what it does to the Rush (× mx, then + mb) */
export interface Card {
  /** its category (index in SUITS); -1: a dead card */
  t: number;
  wild: boolean;
  c: number;
  mx: number;
  mb: number;
  /** clout per post of its category in the hand (#motivation) */
  clout: number;
  /** scrolling past it gives an object (#duet) */
  duet: boolean;
  /** it has a rarity, a filter or a hashtag */
  layered?: boolean;
  /** it can't be liked (Old News) */
  old?: true;
  /** clout liking it pays (rule.thirdlike) */
  pay?: number;
  /** you brought it back from your saves, and the clout that pays as it scores (rule.backpay) */
  saved?: true;
  earn?: number;
  /** how much better than a plain post it is (0: plain) */
  plus: number;
  /** what it is brought back from your saves, if a friend minds */
  back?: Card;
  /** what it is as the last post that scores of a full hand, if a friend minds */
  fifth?: Card;
}
export type Item = Card | BadKind;
export const DEAD: Card = { t: -1, wild: false, c: 0, mx: 1, mb: 0, clout: 0, duet: false, plus: 0 };

type Raw = Pick<ChainPost, 'type' | 'rarity' | 'filter' | 'seal' | 'saved' | 'likes' | 'scrolls' | 'wild'> & { seen: number };

/** The friends that need more than the cards themselves (worked out once per bar) */
interface Special {
  hand: FriendDef[];
  again: boolean;
  grows: FriendDef[];
  saved: boolean;
  fifth: boolean;
  /** how many of tonight's first skips leave your feed (rule.clean) */
  cleans: number;
}
const specials = new WeakMap<FriendDef[], Special>();
function special(ctx: Ctx): Special {
  let s = specials.get(ctx.friends);
  if (!s) {
    const fr = ctx.friends;
    s = { hand: fr.filter((f) => f.buzz || isHandFriend(f)), again: againFriends(fr, ctx.b).length > 0, grows: fr.filter((f) => f.grows && !f.of), saved: fr.some((f) => ['saved', 'back3', 'backagain', 'backpay'].includes(f.target.id)), fifth: fr.some((f) => f.target.kind === 'post' && f.target.id === 'fifth'), cleans: fr.filter((f) => f.target.kind === 'rule' && f.target.id === 'clean').length };
    specials.set(fr, s);
  }
  return s;
}

/** `lucky`: Sparkle's luck came up */
export function cardOf(ctx: Ctx, p: Raw, lucky = false, last = false): Card {
  let c = 0;
  let mx = 1;
  let mb = 0;
  for (const st of cardSteps(ctx.b, { id: 'x', ...p, rarity: p.rarity === 'common' ? undefined : p.rarity, sparkle: lucky, wild: p.wild || (isWild(p.filter) && !ctx.b.tonight?.noLayers) }, p.type, ctx.friends, last, last ? againFriends(ctx.friends, ctx.b) : [])) {
    if (st.to === 'chips') c += st.value;
    else if (st.op === 'add') mb += st.value;
    else (mx *= st.value), (mb *= st.value);
  }
  const off = ctx.b.tonight?.noLayers;
  const wild = p.wild || (isWild(p.filter) && !off);
  // (a usual hand: ~40 dopamine × 6)
  const plus = (c - p.seen) / 40 + mb / 6 + (mx - 1) + (wild ? 0.25 : 0);
  const back = !p.saved && special(ctx).saved ? cardOf(ctx, { ...p, saved: true }, lucky) : undefined;
  const pay = likePays(ctx.friends, p.likes).reduce((a, x) => a + x.clout, 0);
  const fifth = !last && (special(ctx).fifth || special(ctx).again) ? cardOf(ctx, p, lucky, true) : undefined;
  const layered = (!!p.rarity && p.rarity !== 'common') || !!p.filter || !!p.seal;
  const earn = p.saved ? backPays(ctx.friends, timesOf(ctx.b, { ...p, wild }, ctx.friends, last ? againFriends(ctx.friends, ctx.b).length : 0)).reduce((a, x) => a + x.clout, 0) : 0;
  return { ...(p.saved ? { saved: true as const } : {}), ...(earn ? { earn } : {}), ...(layered ? { layered } : {}), ...(pay ? { pay } : {}), ...(back ? { back } : {}), ...(fifth ? { fifth } : {}), t: SUITS.indexOf(p.type), wild, c, mx, mb, clout: p.seal && !off && !(ctx.b.tonight?.banned === p.type && !wild) ? SEALS[p.seal].handClout?.(ctx.b) ?? 0 : 0, duet: !!(p.seal && !off && SEALS[p.seal].skipObject), plus };
}

/** The kind of a hand: how many of each category, and how many wild posts */
export function kindOfCounts(n: number[], w: number): HandId {
  let a = 0;
  let b = 0;
  for (const x of n) if (x > a) (b = a), (a = x);
  else if (x > b) b = x;
  if (a + w >= 5) return 'five';
  if (a + w === 4) return 'four';
  const need = (x: number, y: number) => Math.max(0, x - a) + Math.max(0, y - b);
  // (a wild post only stands for a category that's in the hand)
  if (b > 0 && need(3, 2) <= w) return 'full';
  if (a + w === 3) return 'triple';
  return b > 0 && need(2, 2) <= w ? 'twoPair' : 'none';
}

const counts = [0, 0, 0, 0];
function shapeOf(hand: Card[]): { id: HandId; cats: number } {
  counts.fill(0);
  let w = 0;
  for (const c of hand) if (c.wild) w++;
  else if (c.t >= 0) counts[c.t]++;
  let cats = w;
  for (let i = 0; i < 4; i++) if (counts[i]) cats++;
  return { id: kindOfCounts(counts, w), cats };
}

/** What a hand scores, and the clout it pays */
export function worth(ctx: Ctx, hand: Card[], facts: HandFacts = NO_FACTS, done: HandId[] = []): { total: number; clout: number; id: HandId; cats: number } {
  const { id, cats } = shapeOf(hand);
  let chips = ctx.b.hand.dopamine[id] + (ctx.b.hand.perSkipped ?? 0) * (facts.skipped ?? 0);
  let mult = ctx.b.hand.rush[id];
  let clout = 0;
  // only the posts that make the kind score: its category (the first liked, if several are as many), or its pairs
  const most = Math.max(...counts);
  const main = id === 'five' || id === 'four' || id === 'triple' ? hand.find((c) => !c.wild && c.t >= 0 && counts[c.t] === most)?.t : undefined;
  let last: Card | undefined;
  let before = [0, 1];
  let back = 0;
  for (const c of hand) {
    if (id === 'none' || c.t < 0 || !(c.wild || id === 'full' || (main !== undefined ? c.t === main : counts[c.t] >= 2))) continue;
    last = c;
    if (c.saved) back++;
    clout += c.earn ?? 0;
    before = [chips, mult];
    chips += c.c;
    mult = mult * c.mx + c.mb;
    if (c.clout) {
      const same = c.wild ? hand.length : hand.filter((x) => x.wild || x.t === c.t).length;
      if (same >= 2) clout += c.clout * same;
    }
  }
  for (const p of handPays(ctx.friends, id)) clout += p.clout;
  facts = { ...facts, back };
  const sp = special(ctx);
  // (it scored as a plain one above: now as the last one, with its extra times)
  if (last?.fifth && (facts.closed || hand.length === ctx.b.hand.size)) (chips = before[0] + last.fifth.c), (mult = before[1] * last.fifth.mx + last.fifth.mb), (clout += (last.fifth.earn ?? 0) - (last.earn ?? 0));
  for (const f of sp.hand) {
    const own = f.buzz ? buzzEffect(f.buzz, ctx.b) : undefined;
    if (own?.op === 'add') own.to === 'chips' ? (chips += own.value) : (mult += own.value);
    const e = isHandFriend(f) ? handEffect(f, id, cats, facts) : null;
    if (!e) {
      if (own?.op === 'x') mult *= own.value;
      continue;
    }
    if (f.side === 'seen') chips = e.op === 'x' ? chips * e.value : chips + e.value;
    else mult = e.op === 'x' ? mult * e.value : mult + e.value;
    if (own?.op === 'x') mult *= own.value;
  }
  if (ctx.b.hand.mostRush && id !== 'none' && mostMade(facts) === id) mult *= ctx.b.hand.mostRush;
  return { total: handTotal(ctx.b, chips, mult) * bossFactor(ctx.b, id, done), clout, id, cats };
}

export type Move = { kind: 'like' | 'skip' | 'save' } | { kind: 'back'; i: number };

export interface Table {
  /** what's coming: `feed[at]` is on screen */
  feed: Item[];
  at: number;
  hand: Card[];
  saved: Card[];
  /** the hand's places your ex left empty */
  gaps?: number[];
  /** saves left tonight */
  saves: number;
  skips: number;
  /** good posts skipped tonight */
  skipped: number;
  /** the posts rule.clean has taken out since then, and how many of them had a layer */
  gone?: { posts: number; layered: number };
  /** the kind of hand that takes your clout now (Demonetized), and the next good posts the boss likes for you (Butterfingers) */
  taxed?: HandId;
  grabs?: number;
  /** Rage bait: good posts left that can't be liked */
  rage: number;
  likes: number;
  /** the kinds of hand made tonight (missing: none) */
  done?: HandId[];
  score: number;
  clout: number;
  objects: number;
  /** bad posts seen tonight, and how often each growing friend grew in all */
  bad: number;
  grown: Record<string, number>;
}

/** The kinds made this run, with tonight's */
const madeBy = (made: HandFacts['made'], done: HandId[] = []) => {
  if (!done.length) return made;
  const out = { ...made };
  for (const id of done) out[id] = (out[id] ?? 0) + 1;
  return out;
};
/** Your feed as it is by now, for the friends that look at it */
const feedNow = (run: Ctx['run'], { gone }: Table) => {
  if (!gone) return undefined;
  const more = run.joined - run.thin - gone.posts;
  return { thin: Math.max(0, -more), joined: Math.max(0, more), layered: run.layered - gone.layered };
};
const put = (ctx: Ctx, t: Table, c: Card) => {
  if (t.gaps) ({ hand: t.hand, gaps: t.gaps } = { gaps: undefined, ...fill(t.hand, t.gaps, c) });
  else t.hand.push(c);
  t.clout += c.pay ?? 0;
  if (c !== DEAD) t.likes--;
  if (t.hand.length < ctx.b.hand.size && t.likes > 0) return;
  const sp = special(ctx);
  const facts = sp.hand.length || ctx.b.hand.perSkipped || ctx.b.hand.mostRush ? { ...ctx.run, ...feedNow(ctx.run, t), skips: t.skips, skipped: t.skipped, insaves: t.saved.length, savesleft: t.saves, bad: t.bad, last: t.likes <= 0, grown: t.grown, made: madeBy(ctx.run.made, t.done), tonight: t.done ?? [] } : NO_FACTS;
  const w = worth(ctx, t.hand, { ...facts, closed: true }, t.done);
  t.done = [...(t.done ?? []), w.id];
  for (const f of sp.grows) if (handHas(f.grows!, w.id, w.cats, facts)) t.grown = { ...t.grown, [f.id]: (t.grown[f.id] ?? 0) + 1 };
  t.score += w.total;
  t.clout += w.clout;
  t.hand = [];
  t.gaps = undefined;
  const boss = ctx.b.tonight;
  if (!boss) return;
  t.clout -= boss.hitCost ?? 0;
  if (t.taxed) (t.clout -= t.taxed === w.id ? ctx.purse.clout : 0), (t.taxed = undefined);
  if (boss.autoLike) t.grabs = boss.autoLike;
  // (Autoplay: they never come)
  for (let k = 0, j = t.at; k < (boss.autoSkip ?? 0) && t.skips > 0 && j < t.feed.length; )
    if (typeof t.feed[j] === 'string') j++;
    else {
      t.feed.splice(j, 1);
      t.skips--;
      t.skipped++;
      k++;
    }
};

/** Past the bad posts, up to the next good one. False: no more likes or posts */
function toGood(ctx: Ctx, t: Table, rng: Rng): boolean {
  while (t.likes > 0 && t.at < t.feed.length && (typeof t.feed[t.at] === 'string' || (t.grabs && !t.rage && !(t.feed[t.at] as Card).old))) {
    const bad = t.feed[t.at++];
    if (typeof bad !== 'string') {
      t.grabs!--;
      put(ctx, t, bad);
      continue;
    }
    t.bad++;
    for (const p of badPays(ctx.friends)) t.clout += p.clout;
    if (bad === 'ad') put(ctx, t, DEAD);
    else if (bad === 'ex') {
      const liked = t.hand.flatMap((c, i) => (c === DEAD ? [] : [i]));
      if (liked.length) ({ hand: t.hand, gaps: t.gaps } = takeOut(t.hand, t.gaps, liked[Math.floor(rng() * liked.length)]));
    }
    else if (bad === 'ragebait') t.rage = ctx.b.badPosts.rageBaitPosts;
    else {
      for (let k = Math.ceil(t.saved.length * ctx.b.badPosts.clickbaitShare); k > 0; k--) {
        const [c] = t.saved.splice(Math.floor(rng() * t.saved.length), 1);
        t.feed.splice(t.at + Math.floor(rng() * ctx.b.badPosts.clickbaitSpread), 0, c);
      }
    }
  }
  return t.likes > 0 && t.at < t.feed.length;
}

export function makeMove(ctx: Ctx, t: Table, m: Move) {
  if (m.kind === 'back') {
    const x = t.saved.splice(m.i, 1)[0];
    return put(ctx, t, x.back ?? x);
  }
  const c = t.feed[t.at++] as Card;
  if (t.rage) t.rage--;
  if (m.kind === 'like') put(ctx, t, c);
  else if (m.kind === 'save') {
    t.saves--;
    t.saved.push(c);
  }
  else {
    t.skips = Math.max(0, t.skips - 1);
    if (t.skipped++ < special(ctx).cleans) t.gone = { posts: (t.gone?.posts ?? 0) + 1, layered: (t.gone?.layered ?? 0) + (c.layered ? 1 : 0) };
    if (c.duet) t.objects++;
  }
}

export interface Thumb {
  /** at most this many categories in a hand */
  cats: number;
  /** it starts its hands with this category, while it has skips */
  pet?: number;
  /** it doesn't know its posts' layers and friends: only categories */
  blind?: boolean;
}

export const likesRainbow = (friends: FriendDef[]) => friends.some((f) => f.target.kind === 'hand' && f.target.id === 'rainbow');

/** A post this much better than a plain one is worth keeping */
const GREAT = 0.2;

/** The rule of thumb: like what fits the hand, use the saves that fit, keep the good ones for later, else scroll on */
export function thumb(t: Table, s: Thumb): Move {
  const c = t.feed[t.at] as Card;
  counts.fill(0);
  let cats = 0;
  for (const h of t.hand) if (h.t >= 0 && !h.wild && counts[h.t]++ === 0) cats++;
  for (let i = 0; i < t.saved.length && !t.rage; i++) {
    const x = t.saved[i];
    const fits = cats > 0 && (x.wild || (x.t >= 0 && counts[x.t] > 0));
    // (a ×Rush post scores best late in the hand)
    if (fits && (s.blind || x.mx <= 1 || t.hand.length >= 3)) return { kind: 'back', i };
  }
  const free = t.skips > 0;
  if (c.old) return { kind: 'skip' };
  // Rage bait: it can't be liked, so save it if it's worth it, else scroll on
  if (t.rage) return { kind: t.saves > 0 && (c.wild || counts[c.t] > 0 || (!s.blind && c.plus >= GREAT)) ? 'save' : 'skip' };
  const fits = c.wild || counts[c.t] > 0 || cats < s.cats;
  if (fits) {
    if (s.pet !== undefined && !c.wild && cats === 0 && c.t !== s.pet && c.plus < GREAT && t.skips > 3) return { kind: 'skip' };
    return { kind: 'like' };
  }
  const great = !s.blind && c.plus >= GREAT;
  // (the last save is for a good one, or for when it can't skip)
  if (t.saves > 0 && (great || t.saves > 1 || s.blind || !free)) return { kind: 'save' };
  return free ? { kind: 'skip' } : { kind: 'like' };
}

/** Plays the table out by the rule of thumb; stops at `need` dopamine */
export function playOut(ctx: Ctx, t: Table, s: Thumb, rng: Rng, need = Infinity) {
  for (let g = 0; g < 160 && t.score < need && toGood(ctx, t, rng); g++) makeMove(ctx, t, thumb(t, s));
}

// ——— the deck and the night, as a table ———

const seenOf = (ctx: Ctx, type: TypeId, night: Partial<Pick<NightState, 'runDelta' | 'typeSeen' | 'typeLiked' | 'buffs'>>, bonus = 0): number => {
  const b = ctx.b;
  const base = b.categories[type].view[0] + catLevel(ctx, night.runDelta, 'see', type) * b.categoryPerk.seenPerLevel + bonus;
  const buff = (night.buffs ?? []).reduce((a, x) => a + (x.seenAdd && x.type === type ? x.seenAdd : 0), 0);
  if (!ctx.hooks.length) return base + buff;
  const n = { typeSeen: {}, typeLiked: {}, ...night } as NightState;
  return applySeen(ctx.hooks, base + buff, { type } as Post, { seenCount: 0, likedCount: 0, firstOfType: false, night: n } as HookState);
};

/** The counts it scores with if you like it now */
const asLiked = (c: Pick<DeckCard, 'likes' | 'scrolls'> | undefined) => (c ? { likes: (c.likes ?? 0) + 1, scrolls: c.scrolls } : {});
const COUNTS: string[] = ['likes', 'firstlike', 'liked5', 'skipped3', 'thirdlike'];
const countsMatter = (friends: FriendDef[]) => friends.some((f) => COUNTS.includes(f.target.id));

const oldCard = (c: Card): Card => ({ ...c, old: true });
/** A deck's cards for this night: what each would score. `lucky`: the same with Sparkle's luck (the others: the same card) */
function deckItems(ctx: Ctx, deck: DeckCard[], night: Parameters<typeof seenOf>[2]) {
  // (a post's own counts, only if a friend minds them)
  const counts = countsMatter(ctx.friends);
  const cache = new Map<string, { item: Item; lucky?: Card; p: number }>();
  return deck.map((c) => {
    const bad = badOf(c);
    const old = isOld(ctx, { day: ctx.day }, c);
    const key: string = bad ?? `${old ? 'old|' : ''}${c.type}|${c.rarity}|${c.filter}|${c.seal}|${c.bonus ?? 0}${counts ? `|${c.likes ?? 0}|${c.scrolls ?? 0}` : ''}`;
    let x = cache.get(key);
    if (!x) {
      const raw = { type: c.type, rarity: c.rarity, filter: c.filter, seal: c.seal, seen: bad ? 0 : seenOf(ctx, c.type, night, c.bonus), ...asLiked(c) };
      const luck = c.filter && !old ? FILTERS[c.filter].luck?.(ctx.b) : undefined;
      x = bad ? { item: bad, p: 0 } : { item: old ? oldCard(cardOf(ctx, raw)) : cardOf(ctx, raw), ...(luck ? { lucky: cardOf(ctx, raw, true) } : {}), p: luck?.multChance ?? 0 };
      cache.set(key, x);
    }
    return { id: c.id, ...x };
  });
}

/** The first `n` posts of a made-up order of these */
function deal(xs: ReturnType<typeof deckItems>, rng: Rng, n = xs.length): Item[] {
  const pool = xs.slice();
  const out: Item[] = [];
  for (let i = 0; i < pool.length && i < n; i++) {
    const j = i + Math.floor(rng() * (pool.length - i));
    const x = pool[j];
    pool[j] = pool[i];
    out.push(x.lucky && rng() < x.p ? x.lucky : x.item);
  }
  return out;
}
/** The most posts a night can still go through: every like, every skip, the saves, and a feed's bad posts */
const reach = (ctx: Ctx, likes: number, skips: number) => likes + skips + ctx.b.start.saves + 2 * ctx.b.deck.ads;

/** The best move now, by playing each choice out `tries` times. What counts: reaching the target; then likes and clout left. */
export function bestMove(ctx: Ctx, n: NightState, rng: Rng, tries: number, pet?: number, objectRoom = 0): Move {
  const { thin, joined, layered } = handFacts(ctx, n);
  ctx = { ...ctx, friends: friendsNow(ctx, n), run: { ...ctx.run, thin, joined, layered } };
  const b = ctx.b;
  const on = n.posts[n.index];
  if (on.old) return { kind: 'skip' };
  const own = countsMatter(ctx.friends) ? new Map([...(n.deck ?? []), ...(n.added ?? [])].map((c) => [c.id, c])) : undefined;
  const raw = (p: Post): Raw => ({ type: p.type, rarity: p.rarity, filter: p.filter, seal: p.seal, seen: p.viewReward, ...(p.any ? { wild: true } : {}), ...asLiked(own?.get(p.card ?? '')) });
  const now: Table = {
    feed: [cardOf(ctx, raw(on), !!on.sparkled?.mult)],
    at: 0,
    hand: (n.pot?.posts ?? []).map((p) => (p.dead ? DEAD : cardOf(ctx, p, p.sparkle))),
    gaps: n.pot?.gaps,
    saved: (n.saved ?? []).map((p) => cardOf(ctx, raw(p), !!p.sparkled?.mult)),
    saves: savesLeft(ctx, n),
    skips: skipsLeft(ctx, n),
    skipped: n.skipped ?? 0,
    ...(n.taxed ? { taxed: n.taxed } : {}),
    ...(n.grabs ? { grabs: n.grabs } : {}),
    rage: n.noLikes ?? 0,
    likes: n.likesLeft,
    done: (n.hands ?? []).map((h) => h.id),
    score: 0,
    clout: 0,
    objects: 0,
    bad: n.typeSeen.ads ?? 0,
    grown: { ...ctx.run.grown, ...n.grown && Object.fromEntries(Object.entries(n.grown).map(([k, v]) => [k, v + (ctx.run.grown[k] ?? 0)])) },
  };
  const moves: Move[] = now.rage ? [{ kind: 'skip' }] : [{ kind: 'like' }];
  if (now.skips > 0 && !now.rage) moves.push({ kind: 'skip' });
  if (now.saves > 0) moves.push({ kind: 'save' });
  if (!now.rage) now.saved.forEach((_, i) => moves.push({ kind: 'back', i }));
  if (moves.length === 1) return moves[0];

  const cards = deckItems(ctx, dealtDeck(n) ?? [], n);
  const coming = upcomingPosts(ctx, n);
  const byId = new Map(cards.map((c) => [c.id, c.item]));
  const seen: Item[] = coming.map((p): Item => p.bad ?? (p.old ? oldCard(cardOf(ctx, raw(p))) : p.seen ? cardOf(ctx, raw(p), !!p.sparkled?.mult) : byId.get(p.card ?? '') ?? cardOf(ctx, raw(p))));
  const gone = dealtThisPass(n);
  for (const p of coming) if (p.card) gone.add(p.card);
  const left = cards.filter((c) => !gone.has(c.id));
  const need = b.hand.endAtTarget ? Math.max(1, n.target - n.earned) : Infinity;
  const goal = Math.max(1, n.target - n.earned);
  const styles: Thumb[] = [1, 2].map((cats) => ({ cats, ...(pet !== undefined ? { pet } : {}) }));
  if (likesRainbow(ctx.friends)) styles.push({ cats: 3 });
  const most = reach(ctx, now.likes, now.skips);
  const totals = moves.map(() => styles.map(() => 0));
  for (let k = 0; k < tries; k++) {
    const feed = [...now.feed, ...seen, ...deal(left, rng, most), ...deal(cards, rng, most - left.length)];
    const luck = Math.floor(rng() * 2 ** 31);
    for (let j = 0; j < moves.length; j++)
      for (let s = 0; s < styles.length; s++) {
        const t: Table = { ...now, feed: feed.slice(), hand: now.hand.slice(), saved: now.saved.slice() };
        const r = mulberry32(luck);
        makeMove(ctx, t, moves[j]);
        playOut(ctx, t, styles[s], r, need);
        const got = Math.min(objectRoom, t.objects);
        totals[j][s] += t.score >= goal ? 1 + 0.015 * (Math.floor(t.likes / b.hand.size) * b.clout.perUnusedHand + t.clout + 3 * got) : (0.5 * t.score) / goal;
      }
  }
  // (rule.clone: the 5th post of the first hand is copied for good, so it had better be a good one)
  const clone = ctx.friends.some((f) => f.target.kind === 'rule' && f.target.id === 'clone') && !now.done!.length && now.hand.length === b.hand.size - 1;
  const cloned = (m: Move) => (!clone || m.kind === 'skip' || m.kind === 'save' ? 0 : 0.1 * Math.min(4, m.kind === 'back' ? now.saved[m.i].plus : (now.feed[0] as Card).plus));
  const best = totals.map((x, j) => Math.max(...x) + tries * cloned(moves[j]));
  return moves[best.indexOf(Math.max(...best))];
}

/** A whole night of all its likes, `samples` times over feeds of its own: its mean dopamine and clout */
export function meanNight(ctx: Ctx, deck: DeckCard[], likes: number, skips: number, style: Thumb, samples: number, seed: number): { score: number; clout: number; objects: number } {
  const cards = deckItems(ctx, deck, {});
  const sparkle = deck.reduce((a, c) => a + (c.filter ? (FILTERS[c.filter].luck?.(ctx.b).cloutChance ?? 0) * (FILTERS[c.filter].luck?.(ctx.b).clout ?? 0) : 0), 0) / Math.max(1, deck.length);
  const most = reach(ctx, likes, skips);
  let score = 0;
  let clout = 0;
  let objects = 0;
  for (let k = 0; k < samples; k++) {
    const rng = mulberry32(seed + k * 7919);
    const t: Table = { feed: [...deal(cards, rng, most), ...deal(cards, rng, most - cards.length)], at: 0, hand: [], saved: [], saves: ctx.b.start.saves, skips, skipped: 0, rage: 0, likes, score: 0, clout: 0, objects: 0, bad: 0, grown: ctx.run.grown };
    playOut(ctx, t, style, rng);
    score += t.score;
    clout += t.clout + t.at * sparkle;
    objects += t.objects;
  }
  return { score: score / samples, clout: clout / samples, objects: objects / samples };
}
