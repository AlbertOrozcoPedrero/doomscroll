/**
 * Editions (Balatro style) on 🧠 = Points × Mult: Rare (Foil) +8 Points, Trending (Holographic) +2 Mult,
 * Viral (Polychrome) ×1.5 last. Only from feed items (Glow Up, Hype It, Go Viral).
 * (Written with the deck redesign; not run yet: a test cleanup comes later.)
 */
import { BASE } from '../balance';
import { ctxFromSave, nextPost } from '../engine';
import { applyAction } from '../events';
import { itemDeckChange } from '../items';
import { applyDeckChange, changes, startingDeck } from '../deck';
import { Post } from '../types';
import { combo, makeNight, makeSave, postOf } from '../../../test/fixtures';

const ed = BASE.editions;
/** See `next` right after a food post (so no streak), with these night overrides */
function see(next: Post, o: Parameters<typeof makeNight>[1] = {}) {
  const save = makeSave();
  const ctx = ctxFromSave(save);
  const night = makeNight(save, { current: postOf({ id: 'cur', type: 'food' }), next, streak: { type: 'food', count: 1 }, ...o });
  const n = nextPost(ctx, night);
  return n.posts[n.index];
}

describe('editions', () => {
  it('numbers: +8 Points, +2 Mult, ×1.5', () => {
    expect(ed).toEqual({ rarePoints: 8, trendingMult: 2, viralXMult: 1.5 });
  });

  it('common: Points as they are', () => {
    const p = see(postOf({ id: 'p', type: 'pets', viewReward: 4, likeReward: 6 }));
    expect(p.viewReward).toBe(4);
    expect(p.likeReward).toBe(6);
  });

  it('Rare adds Points to Seen and Like', () => {
    const p = see(postOf({ id: 'p', type: 'pets', rarity: 'rare', viewReward: 4, likeReward: 6 }));
    expect(p.viewReward).toBe(12);
    expect(p.likeReward).toBe(14);
    expect(p.ownView).toBe(12);
  });

  it('Trending adds Mult: ×3 with nothing else', () => {
    const p = see(postOf({ id: 'p', type: 'pets', rarity: 'trending', viewReward: 4, likeReward: 6 }));
    expect(p.viewReward).toBe(12);
    expect(p.likeReward).toBe(18);
  });

  it('Viral multiplies last: ×1.5 on top of a combo', () => {
    const plain = see(postOf({ id: 'p', type: 'pets', rarity: 'viral', viewReward: 4, likeReward: 6 }));
    expect(plain.viewReward).toBe(6);
    const withCombo = see(postOf({ id: 'p', type: 'pets', rarity: 'viral', viewReward: 4, likeReward: 6 }), { activeCombos: [combo({ kind: 'type', id: 'pets' }, 1, { mult: 2 })] });
    expect(withCombo.viewReward).toBe(12); // 4 × 2 (combo) × 1.5 (viral, last)
    expect(withCombo.viewSteps[withCombo.viewSteps.length - 1].source).toContain('Viral');
  });

  it('ads never get an edition', () => {
    const p = see(postOf({ id: 'ad', type: 'ads', rarity: 'viral', viewReward: -3, likeReward: 0 }));
    expect(p.viewReward).toBe(-3);
  });

  it('Glow Guru-style upgrade on a post on screen adds the new edition on top', () => {
    const save = makeSave();
    const ctx = ctxFromSave(save);
    const night = makeNight(save, { current: postOf({ id: 'p', type: 'pets', rarity: 'rare', viewReward: 12, likeReward: 14 }) });
    const n = applyAction(ctx, night, { kind: 'postRarity', rarity: 'viral' }, 'test');
    expect(n.posts[n.index].rarity).toBe('viral');
    expect(n.posts[n.index].viewReward).toBe(18);
  });
});

describe('edition items', () => {
  it('Glow Up → rare, Hype It → trending, Go Viral → viral; never a downgrade', () => {
    expect(itemDeckChange('hypeit')).toEqual({ kind: 'rarity', rarity: 'trending' });
    const deck = applyDeckChange(startingDeck(1), ['pets-0'], { kind: 'rarity', rarity: 'trending' }, 1);
    const card = deck.find((c) => c.id === 'pets-0')!;
    expect(card.rarity).toBe('trending');
    expect(changes(card, { kind: 'rarity', rarity: 'rare' })).toBe(false);
    expect(changes(card, { kind: 'rarity', rarity: 'viral' })).toBe(true);
  });
});
