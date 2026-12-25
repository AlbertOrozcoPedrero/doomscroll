/**
 * Rarities (Balatro's editions) work on the hand their post scores in (hands.test.ts has the hand maths):
 * Hyped +10 chips, Trending +2 Mult, Viral ×2 Mult. The post's own Seen / Like don't change.
 */
import { BASE } from '../balance';
import { rarityBonus } from '../deck';
import { ctxFromSave, likeCurrent, nextPost } from '../engine';
import { applyAction } from '../events';
import { Post } from '../types';
import { makeNight, makeSave, postOf } from '../../../test/fixtures';

const ed = BASE.editions;
/** See `next` right after a food post (so no streak), with these night overrides */
function see(next: Post, o: Parameters<typeof makeNight>[1] = {}) {
  const save = makeSave();
  const ctx = ctxFromSave(save);
  const night = makeNight(save, { current: postOf({ id: 'cur', type: 'food' }), next, streak: { type: 'food', count: 1 }, ...o });
  return nextPost(ctx, night);
}

describe('rarities', () => {
  it('numbers: +15 dopamine, +3 Rush, ×2 Rush', () => {
    expect(ed).toEqual({ hypedChips: 15, trendingMult: 3, viralXMult: 2 });
    expect(['rare', 'trending', 'viral'].map((r) => rarityBonus(r as Post['rarity'], BASE))).toEqual(['+15 dopamine', '+3 Rush', '×2 Rush']);
  });

  it('they leave the post\'s own Seen and Like alone: they go into the hand with it', () => {
    for (const rarity of ['common', 'rare', 'trending', 'viral'] as const) {
      const n = see(postOf({ id: 'p', type: 'pets', rarity, viewReward: 4, likeReward: 1 }));
      expect(n.posts[n.index]).toMatchObject({ viewReward: 4, likeReward: 1 });
      expect(likeCurrent(n, ctxFromSave(makeSave())).pot?.posts.at(-1)).toMatchObject({ id: 'p', seen: 4, ...(rarity !== 'common' ? { rarity } : {}) });
    }
  });

  it('a post that goes rarer on screen (an event) gets it in your hand too', () => {
    const save = makeSave();
    const ctx = ctxFromSave(save);
    const n0 = likeCurrent(see(postOf({ id: 'p', type: 'pets', rarity: 'rare', viewReward: 4, likeReward: 1 })), ctx);
    const n = applyAction(ctx, n0, { kind: 'postRarity', rarity: 'viral' }, 'test');
    expect(n.posts[n.index].rarity).toBe('viral');
    expect(n.posts[n.index].viewReward).toBe(4);
    expect(n.pot?.posts.at(-1)?.rarity).toBe('viral');
  });
});
