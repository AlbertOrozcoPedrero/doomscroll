/**
 * Seen hands: the categories of the posts you SEE in a row make a poker-like hand (liked or not).
 *
 * Hands are built from runs (posts of one category in a row; a run of 1 adds nothing):
 *   Double 2 · Triple 3 · Two Doubles 2+2 · Full 3+2 / 2+3 · Poker 4
 *
 * The chain (pure, deterministic; one step per post seen):
 *   1. An ad or a post with no category (Black & White): the chain breaks. What's waiting scores, reset.
 *   2. Same category as the current run: length + 1. A finished hand scores right
 *      away and the chain resets: 5 posts with a pending run (Full: 3+2 or 2+3), or a run of 4 (Poker).
 *      (Nothing grows past 5: the strip never offers a 6th slot.)
 *   3. Another category: the current run closes.
 *        length 1          the chain breaks: the pending run (if any) scores; a new run starts with this post
 *        2–3, no pending   it becomes the pending run; a new run starts with this post
 *        2–3, pending      the two score as Two Doubles / Full; a new run starts with this post
 *   4. The night ends: what's waiting scores.
 * A hand waits while it can still grow (🐾🐾 ✈️ may become 🐾🐾 ✈️✈️) and scores when the chain breaks or it's
 * finished (Full, Poker).
 *
 * A hand pays a fixed 🧠 plus the 🧠 its posts gave (their Seen, and their Like if liked), × the likes'
 * multiplier: 1 + likeMult (1) for each liked post, wherever it sits. It adds all of that (`extra` = `total`:
 * what the hand shows is what you get, even though its posts paid their own 🧠 when seen / liked).
 * A post in no hand (a "high card") just gives its own Seen / Like.
 * Numbers: balance.hands.
 */
import type { FriendHit } from './friends';
import type { Balance } from './balance';
import type { FilterId, Rarity, SealId, Step, TypeId } from './types';

export const HAND_IDS = ['double', 'triple', 'twoDoubles', 'full', 'poker'] as const;
export type HandId = (typeof HAND_IDS)[number];

export const HAND_NAMES: Record<HandId, string> = { double: 'Double', triple: 'Triple', twoDoubles: 'Two Doubles', full: 'Full', poker: 'Poker' };
/** rarer = louder (the scoring animation, the tracker) */
export const HAND_RANK: Record<HandId, number> = { double: 0, triple: 1, twoDoubles: 2, full: 3, poker: 4 };

export interface ChainPost {
  id: string;
  /** the post's category */
  type: TypeId;
  /** the 🧠 its Seen paid (never below 0 in a hand) */
  seen: number;
  /** liked: the 🧠 its Like paid */
  like?: number;
  liked?: boolean;
  /** friends that fired on it (already in `seen` / `like`), left to right */
  friendHits?: FriendHit[];
  /** its layers (for their icons in the scoring) */
  rarity?: Rarity;
  filter?: FilterId;
  seal?: SealId;
  /** what its rarity, its filter and its hashtag added to `seen` / `like` (already in them) */
  raritySeen?: number;
  rarityLike?: number;
  filterSeen?: number;
  filterLike?: number;
  sealSeen?: number;
  sealLike?: number;
}

/** What one of a card's layers added in a hand: its Seen part, its Like part (0 if not liked) */
export interface LayerPart {
  layer: 'rarity' | 'filter' | 'seal';
  /** its rarity / filter / hashtag id ('' when unknown: a chain from before these were kept) */
  id: string;
  seen: number;
  like: number;
}

export interface Run {
  type: TypeId;
  posts: ChainPost[];
}

/** Tonight's chain: a completed run of 2–3 waiting for its partner, and the run being built */
export interface Chain {
  pending?: Run;
  current?: Run;
}

/** A hand made by the chain, before it's scored */
export interface HandShape {
  id: HandId;
  runs: Run[];
}

/** A hand that scored */
export interface HandScore {
  id: HandId;
  /** the categories of its runs, in order */
  types: TypeId[];
  postIds: string[];
  /** how many posts each run has (in order) */
  runSizes: number[];
  /** each post's 🧠 (Seen + Like if liked), in order (the animation counts them up chip by chip) */
  postPoints: number[];
  /** per card: the friends that fired on it, left to right (their 🧠 is in postPoints already) */
  postFriends: FriendHit[][];
  /** per card: what its rarity added to its Seen and its Like (in them already; Like 0 if not liked) */
  postRarity?: { seen: number; like: number }[];
  /** per card: what each of its layers added (rarity, filter, hashtag, in that order; only the ones that did) */
  postParts?: LayerPart[][];
  /** per card: its layers (their icons on the card) */
  postLayers?: { rarity?: Rarity; filter?: FilterId; seal?: SealId }[];
  /** the same, apart: each post's Seen 🧠 (≥ 0) and its Like 🧠 (0 if not liked) */
  postSeen: number[];
  postLike: number[];
  /** which posts were liked, and the multiplier bonus each like brings (balance.hands.likeMult) */
  liked: boolean[];
  likeBonus: number[];
  /** the hand's fixed 🧠 */
  base: number;
  /** base + its posts' 🧠 */
  points: number;
  /** 1 + the likes' bonuses */
  mult: number;
  /** what the hand is worth: points × mult (its posts' own 🧠 included) */
  total: number;
  /** what it adds to the night: the total, all of it (what the hand shows is what you get) */
  extra: number;
  /** the breakdown (fixed, each post, each like), for "why" */
  steps: Step[];
  /** posts seen tonight when it scored */
  at: number;
  /** scored when the night ended */
  atEnd?: boolean;
}

export type ChainInput = { kind: 'break' } | { kind: 'post'; post: ChainPost };

const len = (r?: Run) => r?.posts.length ?? 0;

/** The hand a set of runs makes (runs of 2–4; one or two of them) */
export function handOf(runs: Run[]): HandId {
  const [a, b] = runs.map((r) => r.posts.length);
  if (b === undefined) return a >= 4 ? 'poker' : a === 3 ? 'triple' : 'double';
  return a === 2 && b === 2 ? 'twoDoubles' : 'full';
}

const shape = (...runs: Run[]): HandShape => ({ id: handOf(runs), runs });

/** What's waiting, as one hand: the pending run with the current one (if it's ≥ 2), or either alone */
function waiting(c: Chain): HandShape | null {
  const cur = len(c.current) >= 2 ? c.current : undefined;
  if (c.pending && cur) return shape(c.pending, cur);
  if (c.pending) return shape(c.pending);
  if (cur) return shape(cur);
  return null;
}

/** The chain breaks (or the night ends): what's waiting scores, everything resets */
export function closeChain(c: Chain): { chain: Chain; hands: HandShape[] } {
  const w = waiting(c);
  return { chain: {}, hands: w ? [w] : [] };
}

/** One post seen (or a break): the next chain and the hands that score now (0, 1 or 2) */
export function chainStep(c: Chain, input: ChainInput): { chain: Chain; hands: HandShape[] } {
  if (input.kind === 'break') return closeChain(c);
  const p = input.post;
  const cur = c.current;
  if (!cur) return { chain: { ...c, current: { type: p.type, posts: [p] } }, hands: [] };
  // same category
  if (p.type === cur.type) {
    const run: Run = { type: cur.type, posts: [...cur.posts, p] };
    // a Full is finished at 5 posts: it scores now
    if (c.pending && len(c.pending) + run.posts.length >= 5) return { chain: {}, hands: [shape(c.pending, run)] };
    if (run.posts.length >= 4) return { chain: {}, hands: [...(c.pending ? [shape(c.pending)] : []), shape(run)] };
    return { chain: { ...c, current: run }, hands: [] };
  }
  // another category: the current run closes
  const fresh: Run = { type: p.type, posts: [p] };
  if (cur.posts.length === 1) return { chain: { current: fresh }, hands: c.pending ? [shape(c.pending)] : [] };
  if (!c.pending) return { chain: { pending: cur, current: fresh }, hands: [] };
  return { chain: { current: fresh }, hands: [shape(c.pending, cur)] };
}

/** The hand the chain makes right now (what would score if it broke now), or null */
export const handNow = (c: Chain): HandId | null => waiting(c)?.id ?? null;

/**
 * What the chain could become next, one step up each way: the next post of the same category, or of another
 * one (a run of 2–3 that closes waits for a partner: Two Doubles / Full). Only hands better than now.
 * (🐾🐾 → Triple · Two Doubles; 🐾🐾🐾 → Poker · Full; 🐾🐾 ✈️ → Two Doubles)
 */
export function handCould(c: Chain): HandId[] {
  const cur = c.current;
  if (!cur) return [];
  const now = handNow(c);
  const rank = now ? HAND_RANK[now] : -1;
  const same = cur.type;
  const other: TypeId = same === 'pets' ? 'food' : 'pets';
  const out = new Set<HandId>();
  for (const type of [same, other]) {
    const step = chainStep(c, { kind: 'post', post: { id: '?', type, seen: 0 } });
    const cands: HandId[] = [...step.hands.map((h) => h.id)];
    const after = handNow(step.chain);
    if (after) cands.push(after);
    // a run that just closed waits for a partner
    if (!step.hands.length && step.chain.pending && step.chain.pending !== c.pending) cands.push(len(step.chain.pending) === 2 ? 'twoDoubles' : 'full');
    const better = cands.filter((h) => HAND_RANK[h] > rank).sort((x, y) => HAND_RANK[x] - HAND_RANK[y]);
    if (better.length) out.add(better[0]);
  }
  return HAND_IDS.filter((h) => out.has(h));
}

/** A post's 🧠 in a hand: its Seen (≥ 0) + its Like if liked */
export const postWorth = (p: ChainPost) => Math.max(0, p.seen) + (p.liked ? Math.max(0, p.like ?? 0) : 0);
/** Scores a hand: (fixed 🧠 + its posts' Seen + Like) × (1 + likeMult per liked post) */
export function scoreHand(b: Balance, h: HandShape, at: number, emojiOf: (t: TypeId) => string = () => ''): HandScore {
  const def = b.hands.kinds[h.id];
  const posts = h.runs.flatMap((r) => r.posts);
  const name = HAND_NAMES[h.id];
  const worth = posts.map(postWorth);
  const bonus = posts.map((p) => (p.liked ? b.hands.likeMult : 0));
  const points = def.points + worth.reduce((a, x) => a + x, 0);
  const mult = 1 + bonus.reduce((a, x) => a + x, 0);
  const total = Math.round(points * mult);
  const steps: Step[] = [
    { source: `${name} (level ${def.level})`, delta: def.points },
    ...posts.map((p, i): Step => ({ source: `${emojiOf(p.type)} Post ${i + 1}${p.liked ? ' (seen + liked)' : ''}`.trim(), delta: worth[i] })),
    ...(mult > 1 ? [{ source: `❤️ ${mult - 1} like${mult - 1 === 1 ? '' : 's'}`, delta: total - points, mult }] : []),
  ];
  return {
    id: h.id,
    types: h.runs.map((r) => r.type),
    postIds: posts.map((p) => p.id),
    runSizes: h.runs.map((r) => r.posts.length),
    postPoints: worth,
    // what each card's friends added (in its worth already): Seen ones, and Like ones when it's liked
    postFriends: posts.map((p) => (p.friendHits ?? []).filter((h) => h.side === 'seen' || p.liked)),
    postRarity: posts.map((p) => ({ seen: p.seen > 0 ? p.raritySeen ?? 0 : 0, like: p.liked && (p.like ?? 0) > 0 ? p.rarityLike ?? 0 : 0 })),
    postLayers: posts.map((p) => ({ ...(p.rarity ? { rarity: p.rarity } : {}), ...(p.filter ? { filter: p.filter } : {}), ...(p.seal ? { seal: p.seal } : {}) })),
    postParts: posts.map((p) => {
      const part = (layer: LayerPart['layer'], id: string | undefined, seen = 0, like = 0): LayerPart => ({ layer, id: id ?? '', seen: p.seen > 0 ? seen : 0, like: p.liked && (p.like ?? 0) > 0 ? like : 0 });
      return [part('rarity', p.rarity, p.raritySeen, p.rarityLike), part('filter', p.filter, p.filterSeen, p.filterLike), part('seal', p.seal, p.sealSeen, p.sealLike)].filter((x) => x.seen > 0 || x.like > 0);
    }),
    postSeen: posts.map((p) => Math.max(0, p.seen)),
    postLike: posts.map((p) => (p.liked ? Math.max(0, p.like ?? 0) : 0)),
    liked: posts.map((p) => !!p.liked),
    likeBonus: bonus,
    base: def.points,
    points,
    mult,
    total,
    extra: total,
    steps,
    at,
  };
}

/** A like on a post of the chain (the post on screen): it's marked, with the 🧠 its Like paid */
/** A #duet post's second place in the chain (it counts as two posts): its id with a mark */
export const duetId = (postId: string) => `${postId}~duet`;
/** The post a chain id stands for (a #duet copy → its post) */
export const chainPostId = (id: string) => id.replace(/~duet$/, '');

export function likeInChain(c: Chain, postId: string, like: number, parts: { rarityLike?: number; filterLike?: number; sealLike?: number } = {}): Chain {
  const { rarityLike, filterLike, sealLike } = parts;
  // (a #duet post's copy is liked with it)
  const is = (id: string) => id === postId || id === duetId(postId);
  const mark = (r?: Run): Run | undefined => (r && r.posts.some((p) => is(p.id)) ? { ...r, posts: r.posts.map((p) => (is(p.id) ? { ...p, liked: true, like, ...(rarityLike ? { rarityLike } : {}), ...(filterLike ? { filterLike } : {}), ...(sealLike ? { sealLike } : {}) } : p)) } : r);
  const pending = mark(c.pending);
  const current = mark(c.current);
  return pending === c.pending && current === c.current ? c : { ...(pending ? { pending } : {}), ...(current ? { current } : {}) };
}

/** Where a like on this post would sit in the chain's hand (0-based; null: not in the chain) */
export function placeInChain(c: Chain, postId: string): number | null {
  const all = chainRuns(c).flatMap((r) => r.posts);
  const i = all.findIndex((p) => p.id === postId);
  return i < 0 ? null : i;
}

/** Every post of the chain, run by run (the tracker draws them) */
export const chainRuns = (c: Chain): Run[] => [c.pending, c.current].filter((r): r is Run => !!r);

/** A scored hand's runs (for drawing its chips) */
export function handRuns(h: Pick<HandScore, 'types' | 'runSizes'>): { type: TypeId; posts: { type: TypeId }[] }[] {
  return h.types.map((type, i) => ({ type, posts: Array.from({ length: h.runSizes[i] }, () => ({ type })) }));
}

/** Posts seen in a row, then a break: the last hand they make, or null */
export function handOfPosts(posts: ChainPost[]): HandShape | null {
  let c: Chain = {};
  let last: HandShape | null = null;
  for (const p of posts) {
    const s = chainStep(c, { kind: 'post', post: p });
    c = s.chain;
    if (s.hands.length) last = s.hands[s.hands.length - 1];
  }
  return closeChain(c).hands[0] ?? last;
}
