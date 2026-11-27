/** Using items in the shop: grants (friends / upgrades) and packs work between nights; the rest only at night. */
import { buyAndUseOffer, buyUseBlock, ensureShop, shopUseBlock, useItemInShop } from '../shop';
import { runBalance } from '../locations';
import { SaveData } from '../types';
import { makeSave } from '../../../test/fixtures';

const shopSave = (o: Partial<SaveData> = {}) => ensureShop(makeSave({ day: 2, clout: 50, ...o }));

describe('which items work in the shop', () => {
  it('friend / upgrade grants and packs: yes; sleep, likes, dopamine, reveal: only at night; feed items: on a pack\'s posts', () => {
    const s = shopSave();
    expect(shopUseBlock(s, 'friendrequest')).toBeNull();
    expect(shopUseBlock(s, 'upgradetoken')).toBeNull();
    expect(shopUseBlock(s, 'mysterypack')).toBeNull();
    for (const k of ['espresso', 'likecoupon', 'dopaminehit']) expect(shopUseBlock(s, k)).toBe('Only at night');
    expect(shopUseBlock(s, 'glowup')).toBe('Use it on posts in a pack');
  });

  it('a friend grant needs room; a pack item waits for the open pack to close', () => {
    const slots = runBalance(makeSave()).friends.slots;
    const full = shopSave({ friends: ['food-see', 'fitness-see', 'pets-see', 'travel-see', 'plug', 'snoop', 'insider', 'oracle'].slice(0, slots) });
    expect(shopUseBlock(full, 'friendrequest')).toBe('No room: sell a friend');
    const s = shopSave({ items: ['mysterypack'] });
    const opened = useItemInShop(s, 0).save;
    expect(shopUseBlock(opened, 'mysterypack')).toBe('Finish the open pack');
  });
});

describe('using a bag item in the shop', () => {
  it('a friend request: a new friend, the item is used up', () => {
    const s = shopSave({ items: ['espresso', 'friendrequest'] });
    const r = useItemInShop(s, 1);
    expect(r.save.friends.length).toBe(s.friends.length + 1);
    expect(r.save.items).toEqual(['espresso']);
    expect(r.got).toHaveLength(1);
  });

  it('an upgrade token: an account upgrade level', () => {
    const s = shopSave({ items: ['upgradetoken'] });
    const r = useItemInShop(s, 0);
    const lv = (x: SaveData) => Object.values(x.upgrades).reduce((a, v) => a + v, 0);
    expect(lv(r.save)).toBe(lv(s) + 1);
    expect(r.save.items).toEqual([]);
  });

  it('a mystery pack: a random pack opens now', () => {
    const s = shopSave({ items: ['mysterypack'] });
    const r = useItemInShop(s, 0);
    expect(r.save.openPack?.choices.length).toBeGreaterThan(0);
    expect(r.save.items).toEqual([]);
  });

  it('a night item does nothing here', () => {
    const s = shopSave({ items: ['espresso'] });
    expect(useItemInShop(s, 0).save).toBe(s);
  });
});

describe('buy and use (an item offer, never in the bag)', () => {
  const withOffer = (key: string, o: Partial<SaveData> = {}) => {
    const s = shopSave(o);
    return { ...s, shop: { ...s.shop!, offers: [{ id: 'o1', kind: 'items' as const, key, sold: false }] } };
  };
  it('pays, marks it sold and uses it, even with a full bag', () => {
    const s = withOffer('upgradetoken', { items: ['espresso', 'likecoupon', 'dopaminehit'] });
    expect(buyUseBlock(s, 'o1')).toBeNull();
    const r = buyAndUseOffer(s, 'o1');
    expect(r.save.clout).toBeLessThan(s.clout);
    expect(r.save.shop!.offers[0].sold).toBe(true);
    expect(r.save.items).toEqual(s.items);
    expect(r.got).toHaveLength(1);
  });
  it('says why not: night items, no clout', () => {
    expect(buyUseBlock(withOffer('espresso'), 'o1')).toBe('Only works at night');
    expect(buyUseBlock(withOffer('upgradetoken', { clout: 0 }), 'o1')).toBe('Not enough clout');
    expect(buyAndUseOffer(withOffer('espresso'), 'o1').got).toEqual([]);
  });
});

describe('Refresh', () => {
  const { reroll } = jest.requireActual('../shop');
  it('re-rolls the offers; the packs stay (Balatro), except on Test difficulty where they re-roll too', () => {
    const s = shopSave({ clout: 100 });
    const r = reroll(s);
    expect(r.shop!.packs).toEqual(s.shop!.packs);
    const t = shopSave({ clout: 100, difficulty: 'test' });
    let changed = false;
    let cur = t;
    for (let i = 0; i < 4 && !changed; i++) {
      const next = reroll(cur);
      changed = next.shop!.packs.map((p: { packId: string }) => p.packId).join() !== cur.shop!.packs.map((p) => p.packId).join() || next.shop!.packs[0].id !== cur.shop!.packs[0].id;
      cur = next;
    }
    expect(changed).toBe(true);
  });
});
