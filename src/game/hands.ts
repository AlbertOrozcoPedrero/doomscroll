/**
 * The pot: every good post you SEE goes into it; a like cashes it out.
 *
 *   - A post goes in with its dopamine (its Seen). #duet goes in twice (its copy: duetId).
 *   - Rush (the pot's multiplier) starts at 1 and grows with streaks: a post of the same category as the one just
 *     before it in the pot. Each step grows: the 2nd in a row +1, the 3rd +2, the 4th +3… (balance.pot.streakStep)
 *     Black & White is wild: it continues any streak (a streak that starts wild takes the first real category).
 *     #relatable: its streak survives one post of another category (that post goes in, the streak waits for it).
 *   - Then its layers: rarity (Hyped +dopamine, Trending +Rush, Viral ×Rush), filter (Sparkle's luck +Rush,
 *     Gold Hour ×Rush), then your friends that fit it, left to right (+dopamine / +Rush).
 *     Layers work in order, so a Viral post doubles the Rush built so far.
 *   - A like cashes out: dopamine × Rush goes into the night and the pot empties. Likes add nothing else.
 *     #motivation pays clout as its pot cashes out, if it's in a streak: per post of that streak.
 *   - Bad posts (engine): an Ad breaks the pot (lost), Clickbait shuffles it, burns half and cashes out the rest, Your ex takes a
 *     like, Rage bait blocks likes for a few posts. When the night ends, an unbanked pot is lost.
 * Pure and deterministic. Numbers: balance.pot, balance.editions, balance.filters, balance.seals.
 */
import type { Balance } from './balance';
import { FILTERS, SEALS } from './deck';
import { FriendDef, friendsOn } from './friends';
import type { FilterId, Rarity, SealId, Step, TypeId } from './types';

export interface ChainPost {
  id: string;
  /** the post's category */
  type: TypeId;
  /** its Seen: the dopamine it adds (never below 0) */
  seen: number;
  /** the like that cashed its pot out was on it */
  liked?: boolean;
  /** its layers */
  rarity?: Rarity;
  filter?: FilterId;
  seal?: SealId;
  /** Sparkle's luck came up when it was seen: its +Rush scores */
  sparkle?: boolean;
  /** wild (Black & White): it continues any streak */
  wild?: boolean;
}

/** Tonight's pot: the posts seen since the last cash out (or break), in order */
export interface Pot {
  posts: ChainPost[];
}

/** One of a card's layers (its icon in the scoring) */
export interface LayerPart {
  layer: 'rarity' | 'filter' | 'seal';
  id: string;
}

/** One friend firing on a card: what it did (the scoring animation replays these) */
export interface FriendHit {
  /** the friend's id (its alias); a gift's copy has the same id */
  id: string;
  /** a gift's one-night copy (not in the bar) */
  gift?: boolean;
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
export type StepBy = { kind: 'seen' } | { kind: 'streak'; length: number } | { kind: 'layer'; part: LayerPart } | { kind: 'friend'; hit: FriendHit };

/** One step of a card's scoring: it changes the pot's dopamine ('chips') or its Rush ('mult') */
export interface CardStep {
  to: 'chips' | 'mult';
  /** add: +value · x: ×value */
  op: 'add' | 'x';
  value: number;
  /** what the pot's number went up by (dopamine: whole; Rush: to 2 decimals) */
  delta: number;
  by: StepBy;
}

/** A pot that cashed out */
export interface HandScore {
  /** what cashed it out: a like, or Clickbait */
  by: 'like' | 'clickbait';
  /** its streaks' categories, in order (a post on its own is a streak of 1) */
  types: TypeId[];
  postIds: string[];
  /** how many posts each streak has (in order) */
  runSizes: number[];
  /** per card: its layers (their icons on the card) */
  postLayers?: { rarity?: Rarity; filter?: FilterId; seal?: SealId }[];
  /** which post the like was on */
  liked: boolean[];
  /** the pot's own dopamine and Rush, before its cards (0 × 1) */
  chips: number;
  baseMult: number;
  /** per card, in order: its scoring steps */
  cards: CardStep[][];
  /** the dopamine after every card */
  points: number;
  /** the Rush after every card */
  mult: number;
  /** what the pot is worth: dopamine × Rush, rounded */
  total: number;
  /** what it adds to the night: the total, all of it */
  extra: number;
  /** clout its cards pay when it cashes out (#motivation) */
  clout?: number;
  /** the breakdown (each card's steps), for "why" */
  steps: Step[];
  /** posts seen tonight when it cashed out */
  at: number;
  /** Clickbait: the pot as it was, its shuffled order and the posts it burnt (the rest is what cashed out) */
  clickbait?: { before: { id: string; type: TypeId }[]; shuffled: string[]; removed: string[] };
}

/** How loud a cash out plays (the scoring animation): 0–4, by its total against the pot's size */
export const potRank = (h: Pick<HandScore, 'mult'>) => (h.mult >= 12 ? 4 : h.mult >= 8 ? 3 : h.mult >= 5 ? 2 : h.mult >= 3 ? 1 : 0);

/** A Rush as shown: whole, or to one decimal (×1.5) */
export const multText = (m: number) => (Number.isInteger(m) ? `${m}` : `${Math.round(m * 10) / 10}`);

const r2 = (m: number) => Math.round(m * 100) / 100;

/** A #duet post's second place in the pot (it goes in as two posts): its id with a mark */
export const duetId = (postId: string) => `${postId}~duet`;
/** The post a pot id stands for (a #duet copy → its post) */
export const chainPostId = (id: string) => id.replace(/~duet$/, '');
const isCopy = (id: string) => id !== chainPostId(id);

/** Where each post of the pot stands in its streak */
export interface StreakPlace {
  /** the category it counts as (a wild post: its streak's) */
  type: TypeId;
  /** its place in its streak (1: it starts one; 0: it went in over a #relatable bridge, outside any streak) */
  length: number;
  /** which streak it's in (-1: a bridged post) */
  streak: number;
}

/**
 * The pot's streaks, post by post, and the groups the strip draws (a post on its own is a group of 1; a streak a
 * #relatable bridge carried on shows as two groups). Pure: streaks are counted on the pot's order.
 */
export function potStreaks(posts: ChainPost[]): { places: StreakPlace[]; groups: { type: TypeId; size: number }[]; sizes: number[] } {
  const places: StreakPlace[] = [];
  const groups: { type: TypeId; size: number; open: boolean }[] = [];
  const sizes: number[] = [];
  let type: TypeId | null = null;
  let open = false; // only wild posts so far: the next real category decides it
  let length = 0;
  let bridge = false;
  let resumed = false; // the next post of the streak opens a new group (after a bridged post)
  for (const p of posts) {
    const s = sizes.length - 1;
    if (length > 0 && (p.wild || open || p.type === type)) {
      if (resumed) groups.push({ type: type!, size: 0, open });
      resumed = false;
      const g = groups[groups.length - 1];
      if (open && !p.wild) {
        type = p.type;
        open = false;
        g.type = p.type;
        g.open = false;
      }
      length++;
      g.size++;
      sizes[s] = length;
      places.push({ type: type!, length, streak: s });
    } else if (length > 0 && bridge) {
      // #relatable: this post goes in outside the streak, and the streak waits for the next one
      bridge = false;
      resumed = true;
      groups.push({ type: p.type, size: 1, open: false });
      places.push({ type: p.type, length: 0, streak: -1 });
      continue;
    } else {
      type = p.type;
      open = !!p.wild;
      length = 1;
      resumed = false;
      groups.push({ type: p.type, size: 1, open });
      sizes.push(1);
      places.push({ type: p.type, length, streak: sizes.length - 1 });
    }
    if (p.seal && SEALS[p.seal].bridge) bridge = true;
  }
  return { places, groups: groups.map((g) => ({ type: g.type, size: g.size })), sizes };
}

/** The Rush a post's place in its streak adds: the 2nd +1, the 3rd +2… (× balance.pot.streakStep) */
export const streakRush = (b: Balance, length: number) => (length >= 2 ? (length - 1) * b.pot.streakStep : 0);

/**
 * A card's scoring steps, in order (their deltas are filled in when the pot adds them up): its Seen (dopamine), its
 * streak (Rush), its rarity, its filter, then the friends that fit it, left to right. A #duet copy adds its
 * dopamine and its streak step only.
 */
export function cardSteps(b: Balance, p: ChainPost, place: StreakPlace, friends: FriendDef[] = []): CardStep[] {
  const seen = Math.max(0, p.seen);
  const step = (to: CardStep['to'], op: CardStep['op'], value: number, by: StepBy): CardStep => ({ to, op, value, delta: 0, by });
  const out: CardStep[] = [];
  if (seen) out.push(step('chips', 'add', seen, { kind: 'seen' }));
  // (its streak's Rush is paid once for its whole group, first: scorePot)
  if (isCopy(p.id)) return out;
  const ed = b.editions;
  const rarity = (op: CardStep['op'], to: CardStep['to'], v: number) => out.push(step(to, op, v, { kind: 'layer', part: { layer: 'rarity', id: p.rarity! } }));
  if (p.rarity === 'rare') rarity('add', 'chips', ed.hypedChips);
  if (p.rarity === 'trending') rarity('add', 'mult', ed.trendingMult);
  if (p.rarity === 'viral') rarity('x', 'mult', ed.viralXMult);
  const f = p.filter ? FILTERS[p.filter] : undefined;
  const part: StepBy = { kind: 'layer', part: { layer: 'filter', id: p.filter ?? '' } };
  const luck = f?.luck?.(b);
  if (luck && p.sparkle) out.push(step('mult', 'add', luck.mult, part));
  const fx = f?.xMult?.(b);
  if (fx) out.push(step('mult', 'x', fx, part));
  for (const fr of friendsOn(friends, { type: place.type, filter: p.filter, rarity: p.rarity ?? 'common', seal: p.seal }, { edited: true, category: place.type })) {
    const v = fr.x ?? fr.add ?? 0;
    if (!v) continue;
    out.push(step(fr.side === 'seen' ? 'chips' : 'mult', fr.x ? 'x' : 'add', v, { kind: 'friend', hit: { id: fr.id, ...(fr.label ? { gift: true } : {}), emoji: fr.emoji, side: fr.side, delta: 0, ...(fr.x ? { x: fr.x } : { add: fr.add }) } }));
  }
  return out;
}

/** What a step is called in "why" */
function stepSource(s: CardStep, card: string): string {
  const by = s.by;
  const what =
    by.kind === 'seen'
      ? 'Seen'
      : by.kind === 'streak'
        ? `streak ×${by.length}`
        : by.kind === 'layer'
          ? by.part.layer === 'rarity'
            ? `[post:${by.part.id}]`
            : by.part.layer === 'filter'
              ? FILTERS[by.part.id as FilterId]?.name ?? by.part.id
              : `[tag:${by.part.id}]`
          : `${by.hit.emoji} ${by.hit.gift ? 'gift' : `@${by.hit.id}`}`;
  return `${card} ${what}`;
}

/**
 * Scores a pot: 0 dopamine × 1 Rush, then card by card, left to right, each step on the dopamine or the Rush
 * (cardSteps). `friends`: your bar (and tonight's gifts), in order.
 */
export function scorePot(b: Balance, pot: Pot, at: number, by: HandScore['by'] = 'like', emojiOf: (t: TypeId) => string = () => '', friends: FriendDef[] = []): HandScore {
  const posts = pot.posts;
  const { places, groups, sizes } = potStreaks(posts);
  let chips = 0;
  let mult = 1;
  const steps: Step[] = [];
  // a group's streak pays its Rush once, before its cards: what each of its posts' places in the streak gives (2nd
  // +1, 3rd +2 …), on the group's first card, as its first step
  const groupRush: (CardStep | null)[] = posts.map(() => null);
  for (let g = 0, i = 0; g < groups.length; i += groups[g].size, g++) {
    const at = places.slice(i, i + groups[g].size);
    const value = at.reduce((a, pl) => a + streakRush(b, pl.length), 0);
    if (value) groupRush[i] = { to: 'mult', op: 'add', value, delta: 0, by: { kind: 'streak', length: Math.max(...at.map((pl) => pl.length)) } };
  }
  const cards = posts.map((p, i) =>
    [...(groupRush[i] ? [groupRush[i]!] : []), ...cardSteps(b, p, places[i], friends)].map((s): CardStep => {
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
      steps.push({ source: stepSource(s, `${emojiOf(p.type)} Post ${i + 1}`.trim()), delta, ...(s.op === 'x' ? { mult: s.value } : {}) });
      return { ...s, delta, ...(s.by.kind === 'friend' ? { by: { kind: 'friend', hit: { ...s.by.hit, delta } } } : {}) };
    }),
  );
  const total = Math.round(chips * mult);
  // #motivation: clout if it's in a streak, per post of that streak
  const clout = posts.reduce((a, p, i) => {
    const per = p.seal && !isCopy(p.id) ? SEALS[p.seal].streakClout?.(b) ?? 0 : 0;
    const n = places[i].streak >= 0 ? sizes[places[i].streak] : 0;
    return a + (per && n >= 2 ? per * n : 0);
  }, 0);
  return {
    by,
    types: groups.map((g) => g.type),
    postIds: posts.map((p) => p.id),
    runSizes: groups.map((g) => g.size),
    postLayers: posts.map((p) => ({ ...(p.rarity && p.rarity !== 'common' ? { rarity: p.rarity } : {}), ...(p.filter ? { filter: p.filter } : {}), ...(p.seal ? { seal: p.seal } : {}) })),
    liked: posts.map((p) => !!p.liked),
    chips: 0,
    baseMult: 1,
    cards,
    points: chips,
    mult,
    total,
    extra: total,
    ...(clout ? { clout } : {}),
    steps,
    at,
  };
}

/** A post goes into the pot */
export const potAdd = (pot: Pot | undefined, p: ChainPost): Pot => ({ posts: [...(pot?.posts ?? []), p] });

/** The like that cashes the pot out was on this post (a #duet post's copy is marked with it) */
export function likeInPot(pot: Pot, postId: string): Pot {
  const is = (id: string) => id === postId || id === duetId(postId);
  return pot.posts.some((p) => is(p.id)) ? { posts: pot.posts.map((p) => (is(p.id) ? { ...p, liked: true } : p)) } : pot;
}

/** Clickbait: the pot's posts in a new order (from its own dice) */
export function shufflePot(pot: Pot, rng: () => number): Pot {
  const posts = pot.posts.slice();
  for (let i = posts.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [posts[i], posts[j]] = [posts[j], posts[i]];
  }
  return { posts };
}

/**
 * Clickbait: the pot shuffled, then half its posts (rounded down) burnt at random; what's left cashes out in the
 * shuffled order. (Its own dice.)
 */
export function clickbaitPot(pot: Pot, rng: () => number): { pot: Pot; shuffled: string[]; removed: string[] } {
  const mixed = shufflePot(pot, rng).posts;
  const k = Math.floor(mixed.length / 2);
  const idx = mixed.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  const gone = new Set(idx.slice(0, k));
  return { pot: { posts: mixed.filter((_, i) => !gone.has(i)) }, shuffled: mixed.map((p) => p.id), removed: mixed.filter((_, i) => gone.has(i)).map((p) => p.id) };
}

/** A cashed-out pot's streaks (for drawing its chips) */
export function handRuns(h: Pick<HandScore, 'types' | 'runSizes'>): { type: TypeId; posts: { type: TypeId }[] }[] {
  return h.types.map((type, i) => ({ type, posts: Array.from({ length: h.runSizes[i] }, () => ({ type })) }));
}
