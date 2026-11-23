/** Tune In items: the next post is that category (they stack forward); Trend offers are retired from the shop. */
import { makeNight, makeSave } from '../../../test/fixtures';
import { getBalance } from '../balance';
import { ctxFromSave, nextPost, upcomingPosts, useItem } from '../engine';
import { allItemKeys, GOOD_TYPES, itemInfo, itemWeight } from '../items';
import { generateShop } from '../shop';

const B = getBalance('normal');

describe('Tune In', () => {
  it('one uncommon Tune In per good category', () => {
    const keys = allItemKeys().filter((k) => itemInfo(k).family === 'feed');
    expect(keys.sort()).toEqual(GOOD_TYPES.map((t) => `tunein-${t}`).sort());
    for (const k of keys) {
      expect(itemInfo(k).rarity).toBe('uncommon');
      expect(itemWeight(k, B)).toBeCloseTo(B.items.rarityWeights.uncommon * B.items.tuneInWeight);
    }
    expect(itemInfo('tunein-pets').name).toBe('Tune In: Pets');
  });

  it('the next post becomes that category, and a second one tunes the post after it', () => {
    const s = makeSave({ friends: [] });
    const ctx = ctxFromSave(s);
    for (const t of GOOD_TYPES) {
      let n = makeNight(s, { items: [`tunein-${t}`, `tunein-${t}`], battery: 100, sleepiness: 0 });
      n = useItem(ctx, n, 0);
      expect(n.items).toHaveLength(1);
      expect(n.posts[n.index + 1].type).toBe(t);
      n = useItem(ctx, n, 0);
      expect(upcomingPosts(ctx, n, 2).map((p) => p.type)).toEqual([t, t]);
      n = nextPost(ctx, n);
      expect(n.posts[n.index].type).toBe(t);
      n = nextPost(ctx, n);
      expect(n.posts[n.index].type).toBe(t);
    }
  });

  it('Trend offers never show up in the shop', () => {
    expect(B.shop.offerKindWeights.feed).toBe(0);
    for (let day = 1; day <= 40; day++) {
      const shop = generateShop(makeSave({ day, seed: day * 7 }));
      expect(shop.offers.some((o) => o.kind === 'feed')).toBe(false);
    }
  });
});
