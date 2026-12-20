/**
 * The pot (hands.ts): every good post you see goes in; streaks of the same category grow its Rush; a like cashes
 * it out (dopamine × Rush); bad posts hit it.
 */
import { BASE } from '../balance';
import { ChainPost, duetId, potStreaks, scorePot, shufflePot } from '../hands';
import { FRIEND_MAP } from '../friends';
import { canLike, ctxFromSave, finishNight, likeCurrent, nextPost, projectedTotal, startNight } from '../engine';
import { badOf, BadKind } from '../deck';
import { dispatch } from '../events';
import { NightState, Post, TypeId } from '../types';
import { makeNight, makeSave, postOf } from '../../../test/fixtures';

const b = BASE;
const P = (id: string, type: TypeId, o: Partial<ChainPost> = {}): ChainPost => ({ id, type, seen: 5, ...o });
/** one letter per post: P pets · F food · T travel · G fitness · W wild (Black & White) · R #relatable pets */
const CAT: Record<string, TypeId> = { P: 'pets', F: 'food', T: 'travel', G: 'fitness' };
const pot = (seq: string) =>
  [...seq].map((ch, i) => (ch === 'W' ? P(`${ch}${i}`, 'travel', { wild: true }) : ch === 'R' ? P(`${ch}${i}`, 'pets', { seal: 'relatable' }) : P(`${ch}${i}`, CAT[ch])));
const rushOf = (seq: string) => scorePot(b, { posts: pot(seq) }, 0).mult;

describe('streaks', () => {
  it('Rush starts at 1; each step of a streak grows: the 2nd +1, the 3rd +2, the 4th +3', () => {
    expect(rushOf('P')).toBe(1);
    expect(rushOf('PP')).toBe(2);
    expect(rushOf('PPP')).toBe(4);
    expect(rushOf('PPPP')).toBe(7);
  });

  it('only posts next to each other count: another category starts a new streak (the Rush stays)', () => {
    expect(rushOf('PPPF')).toBe(4);
    expect(rushOf('PPPFF')).toBe(5);
    expect(rushOf('PPPFFF')).toBe(7);
    expect(rushOf('PFPF')).toBe(1);
  });

  it('the example: 🐾🐾🐾🍜🍜🍜 → 30 dopamine × 7 Rush = 210', () => {
    const h = scorePot(b, { posts: pot('PPPFFF') }, 0);
    expect([h.points, h.mult, h.total]).toEqual([30, 7, 210]);
    expect([h.types, h.runSizes]).toEqual([['pets', 'food'], [3, 3]]);
  });

  it('Black & White is wild: it continues any streak; a streak that starts wild takes the first category', () => {
    expect(rushOf('PPW')).toBe(4);
    expect(rushOf('WWF')).toBe(4);
    const { groups } = potStreaks(pot('WWFP'));
    expect(groups).toEqual([{ type: 'food', size: 3 }, { type: 'pets', size: 1 }]);
  });

  it('#relatable: its streak survives one post of another category', () => {
    // R P P: the food post goes in outside the streak, the streak goes on after it
    expect(rushOf('PRFP')).toBe(1 + 1 + 2);
    expect(rushOf('PPFP')).toBe(2);
    // only once
    expect(rushOf('RFTP')).toBe(1);
    const { places, groups } = potStreaks(pot('PRFP'));
    expect(places.map((p) => p.length)).toEqual([1, 2, 0, 3]);
    expect(groups).toEqual([{ type: 'pets', size: 2 }, { type: 'food', size: 1 }, { type: 'pets', size: 1 }]);
  });

  it('a #duet copy is a streak step (dopamine and Rush), without its layers', () => {
    const posts = [P('a', 'pets', { seal: 'duet', rarity: 'rare' }), P(duetId('a'), 'pets', { seal: 'duet', rarity: 'rare' })];
    const h = scorePot(b, { posts }, 0);
    expect(h.points).toBe(5 + b.editions.hypedChips + 5);
    expect(h.mult).toBe(2);
  });
});

describe('layers on the pot', () => {
  it('rarities: Hyped +dopamine, Trending +Rush, Viral ×Rush (on the Rush built so far)', () => {
    expect(scorePot(b, { posts: [P('a', 'pets', { rarity: 'rare' })] }, 0).points).toBe(5 + b.editions.hypedChips);
    expect(scorePot(b, { posts: [P('a', 'pets', { rarity: 'trending' })] }, 0).mult).toBe(1 + b.editions.trendingMult);
    // its streak's Rush is paid first, so a Viral post anywhere in its streak doubles all of it
    expect(scorePot(b, { posts: [...pot('PPP'), P('v', 'pets', { rarity: 'viral' })] }, 0).mult).toBe(7 * b.editions.viralXMult);
    expect(scorePot(b, { posts: [P('v', 'pets', { rarity: 'viral' }), ...pot('PPP').map((p) => ({ ...p, id: `x${p.id}` }))] }, 0).mult).toBe(7 * b.editions.viralXMult);
  });

  it("a group's streak pays its Rush once, as its first card's first step (2nd +1, 3rd +2 …: 3 posts +3)", () => {
    const h = scorePot(b, { posts: [...pot('PPP'), P('f', 'food')] }, 0);
    expect(h.cards[0][0]).toMatchObject({ to: 'mult', op: 'add', value: 3, by: { kind: 'streak', length: 3 } });
    expect(h.cards.slice(1).flat().some((st) => st.by.kind === 'streak')).toBe(false);
    expect(h.mult).toBe(4);
  });

  it('filters: Gold Hour ×1.5 Rush; Sparkle +4 Rush only when its luck came up', () => {
    expect(scorePot(b, { posts: [...pot('PP'), P('g', 'pets', { filter: 'goldhour' })] }, 0).mult).toBe(4 * b.filters.goldHourXMult);
    expect(scorePot(b, { posts: [P('s', 'pets', { filter: 'sparkle' })] }, 0).mult).toBe(1);
    expect(scorePot(b, { posts: [P('s', 'pets', { filter: 'sparkle', sparkle: true })] }, 0).mult).toBe(1 + b.filters.sparkleMult);
  });

  it('friends fire after the card\'s own steps: +dopamine (seen) or +Rush (like)', () => {
    const seen = Object.values(FRIEND_MAP).find((f) => f.side === 'seen' && f.target.kind === 'type' && f.target.id === 'pets')!;
    const h = scorePot(b, { posts: pot('P') }, 0, 'like', undefined, [seen]);
    expect(h.points).toBe(5 + (seen.add ?? 0));
    expect(h.cards[0].map((s) => s.by.kind)).toEqual(['seen', 'friend']);
  });

  it('#motivation pays clout if it\'s in a streak: per post of that streak', () => {
    const per = b.seals.motivationPerStreakPost;
    expect(scorePot(b, { posts: [P('m', 'pets', { seal: 'motivation' })] }, 0).clout).toBeUndefined();
    expect(scorePot(b, { posts: [P('m', 'pets', { seal: 'motivation' }), ...pot('PP')] }, 0).clout).toBe(3 * per);
    expect(scorePot(b, { posts: [P('m', 'pets', { seal: 'motivation' }), ...pot('FF')] }, 0).clout).toBeUndefined();
  });

  it('a post with negative Seen adds nothing (never takes 🧠 away)', () => {
    expect(scorePot(b, { posts: [P('a', 'pets', { seen: -3 })] }, 0).total).toBe(0);
  });

  it('Clickbait\'s shuffle keeps every post and is seeded', () => {
    const posts = pot('PPPFFF');
    let i = 0;
    const rng = () => [0.1, 0.9, 0.4, 0.7, 0.2][i++ % 5];
    const s = shufflePot({ posts }, rng);
    expect(s.posts.map((p) => p.id).sort()).toEqual(posts.map((p) => p.id).sort());
  });
});

describe('bad posts: 4 kinds × 3', () => {
  it('the deck\'s 12 ads are 3 of each kind', () => {
    const kinds = Array.from({ length: 12 }, (_, i) => badOf({ id: `ads-${i}`, type: 'ads' })!);
    for (const k of ['ad', 'ex', 'clickbait', 'ragebait'] as BadKind[]) expect(kinds.filter((x) => x === k)).toHaveLength(3);
    expect(badOf({ id: 'pets-0', type: 'pets' })).toBeUndefined();
  });
});

type Step = TypeId | 'bw' | 'duet' | BadKind;
/** In a night: see `steps` one after another (good posts 5 Seen), after a post outside the pot; like the k-th when like(k) */
function play(steps: Step[], like: (k: number) => boolean = () => false, likes = 99) {
  const save = makeSave();
  const events: string[] = [];
  const ctx = ctxFromSave(save);
  ctx.hooks = [...ctx.hooks, { label: 'spy', on: { hand: (e) => void events.push(`${e.points}x${e.mult}=${e.total}+${e.extra}`) } }];
  let n: NightState = makeNight(save, { current: postOf({ id: 'cur', type: 'ads' }) });
  n = { ...n, likesLeft: likes, pot: undefined };
  const start = n.earned;
  steps.forEach((t, k) => {
    const posts = n.posts.slice();
    const bad = t === 'ad' || t === 'ex' || t === 'clickbait' || t === 'ragebait';
    const o: Partial<Post> & { type: TypeId } = bad ? { type: 'ads', bad: t } : t === 'bw' ? { type: 'pets', filter: 'bw' } : t === 'duet' ? { type: 'pets', seal: 'duet' } : { type: t };
    posts[n.index + 1] = postOf({ id: `s${k}`, index: n.index + 1, viewReward: bad ? 0 : 5, likeReward: 1, ...o });
    n = nextPost(ctx, { ...n, posts, sleepiness: 0 });
    if (like(k)) n = likeCurrent(n, ctx);
  });
  return { n, ctx, events, start };
}

describe('the pot in a night', () => {
  it('a good post goes in; nothing pays until a like cashes it out', () => {
    const { n, start } = play(['pets', 'pets']);
    expect(n.pot?.posts.map((p) => p.id)).toEqual(['s0', 's1']);
    expect(n.earned - start).toBe(0);
    expect(n.hands).toBeUndefined();
  });

  it('a like cashes the pot out: dopamine × Rush goes into the night, the pot empties, an event fires', () => {
    const { n, events, start } = play(['pets', 'pets', 'pets'], (k) => k === 2);
    expect(n.pot).toBeUndefined();
    expect(n.hands).toHaveLength(1);
    expect(n.hands![0]).toMatchObject({ by: 'like', postIds: ['s0', 's1', 's2'], liked: [false, false, true], points: 15, mult: 4, total: 60 });
    expect(n.earned - start).toBe(60);
    expect(events).toEqual(['15x4=60+60']);
  });

  it('likes add nothing else: a post liked on its own is its dopamine × 1', () => {
    const { n, start } = play(['pets'], () => true);
    expect(n.earned - start).toBe(5);
  });

  it('an Ad breaks the pot: lost', () => {
    const { n, start } = play(['pets', 'pets', 'ad', 'food'], (k) => k === 3);
    expect(n.hands![0].postIds).toEqual(['s3']);
    expect(n.earned - start).toBe(5);
  });

  it('the pot an Ad broke is kept (its strip burns it) until the next post is seen', () => {
    const broke = play(['pets', 'food', 'ad'], () => false).n;
    expect(broke.potLost!.posts.map((p) => p.id)).toEqual(['s0', 's1']);
    expect(play(['pets', 'food', 'ad', 'travel'], () => false).n.potLost).toBeUndefined();
    // an Ad on an empty pot breaks nothing
    expect(play(['ad'], () => false).n.potLost).toBeUndefined();
  });

  it('Your ex takes a like; losing the last one ends the night (the pot is lost)', () => {
    expect(play(['pets', 'ex'], () => false, 3).n.likesLeft).toBe(2);
    const { n } = play(['pets', 'pets', 'ex'], () => false, 1);
    expect(n.likesLeft).toBe(0);
    expect(n.ended).toBe('likes');
    expect(finishNight(ctxFromSave(makeSave()), n).hands).toBeUndefined();
  });

  it('Clickbait shuffles the pot, burns half of it at random, then cashes out the rest (no like used)', () => {
    const { n, start } = play(['pets', 'pets', 'food', 'food', 'travel', 'clickbait'], () => false, 5);
    expect(n.hands).toHaveLength(1);
    const h = n.hands![0];
    expect(h.by).toBe('clickbait');
    const cb = h.clickbait!;
    expect(cb.before.map((p) => p.id)).toEqual(['s0', 's1', 's2', 's3', 's4']);
    expect([...cb.shuffled].sort()).toEqual(['s0', 's1', 's2', 's3', 's4']);
    expect(cb.removed).toHaveLength(2);
    // what cashed out: the rest, in the shuffled order
    expect(h.postIds).toEqual(cb.shuffled.filter((id) => !cb.removed.includes(id)));
    expect(n.likesLeft).toBe(5);
    expect(n.pot).toBeUndefined();
    expect(n.earned - start).toBe(h.total);
  });

  it('Clickbait on an empty pot does nothing', () => {
    const { n } = play(['clickbait']);
    expect(n.hands).toBeUndefined();
  });

  it('Rage bait: you can\'t like the next 3 posts', () => {
    const k = BASE.badPosts.rageBaitPosts;
    const after = (m: number) => play(['ragebait', ...Array<TypeId>(m).fill('pets')]).n;
    for (let m = 1; m <= k; m++) expect(canLike(after(m))).toBe(false);
    expect(canLike(after(k + 1))).toBe(true);
    const { n } = play(['ragebait', 'pets'], (i) => i === 1);
    expect(n.hands).toBeUndefined();
  });

  it('a #duet post goes in as two posts (two streak steps)', () => {
    const { n } = play(['duet', 'pets'], (k) => k === 1);
    expect(n.hands![0]).toMatchObject({ postIds: ['s0', duetId('s0'), 's1'], mult: 4 });
  });

  it('Black & White continues the streak', () => {
    const { n } = play(['food', 'bw', 'food'], (k) => k === 2);
    expect(n.hands![0].mult).toBe(4);
  });

  it('#motivation pays its clout when its pot cashes out in a streak', () => {
    const save = makeSave();
    const ctx = ctxFromSave(save);
    let n: NightState = { ...makeNight(save, { current: postOf({ id: 'cur', type: 'ads' }) }), likesLeft: 9, pot: undefined };
    for (const [k, o] of ([{ seal: 'motivation' }, {}] as Partial<Post>[]).entries()) {
      const posts = n.posts.slice();
      posts[n.index + 1] = postOf({ id: `m${k}`, index: n.index + 1, type: 'pets', viewReward: 5, ...o });
      n = nextPost(ctx, { ...n, posts, sleepiness: 0 });
    }
    n = likeCurrent(n, ctx);
    expect(n.sealBank).toBe(2 * BASE.seals.motivationPerStreakPost);
  });

  it('using the last like cashes out, then ends the night', () => {
    const { n, start } = play(['pets', 'pets'], (k) => k === 1, 1);
    expect(n.ended).toBe('likes');
    expect(n.earned - start).toBe(20);
  });

  it('the night ends: an unbanked pot is lost, and the projected total doesn\'t count it', () => {
    const { n, ctx } = play(['pets', 'pets', 'food']);
    const projected = projectedTotal(ctx, n);
    const r = finishNight(ctx, { ...n, ended: 'asleep' });
    expect(r.hands).toBeUndefined();
    expect(r.total).toBe(projected);
    expect(r.total).toBe(n.earned);
  });

  it('determinism: the same seed makes the same cash outs', () => {
    const night = (seed: number) => {
      const save = makeSave();
      const ctx = ctxFromSave(save);
      let n = startNight(save, seed, ctx);
      n = { ...n, likesLeft: 99 };
      for (let i = 0; i < 60 && !n.ended; i++) {
        n = nextPost(ctx, { ...n, sleepiness: 0 });
        if (i % 4 === 3) n = likeCurrent(n, ctx);
      }
      return finishNight(ctx, { ...n, ended: 'asleep' }).hands ?? [];
    };
    const a = night(42);
    expect(a.length).toBeGreaterThan(3);
    expect(night(42)).toEqual(a);
    expect(night(43)).not.toEqual(a);
  });

  it('the cash out event goes through the normal event dispatch', () => {
    const save = makeSave();
    const ctx = ctxFromSave(save);
    let seen = 0;
    const n = dispatch(ctx, [{ on: { hand: () => void seen++ } }], makeNight(save), { type: 'hand', types: ['pets'], postIds: [], liked: [], points: 60, mult: 1, total: 60, extra: 60 }, {});
    expect(seen).toBe(1);
    expect(n.earned).toBe(makeNight(save).earned);
  });
});
