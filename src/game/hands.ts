/**
 * Hands: the posts you LIKE make a hand of `balance.hand.size` (5). When it's full it scores and a new one starts.
 *
 *   - A hand's kind is how many of its posts share a category (handOf): Two pair, Triple, Full, Four of a kind, Five of
 *     a kind. Anything less is "No hand". Black & White is wild: it counts as whatever makes the best hand.
 *   - It scores dopamine × Rush: both start at the kind's (balance.hand.dopamine and rush), then its posts score one by one, in
 *     the order you liked them: a post's dopamine (its Seen), its rarity (Hyped +dopamine, Trending +Rush, Viral ×Rush),
 *     its filter (Sparkle's luck +Rush, Gold Hour ×Rush), then your friends that fit it, left to right.
 *     Only the posts that make the kind score (Albert, 2026-12-26): the 5th post of a Four of a kind, or any post of a
 *     "No hand", gives nothing and no friend fires on it (the hand still has its kind's start). Order matters: a Viral post doubles the Rush built so far.
 *   - Hashtags: #relatable scores 1 extra time. #motivation pays
 *     clout for each post of its category in the hand, if it's part of the kind.
 *   - A boss can change this for its night (balance.tonight): a category that scores nothing, no layers, a hand × something.
 *   - After the last post, the friends that look at the hand or the night fire, left to right (friends.ts handEffect).
 *   - A kind you levelled up (save.handLevels) starts with more dopamine and Rush (balance.hand.perLevel).
 *   - A dead card (an Ad) takes a place and gives nothing.
 *   - A hand still open when the night ends is lost.
 * Pure and deterministic. Numbers: balance.hand, balance.editions, balance.filters, balance.seals.
 */
import { short } from '../theme';
import type { Balance } from './balance';
import { FILTERS, SEALS } from './deck';
import { againFriends, backAgain, backPays, FriendDef, friendHandle, friendOf, friendsOn, HandFacts, handEffect, handPays, isHandFriend, postEffect, buzzEffect, NO_FACTS } from './friends';
import type { FilterId, Rarity, SealId, Step, TypeId } from './types';
import { tr } from '../i18n';

export const HAND_IDS = ['none', 'twoPair', 'triple', 'full', 'four', 'five'] as const;
export type HandId = (typeof HAND_IDS)[number];
/** What the player reads: a hand is a "hit", and its kinds count posts (Albert, 2026-12-29: no card game words). In the code it's still a hand. */
export const HAND_NAMES: Record<HandId, string> = { none: tr('Plain hit'), twoPair: tr('Double-Double'), triple: tr('Triple'), full: tr('Triple-Double'), four: tr('Quad'), five: tr('Penta') };
/** What makes each kind (the Collection) */
export const HAND_TEXTS: Record<HandId, string> = {
  none: tr('Anything less than a Double-Double: its posts score nothing'),
  twoPair: tr('2 posts of one category and 2 of another'),
  triple: tr('3 posts of one category'),
  full: tr('3 posts of one category and 2 of another'),
  four: tr('4 posts of one category'),
  five: tr('5 posts of one category'),
};

/** The kinds in friends' and objects' aliases (`tripledouble.like.4`, `level.quad`) */
export const HAND_ALIAS: Record<HandId, string> = { none: 'plain', twoPair: 'doubledouble', triple: 'triple', full: 'tripledouble', four: 'quad', five: 'penta' };

export interface ChainPost {
  id: string;
  /** the post's category */
  type: TypeId;
  /** its Seen: the dopamine it adds (never below 0) */
  seen: number;
  /** you liked it (every post of a hand, but an Ad's dead card) */
  liked?: boolean;
  /** its layers */
  rarity?: Rarity;
  filter?: FilterId;
  seal?: SealId;
  /** its card in your feed */
  card?: string;
  /** Sparkle's luck came up when it was seen: its +Rush scores */
  sparkle?: boolean;
  /** wild (Black & White): it counts as any category */
  wild?: boolean;
  /** you brought it back from your saves */
  saved?: boolean;
  /** how often you've liked it this run (this time too), and skipped it */
  likes?: number;
  scrolls?: number;
  /** a dead card (an Ad): it takes a place, gives nothing and matches nothing */
  dead?: boolean;
}

/** The hand you're filling: the posts liked since the last one scored, in the order of their places */
export interface Pot {
  /** the places your ex left empty, in order: the next post goes into the first of them */
  gaps?: number[];
  posts: ChainPost[];
}

/** One of a card's layers (its icon in the scoring) */
export interface LayerPart {
  layer: 'rarity' | 'filter' | 'seal';
  id: string;
}

/** One friend firing on a card: what it did (the scoring animation replays these) */
export interface FriendHit {
  /** the friend's id (its alias) */
  id: string;
  emoji: string;
  /** seen: on the dopamine · like: on the Rush */
  side: 'seen' | 'like';
  /** what the line's number went up by (after rounding) */
  delta: number;
  /** what it does: +add or ×x */
  add?: number;
  x?: number;
}

/** What made a step of a card's scoring */
export type StepBy = { kind: 'seen' } | { kind: 'hand'; id: HandId } | { kind: 'layer'; part: LayerPart } | { kind: 'friend'; hit: FriendHit } | { kind: 'boss' };

/** One step of a card's scoring: it changes the pot's dopamine ('chips') or its Rush ('mult') */
export interface CardStep {
  to: 'chips' | 'mult';
  /** add: +value · x: ×value */
  op: 'add' | 'x';
  value: number;
  /** what the pot's number went up by (dopamine: whole; Rush: to 2 decimals) */
  delta: number;
  by: StepBy;
  /** the card scores once more from this step on, and what makes it: its hashtag, or a friend */
  again?: { seal: SealId } | { friend: string };
}

/** A hand that scored */
export interface HandScore {
  /** its kind */
  id: HandId;
  /** the categories of its runs (posts of one category next to each other), in order */
  types: TypeId[];
  postIds: string[];
  /** how many posts each run has (in order) */
  runSizes: number[];
  /** per card: its layers (their icons on the card) */
  postLayers?: { rarity?: Rarity; filter?: FilterId; seal?: SealId; /** its card in your feed, if it has a filter (its look goes by it) */ card?: string }[];
  /** which posts were liked (not an Ad's dead card) */
  liked: boolean[];
  /** which posts scored (they make its kind) */
  scored: boolean[];
  /** the hand's own dopamine and Rush, before its cards (0 × 1: the kind's Rush is the first card's first step) */
  chips: number;
  baseMult: number;
  /** per card, in order: its scoring steps */
  cards: CardStep[][];
  /** what tonight's boss does to it, after its cards: its Rush × something */
  boss?: CardStep;
  /** the dopamine after every card */
  points: number;
  /** the Rush after every card */
  mult: number;
  /** evened out: what both become before they multiply (a boss's cut comes after, on the Rush) */
  even?: number;
  /** what the pot is worth: dopamine × Rush, rounded */
  total: number;
  /** what it adds to the night: the total, all of it */
  extra: number;
  /** clout it pays as it scores (#motivation's posts, a friend for a Full) */
  clout?: number;
  /** which card pays how much of it, as it scores; `friend`: that friend pays it, after that card */
  pays?: { card: number; clout: number; friend?: string }[];
  /** the breakdown (each card's steps), for "why" */
  steps: Step[];
  /** posts seen tonight when it cashed out */
  at: number;
  /** (from the pot: Clickbait's shuffle and burn; hands never have it) */
  clickbait?: { before: { id: string; type: TypeId }[]; shuffled: string[]; removed: string[] };
}

/** How loud a hand plays (the scoring animation): 0–4, by its Rush */
export const potRank = (h: Pick<HandScore, 'mult'>) => (h.mult >= 12 ? 4 : h.mult >= 8 ? 3 : h.mult >= 5 ? 2 : h.mult >= 3 ? 1 : 0);

/** A Rush as shown: whole, or to one decimal (×1.5) */
export const multText = (m: number) => (m >= 1000 ? short(m) : Number.isInteger(m) ? `${m}` : `${Math.round(m * 10) / 10}`);

/** What a hand is worth. Evened out (balance.hand.even): both are their average first, rounded down */
export const evenOut = (chips: number, mult: number) => Math.floor((chips + mult) / 2);
export const handTotal = (b: Balance, chips: number, mult: number) => (b.hand.even ? evenOut(chips, mult) ** 2 : chips * mult);

const r2 = (m: number) => Math.round(m * 100) / 100;

/** What a set of posts makes: its kind, the category each post counts as (a wild one: what it stands for), and which
 *  posts are part of the kind */
export interface HandShape {
  id: HandId;
  types: TypeId[];
  matched: boolean[];
}

/** The kind of a set of category counts */
function kindOf(counts: number[]): HandId {
  const [a = 0, b = 0] = [...counts].sort((x, y) => y - x);
  if (a >= 5) return 'five';
  if (a === 4) return 'four';
  if (a === 3) return b >= 2 ? 'full' : 'triple';
  return a === 2 && b === 2 ? 'twoPair' : 'none';
}

/** The hand these posts make right now (a wild post counts as whatever makes the best one) */
export function handOf(posts: ChainPost[]): HandShape {
  const plain = posts.filter((p) => !p.dead && !p.wild);
  const counts = new Map<TypeId, number>();
  for (const p of plain) counts.set(p.type, (counts.get(p.type) ?? 0) + 1);
  const wilds = posts.filter((p) => p.wild && !p.dead);
  // the categories a wild can stand for: the hand's, and its own (a hand of wilds only)
  const options = [...new Set([...counts.keys(), ...wilds.map((p) => p.type)])];
  let best: { id: HandId; as: TypeId[] } = { id: 'none', as: wilds.map((p) => p.type) };
  const tryAll = (k: number, as: TypeId[], from: number) => {
    if (k === wilds.length) {
      const c = new Map(counts);
      for (const t of as) c.set(t, (c.get(t) ?? 0) + 1);
      const id = kindOf([...c.values()]);
      if (HAND_IDS.indexOf(id) > HAND_IDS.indexOf(best.id)) best = { id, as };
      return;
    }
    // (wilds are alike: only combinations, not orders)
    for (let o = from; o < options.length; o++) tryAll(k + 1, [...as, options[o]], o);
  };
  if (wilds.length) tryAll(0, [], 0);
  else best.id = kindOf([...counts.values()]);
  let w = 0;
  const types = posts.map((p) => (p.wild && !p.dead ? best.as[w++] : p.type));
  const total = new Map<TypeId, number>();
  posts.forEach((p, i) => !p.dead && total.set(types[i], (total.get(types[i]) ?? 0) + 1));
  const matched = posts.map((p, i) => !p.dead && best.id !== 'none' && total.get(types[i])! >= 2);
  return { id: best.id, types, matched };
}

/** The balance with your hand kinds' levels in: each level adds dopamine and Rush to that kind */
export function withHandLevels(b: Balance, levels: Partial<Record<HandId, number>> | undefined): Balance {
  if (!levels || !Object.values(levels).some(Boolean)) return b;
  const rush = { ...b.hand.rush };
  const dopamine = { ...b.hand.dopamine };
  for (const id of HAND_IDS) {
    rush[id] += (levels[id] ?? 0) * b.hand.perLevel[id].rush;
    dopamine[id] += (levels[id] ?? 0) * b.hand.perLevel[id].dopamine;
  }
  return { ...b, hand: { ...b.hand, rush, dopamine } };
}

/** The kind of hand you've made most this run (as many: the better one), not counting "Plain hit" */
export const mostMade = (save: { made?: Partial<Record<string, number>> }): HandId | undefined =>
  [...HAND_IDS].reverse().filter((id) => id !== 'none' && save.made?.[id]).sort((a, z) => save.made![z]! - save.made![a]!)[0];

/** How many categories a hand has (a Black & White post stands for one more) */
export const handCats = (posts: ChainPost[]) => new Set(posts.filter((p) => !p.dead && !p.wild).map((p) => p.type)).size + posts.filter((p) => p.wild && !p.dead).length;

/** Is this one of the posts that don't fit any more? (a full hand) */
export const handFull = (b: Balance, pot: Pot | undefined) => (pot?.posts.length ?? 0) >= b.hand.size;

/**
 * A card's scoring steps, in order (their deltas are filled in when the hand adds them up): its Seen (dopamine), its
 * rarity, its filter, then the friends that fit it, left to right. Then all of it
 * once more for a #relatable post, and once more for each of `again` (againFriends): they add up, none repeats another's.
 * A dead card does nothing. `as`: the category it counts as.
 */
export function cardSteps(b: Balance, p: ChainPost, as: TypeId = p.type, friends: FriendDef[] = [], /** the last post that scores of a full hand */ fifth = false, again: FriendDef[] = []): CardStep[] {
  if (p.dead || (b.tonight?.banned === p.type && !p.wild)) return [];
  if (b.tonight?.noLayers) p = { ...p, rarity: undefined, filter: undefined, seal: undefined };
  const seen = Math.max(0, p.seen);
  const step = (to: CardStep['to'], op: CardStep['op'], value: number, by: StepBy): CardStep => ({ to, op, value, delta: 0, by });
  const out: CardStep[] = [];
  if (seen) out.push(step('chips', 'add', seen, { kind: 'seen' }));
  const ed = b.editions;
  const rarity = (op: CardStep['op'], to: CardStep['to'], v: number) => out.push(step(to, op, v, { kind: 'layer', part: { layer: 'rarity', id: p.rarity! } }));
  if (p.rarity === 'rare') rarity('add', 'chips', ed.hypedChips);
  if (p.rarity === 'trending') rarity('add', 'mult', ed.trendingMult);
  if (p.rarity === 'viral') rarity('x', 'mult', ed.viralXMult);
  const f = p.filter ? FILTERS[p.filter] : undefined;
  const part: StepBy = { kind: 'layer', part: { layer: 'filter', id: p.filter ?? '' } };
  const luck = f?.luck?.(b);
  if (luck && p.sparkle) out.push(step('mult', 'add', luck.mult, part));
  const chips = f?.chips?.(b);
  if (chips) out.push(step('chips', 'add', chips, part));
  const mult = f?.mult?.(b);
  if (mult) out.push(step('mult', 'add', mult, part));
  const fx = f?.xMult?.(b);
  if (fx) out.push(step('mult', 'x', fx, part));
  const info = { edited: true, category: as, saved: p.saved, fifth, likes: p.likes, scrolls: p.scrolls };
  for (const fr of friendsOn(friends, { type: as, filter: p.filter, rarity: p.rarity ?? 'common', seal: p.seal }, info)) {
    const v = postEffect(fr, info);
    if (!v) continue;
    out.push(step(fr.side === 'seen' ? 'chips' : 'mult', fr.x ? 'x' : 'add', v, { kind: 'friend', hit: { id: fr.id, emoji: fr.emoji, side: fr.side, delta: 0, ...(fr.x ? { x: fr.x } : { add: v }) } }));
  }
  // the extra times: its hashtag's, then your friends'
  const seal = p.seal;
  const extra: CardStep['again'][] = [...(p.saved ? backAgain(friends).map((f) => ({ friend: f.id })) : []), ...Array.from({ length: ((seal && SEALS[seal].scores) ?? 1) - 1 }, () => ({ seal: seal! })), ...again.map((f) => ({ friend: f.id }))];
  return [...out, ...extra.flatMap((why) => out.map((s, i) => (i ? s : { ...s, again: why })))];
}

/** How many times a post that scores does (`again`: the extra ones of a hand's last post). None: a boss's category that gives nothing */
export function timesOf(b: Balance, p: Pick<ChainPost, 'type' | 'wild' | 'seal' | 'saved'>, friends: FriendDef[], again = 0): number {
  if (b.tonight?.banned === p.type && !p.wild) return 0;
  return ((p.seal && !b.tonight?.noLayers && SEALS[p.seal].scores) || 1) + (p.saved ? backAgain(friends).length : 0) + again;
}

/** What a step is called in "why" */
function stepSource(s: CardStep, card: string): string {
  const by = s.by;
  const what =
    by.kind === 'seen'
      ? tr('Seen')
      : by.kind === 'hand'
        ? HAND_NAMES[by.id]
        : by.kind === 'layer'
          ? by.part.layer === 'rarity'
            ? `[post:${by.part.id}]`
            : by.part.layer === 'filter'
              ? FILTERS[by.part.id as FilterId]?.name ?? by.part.id
              : `[tag:${by.part.id}]`
          : by.kind === 'boss'
            ? tr('Boss')
          : `${by.hit.emoji} ${friendHandle(friendOf(by.hit.id))}`;
  return `${card} ${what}`;
}

/** What tonight's boss makes of a hand of this kind: its Rush × this (1: nothing). `done`: the kinds you made tonight before it */
export function bossFactor(b: Balance, id: HandId, done: HandId[]): number {
  const r = b.tonight;
  if (!r) return 1;
  let x = 1;
  if (r.firstHand !== undefined && !done.length) x *= r.firstHand;
  if (r.repeat !== undefined && done.includes(id)) x *= r.repeat;
  if (r.notFirst !== undefined && done.length && id !== done[0]) x *= r.notFirst;
  if (r.belowFull !== undefined && HAND_IDS.indexOf(id) < HAND_IDS.indexOf('full')) x *= r.belowFull;
  return x;
}

/**
 * Scores a hand: 0 dopamine × 1 Rush, then the kind's own dopamine and Rush, then card by card in the order liked, each step on the
 * dopamine or the Rush (cardSteps). `friends`: your bar, in order. Works on a hand that isn't
 * full yet too: what it would be worth as it is. `facts`: the night as it scores, for the friends that look at it.
 * `done`: the kinds you made tonight before it, for the bosses that mind.
 */
export function scorePot(b: Balance, pot: Pot, at: number, emojiOf: (t: TypeId) => string = () => '', friends: FriendDef[] = [], facts: HandFacts = NO_FACTS, done: HandId[] = []): HandScore {
  const posts = pot.posts;
  // (a friend you asked makes it count as one kind better)
  const made = handOf(posts);
  const shape = { ...made, id: HAND_IDS[Math.min(HAND_IDS.length - 1, HAND_IDS.indexOf(made.id) + friends.filter((f) => facts.promised?.[f.id]?.better).length)] };
  // its runs: posts of one category next to each other (how the scoring draws them)
  const runs: { type: TypeId; size: number }[] = [];
  shape.types.forEach((t) => {
    const last = runs[runs.length - 1];
    if (last?.type === t) last.size++;
    else runs.push({ type: t, size: 1 });
  });
  let chips = 0;
  let mult = 1;
  const steps: Step[] = [];
  const kindRush = b.hand.rush[shape.id] - 1;
  const kindDopamine = b.hand.dopamine[shape.id] + (b.hand.perSkipped ?? 0) * (facts.skipped ?? 0);
  const lead: CardStep[] = [
    ...(kindDopamine ? [{ to: 'chips', op: 'add', value: kindDopamine, delta: 0, by: { kind: 'hand', id: shape.id } } as CardStep] : []),
    ...(kindRush ? [{ to: 'mult', op: 'add', value: kindRush, delta: 0, by: { kind: 'hand', id: shape.id } } as CardStep] : []),
  ];
  const hit = (f: FriendDef, s: Pick<CardStep, 'to' | 'op' | 'value'>): CardStep => ({ ...s, delta: 0, by: { kind: 'friend', hit: { id: f.id, emoji: f.emoji, side: s.to === 'chips' ? 'seen' : 'like', delta: 0, ...(s.op === 'x' ? { x: s.value } : { add: s.value }) } } });
  // after the last post that scores (every time it does): the friends that look at the hand
  const cats = handCats(posts);
  facts = { ...facts, back: posts.filter((p, i) => p.saved && shape.matched[i]).length };
  const lastOne = shape.matched.lastIndexOf(true);
  const tailAt = lastOne >= 0 ? lastOne : posts.length - 1;
  const tail = (): CardStep[] =>
    friends.flatMap((f) => {
      const own = f.buzz ? hit(f, buzzEffect(f.buzz, b)) : undefined;
      const e = isHandFriend(f) ? handEffect(f, shape.id, cats, facts) : null;
      const does = e ? [hit(f, { to: f.side === 'seen' ? 'chips' : 'mult', ...e })] : [];
      // (you asked it for this hand)
      const x = facts.promised?.[f.id]?.x;
      if (x) does.push(hit(f, { to: 'mult', op: 'x', value: x }));
      return own?.op === 'add' ? [own, ...does] : own ? [...does, own] : does;
    });
  // (Analytics Plus: last of all)
  const most: CardStep[] = b.hand.mostRush && shape.id !== 'none' && mostMade(facts) === shape.id ? [{ to: 'mult', op: 'x', value: b.hand.mostRush, delta: 0, by: { kind: 'hand', id: shape.id } }] : [];
  const isFifth = (i: number) => i === lastOne && (facts.closed || posts.length === b.hand.size);
  const cards = posts.map((p, i) =>
    [...(i === 0 ? lead : []), ...(shape.matched[i] ? cardSteps(b, p, shape.types[i], friends, isFifth(i), isFifth(i) ? againFriends(friends, b) : []) : []), ...(i === tailAt ? [...tail(), ...most] : [])].map((s): CardStep => {
      let delta: number;
      if (s.to === 'chips') {
        const v = s.op === 'add' ? chips + s.value : Math.round(chips * s.value);
        delta = v - chips;
        chips = v;
      } else {
        const v = s.op === 'add' ? r2(mult + s.value) : r2(mult * s.value);
        delta = r2(v - mult);
        mult = v;
      }
      steps.push({ source: stepSource(s, tr`${emojiOf(p.type)} Post ${i + 1}`.trim()), delta, ...(s.op === 'x' ? { mult: s.value } : {}) });
      return { ...s, delta, ...(s.by.kind === 'friend' ? { by: { kind: 'friend', hit: { ...s.by.hit, delta } } } : {}) };
    }),
  );
  const factor = bossFactor(b, shape.id, done);
  let boss: CardStep | undefined;
  // (the boss's cut is on what the hand is worth: evened out, it comes after that, or a quarter wouldn't be a quarter)
  const total = Math.round(handTotal(b, chips, mult) * factor);
  const even = b.hand.even ? evenOut(chips, mult) : undefined;
  if (factor !== 1) {
    const rush = even ?? mult;
    boss = { to: 'mult', op: 'x', value: factor, delta: r2(rush * factor - rush), by: { kind: 'boss' } };
    steps.push({ source: tr('Boss'), delta: boss.delta, mult: factor });
    mult = r2(mult * factor);
  }
  // #motivation: clout if it's part of the kind, per post of its category in the hand
  const pays: NonNullable<HandScore['pays']> = posts.flatMap((p, i) => {
    const per = p.seal && !p.dead && !b.tonight?.noLayers && !(b.tonight?.banned === p.type && !p.wild) ? SEALS[p.seal].handClout?.(b) ?? 0 : 0;
    return per && shape.matched[i] ? [{ card: i, clout: per * posts.filter((q, j) => !q.dead && shape.types[j] === shape.types[i]).length }] : [];
  });
  // the friends that pay for a post you brought back from your saves, each time it scores
  posts.forEach((p, i) => {
    if (p.saved && shape.matched[i]) pays.push(...backPays(friends, timesOf(b, p, friends, isFifth(i) ? againFriends(friends, b).length : 0)).map((x) => ({ card: i, clout: x.clout, friend: x.id })));
  });
  // the friends that pay for this kind of hand, after its last post
  pays.push(...handPays(friends, shape.id).map((x) => ({ card: tailAt, clout: x.clout, friend: x.id })));
  const clout = pays.reduce((a, p) => a + p.clout, 0);
  return {
    id: shape.id,
    types: runs.map((g) => g.type),
    postIds: posts.map((p) => p.id),
    runSizes: runs.map((g) => g.size),
    postLayers: posts.map((p) => ({ ...(p.rarity && p.rarity !== 'common' ? { rarity: p.rarity } : {}), ...(p.filter ? { filter: p.filter, ...(p.card ? { card: p.card } : {}) } : {}), ...(p.seal ? { seal: p.seal } : {}) })),
    liked: posts.map((p) => !p.dead),
    scored: shape.matched,
    chips: 0,
    baseMult: 1,
    cards,
    ...(boss ? { boss } : {}),
    points: chips,
    mult,
    ...(even !== undefined ? { even } : {}),
    total,
    extra: total,
    ...(clout ? { clout, pays } : {}),
    steps,
    at,
  };
}

/** The place of a hand's i-th post, with these places empty */
export const placeOf = (gaps: number[] | undefined, i: number): number => (gaps ?? []).reduce((at, g) => (g <= at ? at + 1 : at), i);

/** Puts something into a hand: in its first empty place, or after the others */
export function fill<T>(hand: T[], gaps: number[] | undefined, x: T): { hand: T[]; gaps?: number[] } {
  if (!gaps?.length) return { hand: [...hand, x] };
  const [at, ...rest] = gaps;
  return { hand: [...hand.slice(0, at), x, ...hand.slice(at)], ...(rest.length ? { gaps: rest } : {}) };
}
/** Takes the i-th out of a hand: its place stays empty */
export const takeOut = <T,>(hand: T[], gaps: number[] | undefined, i: number): { hand: T[]; gaps: number[] } => ({
  hand: hand.filter((_, j) => j !== i),
  gaps: [...(gaps ?? []), placeOf(gaps, i)].sort((a, b) => a - b),
});

/** A post goes into the hand */
export function potAdd(pot: Pot | undefined, p: ChainPost): Pot {
  const { hand, gaps } = fill(pot?.posts ?? [], pot?.gaps, p);
  return { posts: hand, ...(gaps ? { gaps } : {}) };
}

/** A scored hand's runs (for drawing its chips) */
export function handRuns(h: Pick<HandScore, 'types' | 'runSizes'>): { type: TypeId; posts: { type: TypeId }[] }[] {
  return h.types.map((type, i) => ({ type, posts: Array.from({ length: h.runSizes[i] }, () => ({ type })) }));
}
