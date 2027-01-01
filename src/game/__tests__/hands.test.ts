/**
 * Hands (hands.ts): every like puts the post in your hand; 5 make a hand, which scores as dopamine × Rush, its
 * kind's own first. In a night: skips, forced likes, saves, putting back, and what bad posts do.
 */
import { BASE } from '../balance';
import { OBJECT_MAP, objectForSkip } from '../objects';
import { ChainPost, HandId, handOf, scorePot } from '../hands';
import { FRIEND_MAP } from '../friends';
import { applyObject, canLike, ctxFromSave, finishNight, likeCurrent, mustLike, nextPost, projectedTotal, putBack, savesLeft, saveWhy, skipsLeft, startNight, toggleSave } from '../engine';
import { badOf, BadKind } from '../deck';
import { dispatch } from '../events';
import { NightState, Post, TypeId } from '../types';
import { makeNight, makeSave, postOf } from '../../../test/fixtures';

const b = BASE;
const P = (id: string, type: TypeId, o: Partial<ChainPost> = {}): ChainPost => ({ id, type, seen: 5, ...o });
/** one letter per post: P pets · F food · T travel · G fitness · W wild (Black & White travel) · x dead (an Ad) */
const CAT: Record<string, TypeId> = { P: 'pets', F: 'food', T: 'travel', G: 'fitness' };
const pot = (seq: string) => [...seq].map((ch, i) => (ch === 'W' ? P(`${ch}${i}`, 'travel', { wild: true }) : ch === 'x' ? P(`${ch}${i}`, 'ads', { dead: true, seen: 0 }) : P(`${ch}${i}`, CAT[ch])));
const score = (seq: string) => scorePot(b, { posts: pot(seq) }, 0);

describe('kinds of hand', () => {
  it.each([
    ['PPFFT', 'twoPair', 10 + 20, 2],
    ['PPPFT', 'triple', 15 + 15, 3],
    ['PPPFF', 'full', 20 + 25, 5],
    ['PPPPF', 'four', 25 + 20, 6],
    ['PPPPP', 'five', 30 + 25, 8],
    ['PPFTG', 'none', 5, 1],
  ] as [string, HandId, number, number][])('%s is %s: %d dopamine × %d Rush', (seq, id, points, mult) => {
    expect(score(seq)).toMatchObject({ id, points, mult, total: points * mult });
  });

  it('the order you like them in doesn\'t change the kind', () => {
    for (const seq of ['PFPFP', 'FPPPF', 'PPFFP']) expect(score(seq).id).toBe('full');
  });

  it('a hand that isn\'t full yet: what it is so far (a pair is nothing)', () => {
    expect(['P', 'PP', 'PPF', 'PPFF', 'PPP', 'PPPP'].map((s) => score(s).id)).toEqual(['none', 'none', 'none', 'twoPair', 'triple', 'four']);
  });

  it('Black & White counts as whatever makes the best hand', () => {
    expect(['PPPFW', 'PPFFW', 'PPPPW', 'PPWWF', 'PPFTW', 'WWWWW'].map((s) => score(s).id)).toEqual(['four', 'full', 'five', 'four', 'triple', 'five']);
    expect(handOf(pot('PPPPW')).types).toEqual(Array(5).fill('pets'));
  });

  it('a dead card (an Ad) takes a place, pays nothing and matches nothing', () => {
    expect(score('PPPPx')).toMatchObject({ id: 'four', points: 25 + 20, liked: [true, true, true, true, false] });
    expect(score('PPxxW').id).toBe('triple');
    expect(score('xxxxx')).toMatchObject({ id: 'none', total: 5 });
  });
});

describe('layers', () => {
  it('the kind\'s dopamine and Rush are the first card\'s first steps', () => {
    const h = score('PPPFF');
    expect(h.cards[0][0]).toMatchObject({ to: 'chips', op: 'add', value: 20, by: { kind: 'hand', id: 'full' } });
    expect(h.cards[0][1]).toMatchObject({ to: 'mult', op: 'add', value: 4, by: { kind: 'hand', id: 'full' } });
    expect(h.cards.slice(1).flat().some((st) => st.by.kind === 'hand')).toBe(false);
    expect([h.types, h.runSizes]).toEqual([['pets', 'food'], [3, 2]]);
  });

  it('only the posts that make the kind score: no dopamine, layers or friends from the others', () => {
    const odd = P('odd', 'food', { rarity: 'viral', seal: 'motivation', filter: 'goldhour' });
    const h = scorePot(b, { posts: [...pot('PPP'), odd, P('last', 'pets')] }, 0, undefined, [FRIEND_MAP['food.seen.4']]);
    expect(h).toMatchObject({ id: 'four', points: 25 + 20, mult: 6, scored: [true, true, true, false, true] });
    expect(h.cards[3]).toEqual([]);
    expect(h.clout).toBeUndefined();
    expect(score('PPFTG').scored).toEqual(Array(5).fill(false));
    // a Black & White post scores as what it stands for
    expect(score('PPWFT')).toMatchObject({ id: 'triple', points: 15 + 15, scored: [true, true, true, false, false] });
  });

  it('rarities: Hyped +dopamine, Trending +Rush, Viral ×Rush on the Rush built so far (so later is better)', () => {
    const one = (o: Partial<ChainPost>) => scorePot(b, { posts: [P('a', 'pets', o), ...pot('PP')] }, 0);
    expect(one({ rarity: 'rare' }).points).toBe(15 + 15 + b.editions.hypedChips);
    expect(one({ rarity: 'trending' }).mult).toBe(3 + b.editions.trendingMult);
    const [v, t] = [P('v', 'pets', { rarity: 'viral' }), P('t', 'pets', { rarity: 'trending' })];
    expect(scorePot(b, { posts: [...pot('PPP'), t, v] }, 0).mult).toBe((8 + b.editions.trendingMult) * 2);
    expect(scorePot(b, { posts: [...pot('PPP'), v, t] }, 0).mult).toBe(8 * 2 + b.editions.trendingMult);
  });

  it('filters: Gold Hour ×1.5 Rush; Sparkle +4 Rush only when its luck came up', () => {
    const mult = (o: Partial<ChainPost>) => scorePot(b, { posts: [P('a', 'pets', o), ...pot('PP')] }, 0).mult;
    expect(mult({ filter: 'goldhour' })).toBe(3 * b.filters.goldHourXMult);
    expect(mult({ filter: 'sparkle' })).toBe(3);
    expect(mult({ filter: 'sparkle', sparkle: true })).toBe(3 + b.filters.sparkleMult);
  });

  it('friends fire after the card\'s own steps', () => {
    const h = scorePot(b, { posts: pot('PPP') }, 0, undefined, [FRIEND_MAP['pets.seen.4']]);
    expect(h.points).toBe(15 + 27);
    expect(h.cards[1].map((s) => s.by.kind)).toEqual(['seen', 'friend']);
  });

  it('#relatable scores twice: its dopamine, its layers and its friends', () => {
    const h = scorePot(b, { posts: [P('a', 'pets', { seal: 'relatable', rarity: 'trending' }), ...pot('PP')] }, 0, undefined, [FRIEND_MAP['pets.seen.4']]);
    expect(h).toMatchObject({ points: 15 + 4 * (5 + 4), mult: 3 + 2 * b.editions.trendingMult });
  });

  it('#motivation pays clout per post of its category in the hand, if they match', () => {
    const m = P('m', 'pets', { seal: 'motivation' });
    const per = b.seals.motivationPerPost;
    expect(scorePot(b, { posts: [m, ...pot('PPFT')] }, 0).clout).toBe(3 * per);
    expect(scorePot(b, { posts: [m, ...pot('FFFT')] }, 0).clout).toBeUndefined();
    expect(scorePot(b, { posts: [m, ...pot('FTGG')] }, 0).clout).toBeUndefined();
  });

  it('a post with negative Seen adds nothing (never takes 🧠 away)', () => {
    expect(scorePot(b, { posts: [P('a', 'pets', { seen: -3 })] }, 0).total).toBe(5);
  });
});

type Step = TypeId | 'bw' | 'duet' | BadKind;
/** what you do with a post: like, save, or scroll past it */
type Do = 'L' | 'S' | '.';
const BAD = ['ad', 'ex', 'clickbait', 'ragebait'];
/** A night that sees `steps` one after another (good posts 5 Seen) after an ad, doing `acts` on each; it stays on the last one */
function play(steps: Step[], acts = '', o: Partial<NightState> = {}) {
  const save = makeSave();
  const ctx = ctxFromSave(save);
  const events: string[] = [];
  ctx.hooks = [...ctx.hooks, { label: 'spy', on: { hand: (e) => void events.push(`${e.id} ${e.points}x${e.mult}=${e.total}`) } }];
  let n: NightState = { ...makeNight(save, { current: postOf({ id: 'cur', type: 'ads' }) }), target: 1e6, earned: 0, ...o };
  const posts = [n.posts[0], ...steps.map((t, k) => {
    const of: Partial<Post> & { type: TypeId } = BAD.includes(t) ? { type: 'ads', bad: t as BadKind } : t === 'bw' ? { type: 'pets', filter: 'bw' } : t === 'duet' ? { type: 'pets', seal: 'duet' } : { type: t as TypeId };
    return postOf({ id: `s${k}`, index: k + 1, slot: k + 1, viewReward: BAD.includes(t) ? 0 : 5, likeReward: 1, ...of });
  })];
  n = { ...n, posts };
  steps.forEach((_, k) => {
    n = nextPost(ctx, n);
    const a = acts[k] as Do | undefined;
    if (a === 'L') n = likeCurrent(n, ctx);
    if (a === 'S') n = toggleSave(ctx, n);
  });
  return { n, ctx, events };
}
const ids = (n: NightState) => (n.pot?.posts ?? []).map((p) => p.id);
const five: Step[] = ['pets', 'pets', 'pets', 'food', 'food'];

describe('a hand in a night', () => {
  it('only liked posts go in; nothing pays until the 5th', () => {
    const { n } = play(['pets', 'food', 'pets'], 'L.L');
    expect(ids(n)).toEqual(['s0', 's2']);
    expect(n.earned).toBe(0);
    expect(n.likesLeft).toBe(BASE.start.hands * BASE.hand.size - 2);
  });

  it('the 5th like scores it: into the night, an event', () => {
    const { n, events } = play(five, 'LLLLL');
    expect(n.pot).toBeUndefined();
    expect(n.hands).toHaveLength(1);
    expect(n.hands![0]).toMatchObject({ id: 'full', total: 225, postIds: ['s0', 's1', 's2', 's3', 's4'] });
    expect(n.earned).toBe(225);
    expect(n.likesLeft).toBe((BASE.start.hands - 1) * BASE.hand.size);
    expect(events).toEqual(['full 45x5=225']);
  });

  it('the last like ends the night; so does reaching the target', () => {
    expect(play(five, 'LLLLL', { likesLeft: 5 }).n).toMatchObject({ ended: 'hands', likesLeft: 0 });
    expect(play(five, 'LLLLL', { target: 225 }).n).toMatchObject({ ended: 'target', likesLeft: (BASE.start.hands - 1) * BASE.hand.size });
  });

  it('the last like scores what the hand has, full or not', () => {
    const { n } = play(['pets', 'pets', 'pets'], 'LLL', { likesLeft: 3 });
    expect(n).toMatchObject({ ended: 'hands', likesLeft: 0 });
    expect(n.pot).toBeUndefined();
    expect(n.hands).toMatchObject([{ id: 'triple', postIds: ['s0', 's1', 's2'] }]);
    expect(n.earned).toBe(n.hands![0].total);
    expect(n.earned).toBeGreaterThan(0);
  });

  it('only a like uses a like: an Ad takes a place, and the one your ex takes is not given back', () => {
    expect(play(['pets', 'ad', 'food'], 'L').n.likesLeft).toBe(BASE.start.hands * BASE.hand.size - 1);
    const ex = play(['pets', 'food', 'ex', 'travel'], 'LL').n;
    expect([ids(ex).length, ex.likesLeft]).toEqual([1, BASE.start.hands * BASE.hand.size - 2]);
    // (an Ad fills the hand: it scores, and the night goes on with the likes you have)
    expect(play(['pets', 'pets', 'pets', 'pets', 'ad', 'pets'], 'LLLL', { likesLeft: 5 }).n).toMatchObject({ likesLeft: 1, ended: null, hands: [{ id: 'four' }] });
  });

  it('a #duet post scores like any other; scrolling past it (not liking or saving it) gives a random object, if there\'s room', () => {
    expect(ids(play(['duet'], 'L').n)).toEqual(['s0']);
    const got = (marks: string, objects: string[] = [], o: Partial<NightState> = {}) => {
      const { n, ctx } = play(['duet', 'pets'], marks, o);
      return objectForSkip({ objects }, n.posts[1], n.seed, ctx.b);
    };
    const id = got('.')!;
    expect(OBJECT_MAP[id]).toBeDefined();
    expect(got('.')).toBe(id);
    for (const m of ['L', 'S']) expect(got(m)).toBeNull();
    // your bar is full; no skips left (you stay on it)
    expect(got('.', Array(BASE.objects.slots).fill('make.viral'))).toBeNull();
    expect(got('.', [], { sleepiness: 100 })).toBeNull();
  });

  it('the night ends: a hand that isn\'t full is lost', () => {
    const { n, ctx } = play(['pets', 'pets'], 'LL');
    const r = finishNight(ctx, { ...n, ended: 'hands' });
    expect(r.hands).toBeUndefined();
    expect(r.total).toBe(projectedTotal(ctx, n));
  });

  it('determinism: the same seed makes the same hands', () => {
    const night = (seed: number) => {
      const save = makeSave();
      const ctx = ctxFromSave(save);
      let n = { ...startNight(save, seed, ctx), target: 1e6 };
      for (let i = 0; i < 60 && !n.ended; i++) n = nextPost(ctx, i % 2 ? n : likeCurrent(n, ctx));
      return n.hands ?? [];
    };
    expect(night(42).length).toBeGreaterThan(2);
    expect(night(42)).toEqual(night(42));
    expect(night(43)).not.toEqual(night(42));
  });

  it('its event goes through the normal event dispatch', () => {
    const save = makeSave();
    let seen = 0;
    dispatch(ctxFromSave(save), [{ on: { hand: () => void seen++ } }], makeNight(save), { type: 'hand', id: 'full', types: ['pets'], postIds: [], liked: [], points: 60, mult: 1, total: 60, extra: 60 }, {});
    expect(seen).toBe(1);
  });
});

describe('skipping', () => {
  it('scrolling past a good post costs 1/15 of the sleep bar; a liked, saved or bad one is free', () => {
    expect(play(['pets', 'pets'], '.').n.sleepiness).toBeCloseTo(100 / BASE.sleep.skips);
    expect(play(['pets', 'pets'], 'L').n.sleepiness).toBe(0);
    expect(play(['pets', 'pets'], 'S').n.sleepiness).toBe(0);
    expect(play(['ex', 'pets']).n.sleepiness).toBe(0);
  });

  it('with no skips left the bar is full: no scrolling on until you like or save the post', () => {
    const k = BASE.sleep.skips;
    const { n, ctx } = play(Array<Step>(k + 3).fill('pets').slice(0, k + 1));
    expect(n.skipped).toBe(k);
    expect([mustLike(n), skipsLeft(ctx, n), n.ended]).toEqual([true, 0, null]);
    expect(nextPost(ctx, n)).toBe(n);
    for (const done of [likeCurrent(n, ctx), toggleSave(ctx, n)]) expect(nextPost(ctx, done)).toMatchObject({ index: n.index + 1, skipped: k });
    expect(ids(likeCurrent(n, ctx))).toEqual([`s${k}`]);
  });

  it('with none left, a bad post still scrolls past', () => {
    const { n, ctx } = play(['ex', 'pets'], '', { sleepiness: 100 });
    expect(n.posts[n.index].id).toBe('s1');
    expect(nextPost(ctx, n)).toBe(n);
  });

  it('Rage bait: the next 3 good posts can\'t be liked, only skipped (for the usual sleep) or saved; then you can like again', () => {
    const k = BASE.badPosts.rageBaitPosts;
    const steps: Step[] = ['ragebait', ...Array<Step>(k + 2).fill('pets')];
    const { n, ctx } = play(steps.slice(0, 2));
    expect([n.posts[n.index].id, n.noLikes, canLike(n)]).toEqual(['s1', k, false]);
    expect(likeCurrent(n, ctx)).toBe(n);
    expect(saveWhy(ctx, n)).toBeNull();
    const { n: after } = play(steps.slice(0, k + 2), '.LSL');
    expect([after.posts[after.index].id, after.noLikes, canLike(after), ids(after)]).toEqual(['s4', 0, true, []]);
    // (two skips and a save)
    expect([after.skipped, after.saved!.map((p) => p.id)]).toEqual([2, ['s2']]);
    expect(after.sleepiness).toBeCloseTo((2 * 100) / BASE.sleep.skips);
  });

  it('Rage bait: a bad post among them doesn\'t count, and too sleepy to skip, you still scroll past without liking', () => {
    const { n, ctx } = play(['ragebait', 'clickbait', 'pets', 'food']);
    expect([n.posts[n.index].id, n.noLikes]).toEqual(['s3', BASE.badPosts.rageBaitPosts - 1]);
    const on = nextPost(ctx, { ...n, sleepiness: 100 });
    expect([on.index, ids(on), on.noLikes]).toEqual([n.index + 1, [], BASE.badPosts.rageBaitPosts - 2]);
  });

  it('Rage bait: a post you bring back from your saves can\'t be liked either, and counts', () => {
    const { n, ctx } = play(['pets', 'ragebait', 'food'], 'S');
    const back = putBack(ctx, n, 0);
    expect(canLike(back)).toBe(false);
    const on = nextPost(ctx, back);
    expect([on.posts[on.index].id, on.noLikes]).toEqual(['s2', BASE.badPosts.rageBaitPosts - 1]);
  });
});

describe('saves', () => {
  it('so many a night in all: bringing one back doesn\'t give the save back', () => {
    const { n: one, ctx } = play(['pets', 'food'], 'S');
    const all = BASE.start.saves;
    expect(savesLeft(ctx, one)).toBe(all - 1);
    // (all but one used)
    const n = { ...one, savesUsed: all - 1 };
    const back = nextPost(ctx, likeCurrent(putBack(ctx, n, 0), ctx));
    expect([back.saved, savesLeft(ctx, back), saveWhy(ctx, back)]).toEqual([[], 1, null]);
    const again = nextPost(ctx, toggleSave(ctx, back));
    expect([again.saved!.length, savesLeft(ctx, again)]).toEqual([1, 0]);
    const last = nextPost(ctx, likeCurrent(putBack(ctx, again, 0), ctx));
    expect([last.saved, saveWhy(ctx, last)]).toEqual([[], 'No saves left on this target']);
  });

  it('no more than you have; a save can be taken back while it\'s on screen; bad and liked posts can\'t be saved', () => {
    const all = BASE.start.saves;
    const { n, ctx } = play(Array.from({ length: all + 1 }, () => 'pets' as const), 'S'.repeat(all));
    expect(n.saved!.map((p) => p.id)).toEqual(Array.from({ length: all }, (_, i) => `s${i}`));
    expect(saveWhy(ctx, n)).toBe('No saves left on this target');
    expect(toggleSave(ctx, n)).toBe(n);
    const one = play(['pets'], 'S');
    const undone = toggleSave(one.ctx, one.n);
    expect([undone.saved, savesLeft(one.ctx, undone)]).toEqual([[], all]);
    for (const x of [play(['ex']), play(['pets'], 'L')]) expect(saveWhy(x.ctx, x.n)).toBe('Not on this post');
  });

  it('liking a saved post on screen takes it out of the saves', () => {
    const { n, ctx } = play(['pets'], 'S');
    const liked = likeCurrent(n, ctx);
    expect(liked.saved).toEqual([]);
    expect(ids(liked)).toEqual(['s0']);
  });

  it('putting one back: it\'s on screen, and the post you were looking at comes right after it, not counted twice', () => {
    const { n, ctx } = play(['pets', 'food'], 'S');
    const back = putBack(ctx, n, 0);
    expect(back.posts[back.index].id).toBe('s0');
    expect(back.posts[back.index + 1].id).toBe('s1');
    expect([back.index, back.seenCount, back.saved]).toEqual([n.index, n.seenCount, []]);
    expect(canLike(back)).toBe(true);
    const next = nextPost(ctx, likeCurrent(back, ctx));
    expect([next.posts[next.index].id, next.seenCount]).toEqual(['s1', n.seenCount]);
  });

  it.each([['liked', 'food', 'SL'], ['bad', 'ad', 'S']] as const)('a %s post on screen comes after it too, and does nothing again', (_, kind, keys) => {
    const { n, ctx } = play(['pets', kind], keys);
    const back = putBack(ctx, n, 0);
    expect([back.index, back.posts[back.index].id, back.posts[back.index + 1].id]).toEqual([n.index, 's0', 's1']);
    const next = nextPost(ctx, likeCurrent(back, ctx));
    expect([next.posts[next.index].id, next.seenCount, next.pot?.posts.length]).toEqual(['s1', n.seenCount, (n.pot?.posts.length ?? 0) + 1]);
    expect(nextPost(ctx, next).skipped).toBe(next.skipped);
  });

  it('one you\'ve just saved stays behind: it\'s in your saves, it doesn\'t come twice', () => {
    const { n, ctx } = play(['pets', 'food'], 'S');
    const both = toggleSave(ctx, n);
    expect(both.saved!.map((p) => p.id)).toEqual(['s0', 's1']);
    const back = putBack(ctx, both, 0);
    expect([back.posts[back.index].id, back.saved!.map((p) => p.id)]).toEqual(['s0', ['s1']]);
    expect(back.posts.slice(back.index).some((p) => p.id === 's1')).toBe(false);
    const again = putBack(ctx, nextPost(ctx, likeCurrent(back, ctx)), 0);
    expect(again.posts.slice(again.index).filter((p) => p.id === 's1')).toHaveLength(1);
  });

  it('the feed deals the same posts after a put back, one place later', () => {
    const save = makeSave();
    const ctx = ctxFromSave(save);
    const deal = (n: NightState, k: number) => {
      const out: string[] = [];
      for (let i = 0; i < k; i++) out.push((n = nextPost(ctx, { ...n, sleepiness: 0 })).posts[n.index].id);
      return out;
    };
    const start = { ...startNight(save, 5, ctx), target: 1e6 };
    let n = start;
    while (saveWhy(ctx, n)) n = nextPost(ctx, n);
    n = nextPost(ctx, toggleSave(ctx, n));
    // (what was on screen, then on as without the save)
    const plain = [n.posts[n.index].id, ...deal({ ...n, saved: [] }, 70)];
    const back = putBack(ctx, n, 0);
    expect(deal(back, 71)).toEqual(plain);
    expect(back.posts.every((p, i) => p.index === i)).toBe(true);
  });

  it('an object used on a saved post on screen stays on it when it comes back', () => {
    const { n, ctx } = play(['pets', 'food'], 'S.');
    const on = putBack(ctx, n, 0);
    const viral = nextPost(ctx, toggleSave(ctx, applyObject(ctx, on, 'make.viral')));
    expect(viral.saved![0].rarity).toBe('viral');
    const again = putBack(ctx, viral, 0);
    expect(again.posts[again.index].rarity).toBe('viral');
  });
});

describe('bad posts: 4 kinds × 2', () => {
  it('the deck\'s 8 ads are 2 of each kind', () => {
    const kinds = Array.from({ length: BASE.deck.ads }, (_, i) => badOf({ id: `ads-${i}`, type: 'ads' })!);
    for (const k of BAD) expect(kinds.filter((x) => x === k)).toHaveLength(2);
    expect(badOf({ id: 'pets-0', type: 'pets' })).toBeUndefined();
  });

  it('an Ad takes a place in the hand; in the last place, the hand scores with it', () => {
    expect(ids(play(['pets', 'ad'], 'L').n)).toEqual(['s0', 's1']);
    expect(play(['pets', 'pets', 'pets', 'pets', 'ad'], 'LLLL').n.hands![0]).toMatchObject({ id: 'four', total: (25 + 20) * 6 });
  });

  it('Your ex takes a random liked post out of your hand; its place is open again', () => {
    const took = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const { n } = play(['pets', 'food', 'travel', 'ex'], 'LLL', { seed });
      expect(ids(n)).toHaveLength(2);
      took.add(['s0', 's1', 's2'].find((x) => !ids(n).includes(x))!);
    }
    expect([...took].sort()).toEqual(['s0', 's1', 's2']);
  });

  it('the place your ex empties stays empty: the next post goes into the first one from the left', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { n } = play(['pets', 'food', 'travel', 'ex', 'fitness', 'pets'], 'LLL', { seed });
      const at = ['s0', 's1', 's2'].findIndex((x) => !ids(n).includes(x));
      expect(n.pot!.gaps).toEqual([at]);
      const on = play(['pets', 'food', 'travel', 'ex', 'fitness', 'pets'], 'LLL.LL', { seed }).n;
      expect(ids(on)).toEqual([...['s0', 's1', 's2'].map((x, i) => (i === at ? 's4' : x)), 's5']);
      expect(on.pot!.gaps).toBeUndefined();
    }
    // two of them, an Ad into the first
    const two = play(['pets', 'food', 'travel', 'ex', 'ex', 'ad'], 'LLL').n;
    expect(two.pot!.posts.findIndex((p) => p.dead)).toBeLessThanOrEqual(1);
    expect(two.pot!.gaps).toHaveLength(1);
  });

  it('Your ex never takes an Ad, and does nothing to a hand without liked posts', () => {
    expect(ids(play(['ad', 'pets', 'ex'], '.L').n)).toEqual(['s0']);
    expect(ids(play(['ad', 'ex']).n)).toEqual(['s0']);
    expect(ids(play(['ex']).n)).toEqual([]);
  });

  it('Clickbait throws half of your saves back into the next posts, rounded up, at random', () => {
    for (const [have, left] of [[1, 0], [2, 1], [3, 1], [4, 2], [5, 2]]) {
      const { n } = play([...Array<Step>(have).fill('pets'), 'clickbait'], 'S'.repeat(have));
      expect(n.saved).toHaveLength(left);
    }
    const kept = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) kept.add(play(['pets', 'food', 'clickbait'], 'SS', { seed }).n.saved![0].id);
    expect([...kept].sort()).toEqual(['s0', 's1']);
    const { n, ctx } = play(['pets', 'food', 'travel', 'clickbait'], 'SSS');
    const at = ['s0', 's1', 's2'].filter((id) => n.saved![0].id !== id).map((id) => n.posts.findIndex((p, i) => i > n.index && p.id === id));
    expect(at).toHaveLength(2);
    for (const i of at) expect(i).toBeGreaterThan(n.index);
    for (const i of at) expect(i).toBeLessThanOrEqual(n.index + BASE.badPosts.clickbaitSpread + 1);
    expect(n.posts.every((p, i) => p.index === i)).toBe(true);
    expect(nextPost(ctx, n).index).toBe(n.index + 1);
  });
});
