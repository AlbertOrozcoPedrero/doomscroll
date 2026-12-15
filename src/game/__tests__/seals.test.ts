/**
 * Seals (Balatro style): one hashtag per post.
 *   #relatable (Red)  Seen counts twice · #motivation (Gold) a like banks clout for the shop · #duet two posts in a hand
 */
import { BASE } from '../balance';
import { SEAL_IDS, SEALS, startingDeck } from '../deck';
import { applyResult, ctxFromSave, finishNight, likeCurrent, nextPost, startNight, upcomingPosts } from '../engine';
import { makeNight, makeSave, postOf } from '../../../test/fixtures';

describe('seals', () => {
  it('the seals', () => {
    expect(SEAL_IDS).toEqual(['relatable', 'motivation', 'duet']);
  });

  it('a dealt post shows its seal as its tag', () => {
    const save = makeSave({ deck: startingDeck(1).map((c) => (c.type === 'ads' ? c : { ...c, seal: 'relatable' as const })) });
    const ctx = ctxFromSave(save);
    const night = startNight(save, 3, ctx);
    for (const p of [night.posts[0], ...upcomingPosts(ctx, night, 20)].filter((q) => q.card && q.type !== 'ads')) {
      expect(p.seal).toBe('relatable');
      expect(p.tags).toEqual(['relatable']);
    }
  });
});

/** See `next` right after a food post */
function see(next: Parameters<typeof postOf>[0]) {
  const save = makeSave();
  const ctx = ctxFromSave(save);
  const night = makeNight(save, { current: postOf({ id: 'cur', type: 'food' }), next: postOf(next), streak: { type: 'food', count: 1 } });
  return { ctx, save, night: nextPost(ctx, night) };
}

describe('seal effects', () => {
  it('#relatable: its Seen counts twice (not its Like)', () => {
    const { night } = see({ id: 'p', type: 'pets', seal: 'relatable', viewReward: 4, likeReward: 6 });
    expect(night.posts[night.index].viewReward).toBe(8);
    expect(night.posts[night.index].likeReward).toBe(6);
  });

  it('#motivation: a like banks clout for the shop, not toward tonight', () => {
    const { ctx, save, night } = see({ id: 'p', type: 'pets', seal: 'motivation', viewReward: 4, likeReward: 6 });
    const liked = likeCurrent(night, ctx);
    expect(liked.sealBank).toBe(BASE.seals.motivationBank);
    expect(liked.earned - night.earned).toBe(0); // (a Like pays only inside a hand)
    const r = finishNight(ctx, { ...liked, ended: 'asleep' });
    expect(r.sealBank).toBe(BASE.seals.motivationBank);
    expect(applyResult(save, { ...r, passed: true }).lastPayout?.seals).toBe(BASE.seals.motivationBank);
  });

  it('#duet: counts as two posts in a Seen hand (hands.test.ts plays it out)', () => {
    expect(SEALS.duet.handTimes).toBe(2);
  });
});
