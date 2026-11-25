/**
 * Selling from the friends / items bar (drag onto SELL), Balatro style: items for half their price, friends
 * for their unfriend value; also while a feed item's pick is open (to make room), but not the item being used.
 * (Written with the deck redesign; not run yet: a test cleanup comes later.)
 */
import { makeNightStore, makeSave } from '../../../test/fixtures';
import { itemSellValue, unfriendValue } from '../../game/shop';

describe('sell from the bar', () => {
  it('an item sells for half its price (at least 1 clout) and leaves the bag', () => {
    const save = makeSave({ clout: 0 });
    const st = makeNightStore(save, { items: ['espresso', 'goviral'] });
    const v = itemSellValue(save, 'goviral');
    expect(v).toBe(4); // legend items cost 8: half is 4
    st.getState().sellItem(1);
    expect(st.getState().night.items).toEqual(['espresso']);
    expect(st.getState().save.clout).toBe(v);
    expect(itemSellValue(save, 'espresso')).toBe(1);
  });

  it('a friend sells for their unfriend value', () => {
    const save = makeSave({ clout: 0, friends: ['pets-see', 'dad'] });
    const st = makeNightStore(save);
    st.getState().sellFriend('dad');
    expect(st.getState().save.friends).toEqual(['pets-see']);
    expect(st.getState().save.clout).toBe(unfriendValue(save, 'dad'));
  });

  it('while a feed item\'s pick is open: other items and friends can be sold, not the item being used; using is off', () => {
    const save = makeSave({ clout: 0, friends: ['pets-see'] });
    const st = makeNightStore(save, { items: ['espresso', 'glowup'] }, { overlay: 'items' });
    st.getState().useItem(1);
    expect(st.getState().overlay).toBe('deckPick');
    st.getState().sellItem(1); // the Glow Up being used: no
    expect(st.getState().night.items).toEqual(['espresso', 'glowup']);
    st.getState().sellItem(0); // the Espresso: yes, and the pick now points at index 0
    expect(st.getState().night.items).toEqual(['glowup']);
    expect(st.getState().deckPick!.index).toBe(0);
    st.getState().sellFriend('pets-see');
    expect(st.getState().save.friends).toEqual([]);
    st.getState().useItemFromBar(0); // no using while the pick is open
    expect(st.getState().overlay).toBe('deckPick');
    st.getState().toggleDeckPick(st.getState().deckPick!.choices[0]);
    st.getState().confirmDeckPick();
    expect(st.getState().night.items).toEqual([]);
  });
});
