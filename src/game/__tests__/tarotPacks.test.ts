/**
 * Tarot cards in packs (feed items: editions, seals, filters, Rebrand), Balatro's Arcana pack: the pack shows
 * 6 posts of your feed; select some and use a card on them. Use it or lose it: a pack never puts one in your bag.
 */
import { BASE } from '../balance';
import { PACK_MAP, describeChoice, isTarot, packHand, packHasTarot, pickFromPack, tarotBlock, tarotPicks, tarotTargets, useFromPack } from '../shop';
import { SaveData } from '../types';
import { makeSave } from '../../../test/fixtures';

/** a save with an open item pack holding these cards */
function withPack(keys: string[], picks = 2, id = 'pack-2-0-0', o: Partial<SaveData> = {}): SaveData {
  const s = makeSave({ day: 2, ...o });
  return { ...s, openPack: { id, pack: PACK_MAP.items, choices: keys.map((k) => describeChoice('items', k, s)), picksLeft: picks, taken: [] } };
}
const card = (s: SaveData, id: string) => s.deck.find((c) => c.id === id)!;

describe('which cards are tarot', () => {
  it('feed items are; other items, friends and upgrades are not', () => {
    expect(isTarot({ kind: 'items', key: 'glowup' })).toBe(true);
    expect(isTarot({ kind: 'items', key: 'filter-flash' })).toBe(true);
    expect(isTarot({ kind: 'items', key: 'espresso' })).toBe(false);
    expect(isTarot({ kind: 'friends', key: 'plug' })).toBe(false);
    expect(packHasTarot(withPack(['espresso', 'likecoupon']).openPack)).toBe(false);
    expect(packHasTarot(withPack(['espresso', 'glowup']).openPack)).toBe(true);
  });
});

describe('the posts a pack shows', () => {
  it(`${BASE.deck.choices} posts of your feed, no ads, the same for as long as the pack is open`, () => {
    const s = withPack(['glowup', 'espresso']);
    const hand = packHand(s);
    expect(hand).toHaveLength(BASE.deck.packPosts);
    expect(new Set(hand).size).toBe(hand.length);
    expect(hand.every((id) => card(s, id) && card(s, id).type !== 'ads')).toBe(true);
    expect(packHand({ ...s })).toEqual(hand);
    // after a use (the pack is still open), the same posts
    expect(packHand(useFromPack(s, 'glowup', [hand[0]]))).toEqual(hand);
    // another pack, other posts
    expect(packHand(withPack(['glowup'], 1, 'pack-2-0-1'))).not.toEqual(hand);
  });

  it('no tarot card, no posts', () => {
    expect(packHand(withPack(['espresso']))).toEqual([]);
  });
});

describe('using a tarot card from a pack', () => {
  it('needs 1 to N of the shown posts selected, and at least one that changes', () => {
    const s = withPack(['glowup', 'filter-flash']);
    const hand = packHand(s);
    const n = tarotPicks(s, 'glowup');
    expect(n).toBe(BASE.deck.picks);
    expect(tarotBlock(s, 'glowup', [])).toMatch(/Select up to 3/);
    expect(tarotBlock(s, 'filter-flash', [])).toBe('Select a post'); // Flash: 1 post
    expect(tarotBlock(s, 'filter-flash', hand.slice(0, 2))).toBe('Only 1 post');
    expect(tarotBlock(s, 'glowup', hand.slice(0, n + 1))).toBe(`Only ${n} posts`);
    expect(tarotBlock(s, 'glowup', hand.slice(0, n))).toBeNull();
    // posts the pack doesn't show don't count
    const other = s.deck.find((c) => c.type !== 'ads' && !hand.includes(c.id))!.id;
    expect(tarotBlock(s, 'glowup', [other])).toMatch(/Select/);
    // Glow Up on posts that are already viral: nothing would change
    const viral = { ...s, deck: s.deck.map((c) => (hand.includes(c.id) ? { ...c, rarity: 'viral' as const } : c)) };
    expect(tarotBlock(viral, 'glowup', [hand[0]])).toBe('No change on these');
  });

  it('changes the selected posts of your feed, takes a pick and leaves the bag alone', () => {
    const s = withPack(['glowup', 'filter-flash', 'espresso'], 2);
    const [a, b, c] = packHand(s);
    const t = useFromPack(s, 'glowup', [a, b]);
    expect(card(t, a).rarity).toBe('rare');
    expect(card(t, b).rarity).toBe('rare');
    expect(card(t, c)).toEqual(card(s, c));
    expect(t.deck.filter((x) => ![a, b].includes(x.id))).toEqual(s.deck.filter((x) => ![a, b].includes(x.id)));
    expect(t.items).toEqual(s.items);
    expect(t.openPack).toMatchObject({ picksLeft: 1, taken: ['glowup'] });
    // used once only
    expect(useFromPack(t, 'glowup', [c])).toBe(t);
    // the last pick closes the pack
    const u = useFromPack(t, 'filter-flash', [c]);
    expect(card(u, c).filter).toBe('flash');
    expect(u.openPack).toBeNull();
  });

  it('a blocked use changes nothing', () => {
    const s = withPack(['glowup']);
    expect(useFromPack(s, 'glowup', [])).toBe(s);
    expect(useFromPack(s, 'espresso', packHand(s).slice(0, 1))).toBe(s);
  });

  it('use it or lose it: picking a tarot card never puts it in the bag; other items still go there', () => {
    const s = withPack(['glowup', 'espresso'], 2);
    expect(pickFromPack(s, 'glowup')).toBe(s);
    const t = pickFromPack(s, 'espresso');
    expect(t.items).toContain('espresso');
    expect(t.openPack).toMatchObject({ picksLeft: 1, taken: ['espresso'] });
  });

  it('bots use a card on the shown posts it changes', () => {
    const s = withPack(['hypeit']);
    const ids = tarotTargets(s, 'hypeit');
    expect(ids.length).toBe(BASE.deck.picks);
    expect(tarotBlock(s, 'hypeit', ids)).toBeNull();
  });
});

describe('the Edit and Hashtag packs (Balatro: Arcana, Spectral)', () => {
  const { feedPackOf, packKeys, PACKS } = jest.requireActual('../shop');
  const { rngFor } = jest.requireActual('../rng');
  const keysOf = (id: string, seed: number) => packKeys(makeSave(), PACK_MAP[id], rngFor(seed, 'test'));

  it('Edit: editions, Rebrand, filters · Hashtag: seals and Go Viral · Item: no feed items', () => {
    expect(feedPackOf('glowup')).toBe('edits');
    expect(feedPackOf('filter-flash')).toBe('edits');
    expect(feedPackOf('rebrand-pets')).toBe('edits');
    expect(feedPackOf('onrepeat')).toBe('tags');
    expect(feedPackOf('goviral')).toBe('tags');
    expect(feedPackOf('espresso')).toBeNull();
    for (let seed = 1; seed < 40; seed++) {
      expect(keysOf('edits', seed).every((k: string) => feedPackOf(k) === 'edits')).toBe(true);
      expect(keysOf('tags-trending', seed).every((k: string) => feedPackOf(k) === 'tags')).toBe(true);
      expect(keysOf('items-viral', seed).every((k: string) => feedPackOf(k) === null)).toBe(true);
    }
  });

  it('their cards are items (the pack shows posts for them); Hashtag packs are a card smaller', () => {
    const s = withPack([], 1);
    const edit = { ...s, openPack: { ...s.openPack!, pack: PACK_MAP.edits, choices: keysOf('edits', 3).map((k: string) => describeChoice('edits', k, s)) } };
    expect(edit.openPack.choices.every((c: { kind: string }) => c.kind === 'items')).toBe(true);
    expect(packHasTarot(edit.openPack)).toBe(true);
    expect(packHand(edit)).toHaveLength(BASE.deck.packPosts);
    const size = (id: string) => PACKS.find((p: { id: string }) => p.id === id).size;
    expect([size('tags'), size('tags-trending'), size('tags-viral')]).toEqual([2, 4, 4]);
    expect([size('edits'), size('edits-trending'), size('edits-viral')]).toEqual([3, 5, 5]);
    expect(PACK_MAP.edits.name).toBe('Edit Pack');
    expect(PACK_MAP['tags-viral'].name).toBe('Viral Hashtag Pack');
  });
});

describe('feed items from your bag, on posts an open pack shows', () => {
  const { bagItemBlock, useBagItemOnPack } = jest.requireActual('../shop');

  it('work like the pack\'s cards, use up the bag item and take no pick', () => {
    const s = { ...withPack(['glowup'], 1), items: ['espresso', 'filter-sharpen'] };
    const [a, b2, c] = packHand(s);
    expect(bagItemBlock(s, 0, [a])).toBe('Not a feed item');
    expect(bagItemBlock(s, 1, [])).toBe('Select up to 2 posts');
    expect(bagItemBlock(s, 1, [a, b2, c])).toBe('Only 2 posts');
    expect(bagItemBlock(s, 1, [a, b2])).toBeNull();
    const t = useBagItemOnPack(s, 1, [a, b2]);
    expect([card(t, a).filter, card(t, b2).filter, card(t, c).filter]).toEqual(['sharpen', 'sharpen', undefined]);
    expect(t.items).toEqual(['espresso']);
    expect(t.openPack).toEqual(s.openPack);
  });

  it('only while a pack shows posts', () => {
    const s = { ...withPack(['espresso'], 1), items: ['filter-sharpen'] };
    expect(bagItemBlock(s, 0, ['pets-0'])).toBe('Not now');
    expect(useBagItemOnPack(s, 0, ['pets-0'])).toBe(s);
  });
});
