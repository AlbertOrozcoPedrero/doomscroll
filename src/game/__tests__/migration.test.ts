import { BASE } from '../balance';
import { newSave } from '../economy';
import { migrateSave } from '../storage';
import { PACK_MAP } from '../shop';

// An old (pre category-upgrade) save: tag perks, tag items / buffs, Tag Cloud, Jumbo/Mega packs, a perk offer.
const old = () => {
  const s = newSave(5) as unknown as Record<string, unknown>;
  delete s.catSeen;
  delete s.catLike;
  return {
    ...s,
    dopamine: 10,
    tagPerks: { cute: 2 },
    likePerks: { cute: 1 },
    apps: ['snappy', 'tagcloud'],
    items: ['powerbank', 'tagboost:cute', 'hype:pets', 'garbage'],
    nextNightBuffs: [{ source: 'x', tag: 'cute', seenAdd: 5 }, { source: 'y', likes: 2 }],
    shop: {
      day: 1,
      rerolls: 0,
      offers: [
        { id: 'a', kind: 'perk', key: 'cute:see', sold: false },
        { id: 'b', kind: 'items', key: 'tagboost:cute', sold: false },
        { id: 'c', kind: 'phone', key: 'likes', sold: false },
      ],
      packs: [
        { id: 'p1', packId: 'friends-jumbo', sold: false },
        { id: 'p2', packId: 'items-mega', sold: false },
        { id: 'p3', packId: 'perk', sold: false },
      ],
    },
    openPack: { id: 'p9', pack: { ...PACK_MAP.items, id: 'items-jumbo' }, choices: [{ kind: 'items', key: 'tagboost:cute' }, { kind: 'items', key: 'espresso' }], picksLeft: 1, taken: [] },
  };
};

describe('save migration', () => {
  it('drops every tag mechanic and keeps the rest', () => {
    const m = migrateSave(old() as never);
    expect((m as unknown as Record<string, unknown>).tagPerks).toBeUndefined();
    expect(m.catSeen.pets).toBe(0);
    expect(m.apps).toEqual(['snappy']);
    // Tag Cloud refunded; retired items (tag boost, Hype, garbage) dropped, 15 back each
    expect(m.dopamine).toBe(10 + BASE.apps.sellValue.uncommon + 3 * 15);
    expect(m.items).toEqual(['powerbank']);
    expect(m.nextNightBuffs).toEqual([{ source: 'y', likes: 2 }]);
    expect(m.shop!.offers.map((o) => o.id)).toEqual(['c']);
    expect(m.shop!.packs.map((p) => p.packId)).toEqual(['friends-trending', 'items-viral']);
    expect(m.openPack!.pack.id).toBe('items-trending');
    expect(m.openPack!.choices.map((c) => c.key)).toEqual(['espresso']);
  });

  it('survives broken / partial data instead of throwing', () => {
    expect(() => migrateSave({} as never)).not.toThrow();
    expect(() => migrateSave({ ...old(), openPack: { id: 'x', pack: PACK_MAP.items } } as never)).not.toThrow();
    expect(migrateSave({ ...old(), openPack: { id: 'x', pack: PACK_MAP.items } } as never).openPack).toBeNull();
    expect(() => migrateSave({ shop: { day: 1 } } as never)).not.toThrow();
  });

  it('keeps old saves\' friends as they are (your mum is no longer added: she\'s a legend you find)', () => {
    expect(migrateSave({ ...old(), friends: ['friends-like'] } as never).friends).toEqual(['friends-like']);
    expect(migrateSave({ ...old(), friends: ['mum', 'friends-like'] } as never).friends).toEqual(['mum', 'friends-like']);
  });

  it('is idempotent', () => {
    const once = migrateSave(old() as never);
    expect(migrateSave(JSON.parse(JSON.stringify(once)))).toEqual(once);
  });
});
