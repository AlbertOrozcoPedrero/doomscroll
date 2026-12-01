/**
 * Seen hands: the categories of the posts you SEE in a row make a hand (hands.ts).
 * Runs: Double 2 · Triple 3 · Two Doubles 2+2 · Full 3+2 / 2+3 / 3+3 · Poker 4.
 */
import { BASE, getBalance } from '../balance';
import { chainStep, closeChain, Chain, ChainInput, handCould, handNow, HandShape, RunType, scoreHand } from '../hands';
import { ctxFromSave, finishNight, likeCurrent, nextPost, projectedTotal, startNight } from '../engine';
import { dispatch } from '../events';
import { NightState, Post, TypeId } from '../types';
import { makeNight, makeSave, postOf } from '../../../test/fixtures';

/**
 * Feeds a chain, one letter per post: P pets · F food · T travel · G fitness · X Crossover · A ad · B Black & White.
 * Returns the hands that scored (as "Double:PP"), and the chain left over.
 */
const CAT: Record<string, RunType> = { P: 'pets', F: 'food', T: 'travel', G: 'fitness', X: 'any' };
function feed(seq: string, end = false) {
  let chain: Chain = {};
  const out: HandShape[] = [];
  [...seq.replace(/ /g, '')].forEach((ch, i) => {
    const input: ChainInput = ch === 'A' || ch === 'B' ? { kind: 'break' } : { kind: 'post', post: { id: `${ch}${i}`, type: CAT[ch], seen: 1 } };
    const s = chainStep(chain, input);
    chain = s.chain;
    out.push(...s.hands);
  });
  if (end) {
    const c = closeChain(chain);
    out.push(...c.hands);
    chain = c.chain;
  }
  const label = (h: HandShape) => `${h.id}:${h.runs.map((r) => r.posts.map((p) => p.id[0]).join('')).join('+')}`;
  return { hands: out.map(label), chain };
}

describe('the chain', () => {
  it('a run of 1 adds nothing; a Double waits while it can grow', () => {
    expect(feed('P').hands).toEqual([]);
    const { hands, chain } = feed('PP');
    expect(hands).toEqual([]);
    expect(handNow(chain)).toBe('double');
  });

  it('every hand', () => {
    expect(feed('PP A').hands).toEqual(['double:PP']);
    expect(feed('PPP A').hands).toEqual(['triple:PPP']);
    expect(feed('PP FF A').hands).toEqual(['twoDoubles:PP+FF']);
    expect(feed('PPP FF A').hands).toEqual(['full:PPP+FF']);
    expect(feed('PP FFF A').hands).toEqual(['full:PP+FFF']);
    expect(feed('PPPP').hands).toEqual(['poker:PPPP']);
  });

  it('3+3 counts as Full', () => {
    expect(feed('PPP FFF A').hands).toEqual(['full:PPP+FFF']);
  });

  it('Two runs of 2–3 score together as soon as a third category comes; the new run starts with that post', () => {
    const { hands, chain } = feed('PP FF T');
    expect(hands).toEqual(['twoDoubles:PP+FF']);
    expect(chain).toEqual({ current: { type: 'travel', posts: [expect.objectContaining({ id: 'T4' })] } });
  });

  it('a run of 1 breaks the chain: the pending run scores alone', () => {
    expect(feed('PP F T').hands).toEqual(['double:PP']);
    expect(feed('PPP F T').hands).toEqual(['triple:PPP']);
    // nothing pending: nothing scores, and the chain starts again from the new post
    const { hands, chain } = feed('P F T');
    expect(hands).toEqual([]);
    expect(chain.current?.type).toBe('travel');
    expect(chain.pending).toBeUndefined();
  });

  it('after a break by a run of 1, the new post starts a fresh chain (it can make its own hand)', () => {
    expect(feed('PP F TT A').hands).toEqual(['double:PP', 'double:TT']);
  });

  it('an ad breaks the chain and joins nothing', () => {
    expect(feed('PP A FF A').hands).toEqual(['double:PP', 'double:FF']);
    expect(feed('PP FF A').hands).toEqual(['twoDoubles:PP+FF']);
    expect(feed('P A P').hands).toEqual([]);
    expect(feed('P A P').chain.current?.posts).toHaveLength(1);
  });

  it('an ad with only a run of 1 waiting scores nothing; pending + a run of 1 scores the pending run', () => {
    expect(feed('P A').hands).toEqual([]);
    expect(feed('PP F A').hands).toEqual(['double:PP']);
  });

  it('Black & White (no category) breaks it like an ad', () => {
    expect(feed('PPP B').hands).toEqual(['triple:PPP']);
    expect(feed('PP B PP B').hands).toEqual(['double:PP', 'double:PP']);
  });

  it('Poker scores at 4 right away; a pending run scores first, as its own hand', () => {
    expect(feed('PPPP P').hands).toEqual(['poker:PPPP']);
    expect(feed('PPPP P').chain.current?.posts).toHaveLength(1);
    expect(feed('FF PPPP').hands).toEqual(['double:FF', 'poker:PPPP']);
    expect(feed('FFF PPPP').hands).toEqual(['triple:FFF', 'poker:PPPP']);
  });

  it('Crossover counts as the current run\'s category', () => {
    expect(feed('P X A').hands).toEqual(['double:PX']);
    expect(feed('PP X X').hands).toEqual(['poker:PPXX']);
    expect(feed('PP X F A').hands).toEqual(['triple:PPX']);
    // a run of 3 with a Crossover, then food: pending Triple; food food → Full
    expect(feed('PXP FF A').hands).toEqual(['full:PXP+FF']);
  });

  it('Crossover with no run starts one that takes the next real post\'s category', () => {
    const { chain } = feed('X F');
    expect(chain.current).toEqual({ type: 'food', posts: [expect.objectContaining({ id: 'X0' }), expect.objectContaining({ id: 'F1' })] });
    expect(feed('X F F P A').hands).toEqual(['triple:XFF']);
    expect(feed('A X X A').hands).toEqual(['double:XX']);
    // after a pending run, a Crossover starts the next run
    expect(feed('PP X F A').hands).toEqual(['triple:PPX']);
    expect(feed('PP F X A').hands).toEqual(['twoDoubles:PP+FX']);
  });

  it('the night ends: what is waiting scores (pending + current ≥ 2 together)', () => {
    expect(feed('PP', true).hands).toEqual(['double:PP']);
    expect(feed('PP FF', true).hands).toEqual(['twoDoubles:PP+FF']);
    expect(feed('PPP F', true).hands).toEqual(['triple:PPP']);
    expect(feed('P', true).hands).toEqual([]);
    expect(feed('PP FF', true).chain).toEqual({});
  });

  it('what it is now, and what it could become (one step up each way)', () => {
    const at = (s: string) => ({ now: handNow(feed(s).chain), could: handCould(feed(s).chain) });
    expect(at('')).toEqual({ now: null, could: [] });
    expect(at('P')).toEqual({ now: null, could: ['double'] });
    expect(at('PP')).toEqual({ now: 'double', could: ['triple', 'twoDoubles'] });
    expect(at('PPP')).toEqual({ now: 'triple', could: ['full', 'poker'] });
    expect(at('PP F')).toEqual({ now: 'double', could: ['twoDoubles'] });
    expect(at('PP FF')).toEqual({ now: 'twoDoubles', could: ['full'] });
    expect(at('PPP F')).toEqual({ now: 'triple', could: ['full'] });
    expect(at('PPP FF')).toEqual({ now: 'full', could: [] });
    expect(at('PP FFF')).toEqual({ now: 'full', could: ['poker'] });
  });
});

describe('scoring a hand', () => {
  const b = getBalance('normal');
  const P = (id: string, seen: number, like?: number) => ({ id, type: 'pets' as const, seen, ...(like !== undefined ? { liked: true, like } : {}) });

  it('numbers live in balance.hands: a fixed 🧠 per hand (level 1), and the likes\' bonus by place', () => {
    expect(BASE.hands).toEqual({
      kinds: {
        double: { points: 10, level: 1 },
        triple: { points: 25, level: 1 },
        twoDoubles: { points: 30, level: 1 },
        full: { points: 40, level: 1 },
        poker: { points: 60, level: 1 },
      },
      likeBonus: [3, 2, 1, 0],
    });
  });

  it('no likes: the fixed 🧠 + its posts\' Seen, ×1; it adds only the fixed 🧠 (the posts already paid theirs)', () => {
    const h = scoreHand(b, { id: 'double', runs: [{ type: 'pets', posts: [P('a', 4), P('b', 6)] }] }, 7, () => '🐾');
    expect(h).toMatchObject({ id: 'double', postIds: ['a', 'b'], postPoints: [4, 6], liked: [false, false], base: 10, points: 20, mult: 1, total: 20, extra: 10, at: 7 });
    expect(h.steps.map((s) => s.delta)).toEqual([10, 4, 6]);
  });

  it('a liked post brings its Like 🧠 too, and its place\'s bonus to the multiplier (the earlier, the more)', () => {
    const first = scoreHand(b, { id: 'double', runs: [{ type: 'pets', posts: [P('a', 4, 6), P('b', 6)] }] }, 0);
    expect(first).toMatchObject({ points: 10 + 10 + 6, mult: 1 + 3, total: 26 * 4, extra: 26 * 4 - 16, likeBonus: [3, 0] });
    const second = scoreHand(b, { id: 'double', runs: [{ type: 'pets', posts: [P('a', 4), P('b', 6, 6)] }] }, 0);
    expect(second.mult).toBe(1 + 2);
    expect(first.total).toBeGreaterThan(second.total);
    expect(first.steps[first.steps.length - 1]).toMatchObject({ mult: 4, source: '❤️ Likes (1st +3)' });
  });

  it('every like adds: 1st +3, 2nd +2, 3rd +1, 4th or later +0 (places count across both runs)', () => {
    const run = (ids: string[], liked: boolean) => ({ type: 'pets' as const, posts: ids.map((id) => P(id, 0, liked ? 0 : undefined)) });
    expect(scoreHand(b, { id: 'poker', runs: [run(['a', 'b', 'c', 'd'], true)] }, 0).mult).toBe(1 + 3 + 2 + 1 + 0);
    // Two Doubles: a like on the 3rd post (the second run's first) is a 3rd place: +1
    const td = scoreHand(b, { id: 'twoDoubles', runs: [run(['a', 'b'], false), { type: 'food', posts: [{ id: 'c', type: 'food', seen: 0, liked: true, like: 0 }, { id: 'd', type: 'food', seen: 0 }] }] }, 0);
    expect(td.likeBonus).toEqual([0, 0, 1, 0]);
    expect(td.mult).toBe(2);
  });

  it('a post with negative Seen adds nothing (never takes 🧠 away)', () => {
    expect(scoreHand(b, { id: 'double', runs: [{ type: 'pets', posts: [P('a', -5), P('b', 2)] }] }, 0).total).toBe(10 + 2);
  });

  it('every hand type pays its own fixed 🧠', () => {
    const run = (n: number, t: TypeId) => ({ type: t, posts: Array.from({ length: n }, (_, i) => ({ id: `${t}${i}`, type: t, seen: 0 })) });
    const total = (id: HandShape['id'], runs: HandShape['runs']) => scoreHand(b, { id, runs }, 0).total;
    expect(total('double', [run(2, 'pets')])).toBe(10);
    expect(total('triple', [run(3, 'pets')])).toBe(25);
    expect(total('twoDoubles', [run(2, 'pets'), run(2, 'food')])).toBe(30);
    expect(total('full', [run(3, 'pets'), run(2, 'food')])).toBe(40);
    expect(total('poker', [run(4, 'pets')])).toBe(60);
  });
});

/** In a night: see `types` one after another (each 4 Seen / 6 Like), after a post that isn't part of the chain; like the k-th when like(k) */
function play(types: (TypeId | 'bw' | 'cross')[], like: (k: number) => boolean = () => false) {
  const save = makeSave();
  const events: string[] = [];
  const ctx = ctxFromSave(save);
  ctx.hooks = [...ctx.hooks, { label: 'spy', on: { hand: (e) => void events.push(`${e.hand}:${e.points}x${e.mult}=${e.total}+${e.extra}`) } }];
  let n: NightState = makeNight(save, { current: postOf({ id: 'cur', type: 'ads' }) });
  const start = n.earned;
  types.forEach((t, k) => {
    const posts = n.posts.slice();
    const o: Partial<Post> & { type: TypeId } = t === 'bw' ? { type: 'pets', filter: 'bw' } : t === 'cross' ? { type: 'pets', filter: 'crossover' } : { type: t };
    posts[n.index + 1] = postOf({ id: `s${k}`, index: n.index + 1, viewReward: 4, likeReward: 6, ...o });
    n = nextPost(ctx, { ...n, posts, sleepiness: 0, likesLeft: 99 });
    if (like(k)) n = likeCurrent(n, ctx);
  });
  return { n, ctx, events, start };
}

describe('hands in a night', () => {
  it('a hand scores as its own moment: added to the night\'s 🧠, listed, and an event fires', () => {
    const { n, events, start } = play(['pets', 'pets', 'ads']);
    expect(n.hands).toHaveLength(1);
    const h = n.hands![0];
    expect(h).toMatchObject({ id: 'double', types: ['pets'], postIds: ['s0', 's1'], at: n.seenCount });
    expect(h.points).toBe(10 + 4 + 4);
    expect(events).toEqual([`double:18x1=18+10`]);
    // the posts paid their own Seen; the hand adds the rest (counted once)
    const postsEarned = n.posts.filter((p) => p.seen && p.id !== 'cur').reduce((a, p) => a + p.viewReward, 0);
    expect(n.earned - start).toBe(postsEarned + h.extra);
    expect(postsEarned + h.extra).toBe(postsEarned - 8 + h.total);
  });

  it('likes in the hand: the earliest like counts most; the liked post\'s Like joins the hand (counted once)', () => {
    const first = play(['pets', 'pets', 'pets', 'ads'], (k) => k === 0);
    const third = play(['pets', 'pets', 'pets', 'ads'], (k) => k === 2);
    const h1 = first.n.hands![0];
    const h3 = third.n.hands![0];
    expect(h1).toMatchObject({ id: 'triple', liked: [true, false, false], points: 25 + 4 + 6 + 4 + 4, mult: 4 });
    expect(h3).toMatchObject({ liked: [false, false, true], mult: 2 });
    expect(h1.total).toBeGreaterThan(h3.total);
    // the night: posts' Seen + the like's own 🧠 + the hand's extra = everything once
    // (the test's ad also shows +4 Seen)
    const posts = 4 * 4 + 6;
    expect(first.n.earned - first.start).toBe(posts + h1.extra);
    expect(h1.extra).toBe(h1.total - (4 + 6 + 4 + 4));
  });

  it('a like on a post that ends up in no hand gives just its own Like (a high card)', () => {
    const { n, start } = play(['pets', 'food', 'ads'], (k) => k === 0);
    expect(n.hands).toBeUndefined();
    expect(n.earned - start).toBe(4 + 6 + 4 + 4);
  });

  it('an ad breaks it; Black & White breaks it; a Crossover joins', () => {
    expect(play(['pets', 'pets', 'bw']).n.hands?.map((h) => h.id)).toEqual(['double']);
    expect(play(['pets', 'cross', 'pets', 'ads']).n.hands?.map((h) => h.id)).toEqual(['triple']);
    expect(play(['pets', 'ads', 'pets']).n.hands).toBeUndefined();
  });

  it('Poker scores on the 4th post, with the pending run first', () => {
    const { n } = play(['food', 'food', 'pets', 'pets', 'pets', 'pets']);
    expect(n.hands?.map((h) => h.id)).toEqual(['double', 'poker']);
    expect(n.chain).toEqual({});
  });

  it('the night ends: the waiting hand scores (once), and the projected total already counts it', () => {
    const { n, ctx } = play(['pets', 'pets', 'food', 'food']);
    expect(n.hands).toBeUndefined();
    const projected = projectedTotal(ctx, n);
    const r = finishNight(ctx, { ...n, ended: 'asleep' });
    expect(r.hands?.map((h) => [h.id, h.atEnd])).toEqual([['twoDoubles', true]]);
    expect(r.total).toBe(projected);
    expect(r.total).toBe(n.earned + r.hands![0].extra);
  });

  it('determinism: the same seed makes the same hands', () => {
    const night = (seed: number) => {
      const save = makeSave({ friends: [] });
      const ctx = ctxFromSave(save);
      let n = startNight(save, seed, ctx);
      for (let i = 0; i < 60 && !n.ended; i++) n = nextPost(ctx, { ...n, sleepiness: 0 });
      return finishNight(ctx, { ...n, ended: 'asleep' }).hands ?? [];
    };
    const a = night(42);
    expect(a.length).toBeGreaterThan(3);
    expect(night(42)).toEqual(a);
    expect(night(43)).not.toEqual(a);
  });

  it('the hand event goes through the normal event dispatch (friends and items can hook into it later)', () => {
    const save = makeSave();
    const ctx = ctxFromSave(save);
    let seen = 0;
    const n = dispatch(ctx, [{ on: { hand: () => void seen++ } }], makeNight(save), { type: 'hand', hand: 'poker', types: ['pets'], postIds: [], liked: [], points: 60, mult: 1, total: 60, extra: 60 }, {});
    expect(seen).toBe(1);
    expect(n.earned).toBe(makeNight(save).earned);
  });
});
