/**
 * Bag of 3 items, 6 friends (Balatro-like): a full bag takes no more (no pushing the oldest out).
 * (Written with the deck redesign; not run yet: a test cleanup comes later.)
 */
import { BASE } from '../balance';
import { addItem } from '../items';
import { applyAction } from '../events';
import { ctxFromSave } from '../engine';
import { offerCost } from '../shop';
import { makeNight, makeSave } from '../../../test/fixtures';

describe('bag and friend slots', () => {
  it('3 items, 6 friends', () => {
    expect(BASE.items.slots).toBe(3);
    expect(BASE.friends.slots).toBe(6);
  });

  it('a full bag takes no more items (save and night)', () => {
    const full = makeSave({ items: ['espresso', 'likecoupon', 'peek'] });
    expect(addItem(full, 'dopaminehit').items).toEqual(['espresso', 'likecoupon', 'peek']);
    expect(addItem(makeSave({ items: ['espresso'] }), 'peek').items).toEqual(['espresso', 'peek']);
    const ctx = ctxFromSave(full);
    const night = makeNight(full, { items: ['espresso', 'likecoupon', 'peek'] });
    expect(applyAction(ctx, night, { kind: 'item', key: 'dopaminehit' }, 'test').items).toEqual(['espresso', 'likecoupon', 'peek']);
  });

  it('item offers say Full when the bag is full', () => {
    const full = makeSave({ items: ['espresso', 'likecoupon', 'peek'] });
    expect(offerCost(full, { id: 'o', kind: 'items', key: 'dopaminehit', sold: false })).toBeNull();
    expect(offerCost(makeSave({ items: [] }), { id: 'o', kind: 'items', key: 'dopaminehit', sold: false })).not.toBeNull();
  });
});
