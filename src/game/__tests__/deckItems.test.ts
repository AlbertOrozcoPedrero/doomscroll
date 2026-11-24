/**
 * Deck items (tarot style): Glow Up → rare, Go Viral → viral, Rebrand: [Suit] → that category.
 * Using one shows 6 random posts of your deck (never ads); you pick up to 3.
 * (Written with the deck redesign; not run yet: a test cleanup comes later.)
 */
import { allItemKeys, itemDeckChange, itemInfo, itemWeight } from '../items';
import { SUITS } from '../deck';
import { ctxFromSave, deckItemChoices, startNight, useDeckItem, useItem } from '../engine';
import { BASE } from '../balance';
import { makeSave, makeNightStore } from '../../../test/fixtures';

describe('deck items', () => {
  it('Glow Up, Go Viral and one Rebrand per suit; no Tune In items any more', () => {
    expect(itemDeckChange('glowup')).toEqual({ kind: 'rarity', rarity: 'rare' });
    expect(itemDeckChange('goviral')).toEqual({ kind: 'rarity', rarity: 'viral' });
    for (const s of SUITS) expect(itemDeckChange(`rebrand-${s}`)).toEqual({ kind: 'type', type: s });
    expect(allItemKeys().filter((k) => k.startsWith('rebrand-'))).toHaveLength(4);
    expect(allItemKeys().some((k) => k.startsWith('tunein-'))).toBe(false);
    for (const k of ['glowup', 'goviral', ...SUITS.map((s) => `rebrand-${s}`)]) {
      expect(itemInfo(k).family).toBe('deck');
      expect(itemWeight(k)).toBeGreaterThan(0);
    }
    expect(itemInfo('rebrand-fitness').name).toBe('Rebrand: Fitness');
  });

  it('show 6 different posts of tonight\'s deck, never ads', () => {
    const save = makeSave({ items: ['glowup'] });
    const ctx = ctxFromSave(save);
    const night = startNight(save, 5, ctx);
    const ch = deckItemChoices(ctx, night, 0);
    expect(ch).toHaveLength(BASE.deck.choices);
    expect(new Set(ch).size).toBe(ch.length);
    for (const id of ch) expect(night.deck!.find((c) => c.id === id)!.type).not.toBe('ads');
    // the same again (closing the pick and opening it again)
    expect(deckItemChoices(ctx, night, 0)).toEqual(ch);
  });

  it('change up to 3 picked posts, use the item up, and only touch tonight\'s copy of the deck', () => {
    const save = makeSave({ items: ['goviral'] });
    const ctx = ctxFromSave(save);
    const night = startNight(save, 5, ctx);
    const ch = deckItemChoices(ctx, night, 0);
    const after = useDeckItem(ctx, night, 0, ch); // 6 picked: only 3 count
    expect(after.items).toEqual([]);
    expect(after.itemsUsed).toBe(1);
    expect(after.deck!.filter((c) => c.rarity === 'viral')).toHaveLength(BASE.deck.picks);
    expect(save.deck.every((c) => c.rarity === 'common')).toBe(true);
  });

  it('ignore picks that aren\'t among the choices; nothing picked = nothing used', () => {
    const save = makeSave({ items: ['glowup'] });
    const ctx = ctxFromSave(save);
    const night = startNight(save, 5, ctx);
    const ch = deckItemChoices(ctx, night, 0);
    const other = night.deck!.find((c) => c.type !== 'ads' && !ch.includes(c.id))!.id;
    expect(useDeckItem(ctx, night, 0, [other])).toBe(night);
    expect(useDeckItem(ctx, night, 0, [])).toBe(night);
  });

  it('Rebrand: the picked posts become that suit; the upcoming post is dealt from the new deck', () => {
    const save = makeSave({ items: ['rebrand-travel'] });
    const ctx = ctxFromSave(save);
    const night = startNight(save, 11, ctx);
    const ch = deckItemChoices(ctx, night, 0).filter((id) => !id.startsWith('travel-'));
    const after = useDeckItem(ctx, night, 0, ch.slice(0, 2));
    for (const id of ch.slice(0, 2)) expect(after.deck!.find((c) => c.id === id)!.type).toBe('travel');
    const next = after.posts[after.index + 1];
    if (next.card) expect(next.type).toBe(after.deck!.find((c) => c.id === next.card)!.type);
  });

  it('used without the pick (bots): the first choices it would change', () => {
    const save = makeSave({ items: ['glowup'] });
    const ctx = ctxFromSave(save);
    const after = useItem(ctx, startNight(save, 5, ctx), 0);
    expect(after.deck!.filter((c) => c.rarity === 'rare')).toHaveLength(BASE.deck.picks);
  });
});

describe('deck item pick (night store)', () => {
  it('Use opens the pick; tap picks / unpicks (max 3); Use changes the deck', () => {
    const st = makeNightStore(makeSave(), { items: ['glowup'] }, { overlay: 'items' });
    st.getState().useItem(0);
    const dp = st.getState().deckPick!;
    expect(st.getState().overlay).toBe('deckPick');
    expect(dp.choices).toHaveLength(6);
    expect(st.getState().night.items).toEqual(['glowup']); // not used yet
    for (const id of dp.choices) st.getState().toggleDeckPick(id);
    expect(st.getState().deckPick!.picked).toHaveLength(3);
    st.getState().toggleDeckPick(dp.choices[0]);
    expect(st.getState().deckPick!.picked).toHaveLength(2);
    st.getState().confirmDeckPick();
    expect(st.getState().overlay).toBeNull();
    expect(st.getState().night.items).toEqual([]);
    expect(st.getState().night.deck!.filter((c) => c.rarity === 'rare')).toHaveLength(2);
  });

  it('closing the pick keeps the item', () => {
    const st = makeNightStore(makeSave(), { items: ['rebrand-pets'] }, { overlay: 'items' });
    st.getState().useItem(0);
    st.getState().toggleDeckPick(st.getState().deckPick!.choices[0]);
    st.getState().close();
    expect(st.getState().deckPick).toBeNull();
    expect(st.getState().night.items).toEqual(['rebrand-pets']);
  });

  it('the deck as the night left it is saved when the night is banked', () => {
    const st = makeNightStore(makeSave(), { items: ['goviral'] }, { overlay: 'items' });
    st.getState().useItem(0);
    st.getState().toggleDeckPick(st.getState().deckPick!.choices[0]);
    st.getState().confirmDeckPick();
    const r = st.getState().finish();
    expect(r.deck!.filter((c) => c.rarity === 'viral')).toHaveLength(1);
  });
});
