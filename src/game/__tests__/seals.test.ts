/**
 * Seals (Balatro style): one hashtag per post.
 *   #relatable (Red)  scores twice in its hand · #motivation (Gold) clout when it scores in a hand · #duet (Purple) scrolling past it gives an object
 * (hands.test.ts plays them out in a hand)
 */
import { BASE } from '../balance';
import { SEAL_IDS, SEALS, startingDeck } from '../deck';
import { applyResult, ctxFromSave, finishNight, nextPost, paySeals, startNight, upcomingPosts } from '../engine';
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
  it('a hashtag leaves the post\'s own Seen and Like alone (it works in its hand)', () => {
    for (const seal of SEAL_IDS) {
      const { night } = see({ id: 'p', type: 'pets', seal, viewReward: 4, likeReward: 1 });
      expect(night.posts[night.index]).toMatchObject({ viewReward: 4, likeReward: 1 });
    }
  });

  it('#relatable scores twice; #motivation pays clout (hands.test.ts plays them out)', () => {
    expect(SEALS.relatable.scores).toBe(2);
    expect(SEALS.motivation.handClout?.(BASE)).toBe(1);
  });

  it('#motivation\'s clout is yours as its hand scores, once, and counts for the night\'s interest', () => {
    const { ctx, save, night } = see({ id: 'p', type: 'pets', seal: 'motivation', viewReward: 4, likeReward: 1 });
    const r = finishNight(ctx, { ...night, sealBank: 3, ended: 'asleep' });
    expect(r.sealBank).toBe(3);
    const held = { ...save, clout: 3 };
    const paid = paySeals(held, { sealBank: 2 });
    expect(paid.clout).toBe(5);
    expect(paySeals(paid, { sealBank: 2 })).toBe(paid);
    // (the app closed and the night played again: only what's more than before)
    expect(paySeals(paid, { sealBank: 1 })).toBe(paid);
    expect(paySeals(paid, { sealBank: 3 }).clout).toBe(6);
    // at the end there's nothing left to pay; not paid yet (the simulator's shortcuts): the same clout
    const after = [paySeals(paid, r), held].map((s) => applyResult(s, { ...r, passed: true }));
    expect(after[0].clout).toBe(after[1].clout);
    expect(after[0].lastPayout).toMatchObject({ interest: 1 });
    expect(after[0].clout).toBe(6 + after[0].lastPayout!.total);
  });

  it('#duet: scrolling past it gives an object (hands.test.ts plays it out)', () => {
    expect(SEALS.duet.skipObject).toBe(true);
  });
});
