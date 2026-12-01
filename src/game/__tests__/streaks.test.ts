/**
 * Streaks, two of them, each +1 Mult per post in a row (2 in a row ×2, 3 ×3…), at most +5:
 *   Seen streak  posts of the same category seen in a row, on Seen; another category or an ad resets it;
 *                app promos / playable ads are skipped over
 *   Like streak  posts of the same category liked in a row, on Like; liking another category resets it,
 *                scrolling past without a like doesn't
 * Switched off since Seen hands (balance.streak.on = false): these tests switch them on (the code stays).
 */
import { BASE } from '../balance';
import { ctxFromSave, likeCurrent, nextPost } from '../engine';
import { NightState, Post, TypeId } from '../types';
import { makeNight, makeSave, postOf } from '../../../test/fixtures';

/** See `types` one after another (each worth 4 Seen / 6 Like), starting after a post of `start` */
function run(types: TypeId[], start: TypeId = 'food', o: Partial<Post> = {}, like: (k: number) => boolean = () => false) {
  const save = makeSave();
  // streaks are switched off (balance.streak.on); these tests switch them back on: the code stays
  const base = ctxFromSave(save);
  const ctx = { ...base, b: { ...base.b, streak: { ...base.b.streak, on: true } } };
  let n: NightState = makeNight(save, { current: postOf({ id: 'cur', type: start }), streak: { type: start, count: 1 } });
  const seen: Post[] = [];
  types.forEach((t, k) => {
    const posts = n.posts.slice();
    posts[n.index + 1] = postOf({ id: `s${k}`, type: t, index: n.index + 1, viewReward: t === 'ads' ? -3 : 4, likeReward: t === 'ads' ? 0 : 6, ...o });
    n = nextPost(ctx, { ...n, posts, sleepiness: 0, likesLeft: 99 });
    if (like(k)) n = likeCurrent(n, ctx);
    seen.push(n.posts[n.index]);
  });
  return { n, seen };
}

describe('streaks', () => {
  it('numbers: +1 Mult per post in a row, at most +5', () => {
    expect(BASE.streak).toEqual({ on: false, seen: { perPost: 1, maxMult: 5 }, like: { perPost: 1, maxMult: 5 } });
  });

  it('off (the feature flag): no streak Mult and no streak on the post', () => {
    const save = makeSave();
    const ctx = ctxFromSave(save);
    let n: NightState = makeNight(save, { current: postOf({ id: 'cur', type: 'food' }), streak: { type: 'food', count: 1 } });
    const posts = n.posts.slice();
    posts[n.index + 1] = postOf({ id: 'x', type: 'food', index: n.index + 1, viewReward: 4, likeReward: 6 });
    n = nextPost(ctx, { ...n, posts, sleepiness: 0 });
    expect(n.posts[n.index].viewReward).toBe(4);
    expect(n.posts[n.index].streak).toBeUndefined();
  });

  it('Seen streak: 2 in a row ×2, 3 in a row ×3, on Seen only', () => {
    const { seen } = run(['pets', 'pets', 'pets']);
    expect(seen.map((p) => p.viewReward)).toEqual([4, 8, 12]);
    expect(seen.map((p) => p.likeReward)).toEqual([6, 6, 6]);
    expect(seen.map((p) => p.streak)).toEqual([undefined, 2, 3]);
  });

  it('caps at +5 Mult', () => {
    const { seen } = run(Array(9).fill('travel'));
    expect(seen[seen.length - 1].viewReward).toBe(4 * 6);
  });

  it('carries on from the post before (food, then food)', () => {
    const { seen } = run(['food']);
    expect(seen[0].viewReward).toBe(8);
  });

  it('another category or an ad resets it', () => {
    const { seen } = run(['pets', 'pets', 'fitness', 'pets', 'ads', 'pets']);
    expect(seen.map((p) => p.viewReward)).toEqual([4, 8, 4, 4, -3, 4]);
  });

  it('Seen streak adds to Trending\'s +Mult (one +Mult pool), before combos', () => {
    const { seen } = run(['pets', 'pets'], 'food', { rarity: 'trending' });
    expect(seen[1].viewReward).toBe(4 * (1 + 2 + 1));
    expect(seen[1].likeReward).toBe(6 * (1 + 2));
  });

  it('Like streak: liking 3 Pets in a row: ×1, ×2, ×3 on Like (not on Seen beyond the Seen streak)', () => {
    const { seen, n } = run(['pets', 'fitness', 'pets', 'food', 'pets'], 'travel', {}, () => true);
    // likes in order: pets, fitness, pets, food, pets: each new category resets it
    expect(seen.map((p) => p.likeReward)).toEqual([6, 6, 6, 6, 6]);
    expect(n.likeStreak).toEqual({ type: 'pets', count: 1 });
    const r = run(['pets', 'pets', 'pets'], 'travel', {}, () => true);
    expect(r.seen.map((p) => p.likeReward)).toEqual([6, 12, 18]);
    expect(r.seen.map((p) => p.likeStreak)).toEqual([undefined, 2, 3]);
    expect(r.n.likeStreak).toEqual({ type: 'pets', count: 3 });
  });

  it('Like streak: posts you scroll past without a like don\'t break it', () => {
    const { seen } = run(['pets', 'food', 'travel', 'pets'], 'fitness', {}, (k) => k === 0 || k === 3);
    expect(seen[3].likeReward).toBe(12);
    expect(seen[3].likeStreak).toBe(2);
  });

  it('Like streak and Trending share the +Mult pool', () => {
    const { seen } = run(['pets', 'fitness', 'pets'], 'travel', { rarity: 'trending' }, (k) => k !== 1);
    expect(seen[2].likeReward).toBe(6 * (1 + 2 + 1));
  });

  it('the night remembers the streak', () => {
    const { n } = run(['fitness', 'fitness']);
    expect(n.streak).toEqual({ type: 'fitness', count: 2 });
  });
});
