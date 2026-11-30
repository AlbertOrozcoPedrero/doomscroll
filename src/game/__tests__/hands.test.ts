/**
 * Seen hands: the categories of the posts you SEE in a row make a hand (hands.ts).
 * Runs: Double 2 · Triple 3 · Two Doubles 2+2 · Full 3+2 / 2+3 / 3+3 · Poker 4.
 */
import { BASE, getBalance } from '../balance';
import { chainStep, closeChain, Chain, ChainInput, handCould, handNow, HandShape, RunType, scoreHand } from '../hands';
import { ctxFromSave, finishNight, nextPost, projectedTotal, startNight } from '../engine';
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
    const input: ChainInput = ch === 'A' || ch === 'B' ? { kind: 'break' } : { kind: 'post', post: { id: `${ch}${i}`, type: CAT[ch], points: 1 } };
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

  it('numbers live in balance.hands, every hand at level 1', () => {
    expect(BASE.hands).toEqual({
      double: { points: 10, mult: 2, level: 1 },
      triple: { points: 25, mult: 3, level: 1 },
      twoDoubles: { points: 30, mult: 3, level: 1 },
      full: { points: 40, mult: 4, level: 1 },
      poker: { points: 60, mult: 6, level: 1 },
    });
  });

  it('(base Points + its posts\' Seen Points) × Mult, with a breakdown', () => {
    const runs = [{ type: 'pets' as const, posts: [{ id: 'a', type: 'pets' as const, points: 4 }, { id: 'b', type: 'pets' as const, points: 6 }] }];
    const h = scoreHand(b, { id: 'double', runs }, 7, () => '🐾');
    expect(h).toMatchObject({ id: 'double', types: ['pets'], postIds: ['a', 'b'], postPoints: [4, 6], base: 10, points: 20, mult: 2, total: 40, at: 7 });
    expect(h.steps.map((s) => s.delta)).toEqual([10, 4, 6, 20]);
    expect(h.steps[3]).toMatchObject({ source: 'Double ×2', mult: 2 });
  });

  it('a post with negative Seen adds nothing (never takes Points away)', () => {
    const runs = [{ type: 'pets' as const, posts: [{ id: 'a', type: 'pets' as const, points: -5 }, { id: 'b', type: 'pets' as const, points: 2 }] }];
    expect(scoreHand(b, { id: 'double', runs }, 0).total).toBe((10 + 2) * 2);
  });

  it('every hand type pays its own base × Mult', () => {
    const run = (n: number, t: TypeId) => ({ type: t, posts: Array.from({ length: n }, (_, i) => ({ id: `${t}${i}`, type: t, points: 0 })) });
    const total = (id: HandShape['id'], runs: HandShape['runs']) => scoreHand(b, { id, runs }, 0).total;
    expect(total('double', [run(2, 'pets')])).toBe(20);
    expect(total('triple', [run(3, 'pets')])).toBe(75);
    expect(total('twoDoubles', [run(2, 'pets'), run(2, 'food')])).toBe(90);
    expect(total('full', [run(3, 'pets'), run(2, 'food')])).toBe(160);
    expect(total('poker', [run(4, 'pets')])).toBe(360);
  });
});

/** In a night: see `types` one after another (each 4 Seen), after a post that isn't part of the chain */
function play(types: (TypeId | 'bw' | 'cross')[]) {
  const save = makeSave();
  const events: string[] = [];
  const ctx = ctxFromSave(save);
  ctx.hooks = [...ctx.hooks, { label: 'spy', on: { hand: (e) => void events.push(`${e.hand}:${e.points}x${e.mult}=${e.total}`) } }];
  let n: NightState = makeNight(save, { current: postOf({ id: 'cur', type: 'ads' }) });
  const start = n.earned;
  types.forEach((t, k) => {
    const posts = n.posts.slice();
    const o: Partial<Post> & { type: TypeId } = t === 'bw' ? { type: 'pets', filter: 'bw' } : t === 'cross' ? { type: 'pets', filter: 'crossover' } : { type: t };
    posts[n.index + 1] = postOf({ id: `s${k}`, index: n.index + 1, viewReward: 4, likeReward: 6, ...o });
    n = nextPost(ctx, { ...n, posts, sleepiness: 0 });
  });
  return { n, ctx, events, start };
}

describe('hands in a night', () => {
  it('a hand scores as its own moment: added to the night\'s 🧠, listed, and an event fires', () => {
    const { n, events, start } = play(['pets', 'pets', 'ads']);
    expect(n.hands).toHaveLength(1);
    const h = n.hands![0];
    expect(h).toMatchObject({ id: 'double', types: ['pets'], postIds: ['s0', 's1'], at: n.seenCount });
    // each post's own Seen (4, then 4 more with the Seen streak's ×2 on its value; the hand counts what the post shows)
    expect(h.points).toBe(10 + h.postPoints[0] + h.postPoints[1]);
    expect(events).toEqual([`double:${h.points}x2=${h.total}`]);
    const postsEarned = n.posts.filter((p) => p.seen && p.id !== 'cur').reduce((a, p) => a + p.viewReward, 0);
    expect(n.earned - start).toBe(postsEarned + h.total);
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
    expect(r.total).toBe(n.earned + r.hands![0].total);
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
    const n = dispatch(ctx, [{ on: { hand: () => void seen++ } }], makeNight(save), { type: 'hand', hand: 'poker', types: ['pets'], postIds: [], points: 60, mult: 6, total: 360 }, {});
    expect(seen).toBe(1);
    expect(n.earned).toBe(makeNight(save).earned);
  });
});
