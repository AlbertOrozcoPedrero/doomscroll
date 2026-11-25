/**
 * Streaks: each post of the same category seen in a row adds +1 Mult (2 in a row ×2, 3 in a row ×3…),
 * at most +5. Another category or an ad resets it; app promos / playable ads are skipped over.
 * (Written with the deck redesign; not run yet: a test cleanup comes later.)
 */
import { BASE } from '../balance';
import { ctxFromSave, nextPost } from '../engine';
import { NightState, Post, TypeId } from '../types';
import { makeNight, makeSave, postOf } from '../../../test/fixtures';

/** See `types` one after another (each worth 4 Seen / 6 Like), starting after a post of `start` */
function run(types: TypeId[], start: TypeId = 'food', o: Partial<Post> = {}) {
  const save = makeSave();
  const ctx = ctxFromSave(save);
  let n: NightState = makeNight(save, { current: postOf({ id: 'cur', type: start }), streak: { type: start, count: 1 } });
  const seen: Post[] = [];
  types.forEach((t, k) => {
    const posts = n.posts.slice();
    posts[n.index + 1] = postOf({ id: `s${k}`, type: t, index: n.index + 1, viewReward: t === 'ads' ? -3 : 4, likeReward: t === 'ads' ? 0 : 6, ...o });
    n = nextPost(ctx, { ...n, posts, sleepiness: 0, battery: n.batteryMax });
    seen.push(n.posts[n.index]);
  });
  return { n, seen };
}

describe('streaks', () => {
  it('numbers: +1 Mult per post in a row, at most +5', () => {
    expect(BASE.streak).toEqual({ perPost: 1, maxMult: 5 });
  });

  it('2 in a row ×2, 3 in a row ×3 (Seen and Like)', () => {
    const { seen } = run(['pets', 'pets', 'pets']);
    expect(seen.map((p) => p.viewReward)).toEqual([4, 8, 12]);
    expect(seen.map((p) => p.likeReward)).toEqual([6, 12, 18]);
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

  it('adds to Trending\'s +Mult (one +Mult pool), before combos', () => {
    const { seen } = run(['pets', 'pets'], 'food', { rarity: 'trending' });
    expect(seen[1].viewReward).toBe(4 * (1 + 2 + 1));
  });

  it('the night remembers the streak', () => {
    const { n } = run(['fitness', 'fitness']);
    expect(n.streak).toEqual({ type: 'fitness', count: 2 });
  });
});
