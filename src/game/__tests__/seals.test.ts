/**
 * Seals (Balatro style): one hashtag per post, from seal items (pick 1 of 6).
 *   #relatable (Red)  Seen counts twice · #motivation (Gold) a like banks +5 🧠 for the shop
 *   #cozy (Blue)      the night ends on it: +1 post level · #chaos (Purple) scrolled past unliked: 1 in 2, a feed item
 * (Written with the deck redesign; not run yet: a test cleanup comes later.)
 */
import { BASE } from '../balance';
import { applyDeckChange, changes, deckPicks, SEAL_IDS, SEALS, startingDeck } from '../deck';
import { applyResult, ctxFromSave, deckItemChoices, finishNight, likeCurrent, nextPost, startNight, upcomingPosts, useDeckItem } from '../engine';
import { itemDeckChange, itemInfo } from '../items';
import { migrateSave } from '../storage';
import { newSave } from '../economy';
import { rngFor } from '../rng';
import { NightState } from '../types';
import { makeNight, makeSave, postOf } from '../../../test/fixtures';

describe('seal items', () => {
  it('On Repeat, Sponsored Content, Bedtime Story, Plot Twist: pick 1 post', () => {
    expect(SEAL_IDS).toEqual(['relatable', 'motivation', 'cozy', 'chaos']);
    for (const s of SEAL_IDS) {
      const ch = itemDeckChange(SEALS[s].item)!;
      expect(ch).toEqual({ kind: 'seal', seal: s });
      expect(deckPicks(ch)).toBe(1);
      expect(itemInfo(SEALS[s].item).family).toBe('deck');
    }
    expect(itemInfo('onrepeat').name).toBe('On Repeat');
  });

  it('a seal goes on a post; a new one replaces it; ads never get one', () => {
    let deck = applyDeckChange(startingDeck(1), ['pets-0'], { kind: 'seal', seal: 'cozy' });
    expect(deck.find((c) => c.id === 'pets-0')!.seal).toBe('cozy');
    deck = applyDeckChange(deck, ['pets-0'], { kind: 'seal', seal: 'chaos' });
    expect(deck.find((c) => c.id === 'pets-0')!.seal).toBe('chaos');
    expect(changes(deck.find((c) => c.type === 'ads')!, { kind: 'seal', seal: 'cozy' })).toBe(false);
  });

  it('using one changes only 1 post even if more are picked', () => {
    const save = makeSave({ items: ['plottwist'] });
    const ctx = ctxFromSave(save);
    const night = startNight(save, 3, ctx);
    const n = useDeckItem(ctx, night, 0, deckItemChoices(ctx, night, 0));
    expect(n.deck!.filter((c) => c.seal === 'chaos')).toHaveLength(1);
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

  it('#motivation: a like banks +5 🧠 for the shop, not toward tonight', () => {
    const { ctx, save, night } = see({ id: 'p', type: 'pets', seal: 'motivation', viewReward: 4, likeReward: 6 });
    const liked = likeCurrent(night, ctx);
    expect(liked.sealBank).toBe(BASE.seals.motivationBank);
    expect(liked.earned - night.earned).toBe(6);
    const r = finishNight(ctx, { ...liked, ended: 'asleep' });
    expect(r.sealBank).toBe(5);
    expect(applyResult(save, r).dopamine).toBe(save.dopamine + (r.banked ?? 0) + 5);
  });

  it('#cozy: the night ends on it: its category +1 post level', () => {
    const { ctx, save, night } = see({ id: 'p', type: 'fitness', seal: 'cozy' });
    const r = finishNight(ctx, { ...night, ended: 'asleep', earned: 10_000 });
    const after = applyResult(save, r);
    expect(after.catSeen.fitness).toBe(save.catSeen.fitness + 1);
    expect(after.catLike.fitness).toBe(save.catLike.fitness + 1);
  });

  it('#cozy: not the post the night ended on: nothing', () => {
    const { ctx, save, night } = see({ id: 'p', type: 'fitness' });
    const after = applyResult(save, finishNight(ctx, { ...night, ended: 'asleep', earned: 10_000 }));
    expect(after.catSeen.fitness).toBe(save.catSeen.fitness);
  });

  it('#chaos: scrolled past without a like: 1 in 2 chance of a feed item, once; a like rules it out', () => {
    let got = 0;
    for (let k = 0; k < 40; k++) {
      const { ctx, night } = see({ id: `c${k}`, type: 'travel', seal: 'chaos' });
      const before = night.items.length;
      const after: NightState = nextPost(ctx, night);
      if (after.items.length > before) {
        got++;
        expect(itemInfo(after.items[after.items.length - 1]).family).toBe('deck');
      }
      const liked = nextPost(ctx, likeCurrent(night, ctx));
      expect(liked.items.length).toBe(before);
    }
    expect(got).toBeGreaterThan(5);
    expect(got).toBeLessThan(35);
    void rngFor;
  });
});

describe('saves', () => {
  it('decks from before seals: a seal tag becomes its seal, other tags are dropped', () => {
    const s = newSave(2);
    const old = { ...s, deck: s.deck.map((c, i) => ({ ...c, tags: i === 0 ? ['cute', 'cozy'] : ['floof'] })) };
    const m = migrateSave(old as never);
    expect(m.deck[0].seal).toBe('cozy');
    expect(m.deck[1].seal).toBeUndefined();
    expect((m.deck[0] as { tags?: unknown }).tags).toBeUndefined();
  });
});
