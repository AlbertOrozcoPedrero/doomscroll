/** Friend packs (objectPack.ts, kind 'friends'): friends to follow, for the pack's price. */
import { makeSave } from '../../../test/fixtures';
import { BASE } from '../balance';
import { startingDeck } from '../deck';
import { FRIEND_MAP, friendsOf } from '../friends';
import { applyOwnedWhy, applyPack, applyPackWhy, buyObjectPack, packText, picksLeft, rollObjectPack } from '../objectPack';
import { rollSuggestions } from '../friendShop';
import { buyVoucher, ensureShop, ensureVouchers } from '../shop';
import { migrateSave } from '../storage';
import { ObjectPackSize, SaveData } from '../types';

const morning = (o: Partial<SaveData> = {}) => ensureShop(makeSave({ day: 3, clout: 50, deck: startingDeck(7), ...o }));
const opened = (size: ObjectPackSize, objects: string[], o: Partial<SaveData> = {}): SaveData => ({
  ...morning(o),
  objectPack: { id: 'p1', size, kind: 'friends', objects, buzz: { [objects[0]]: 'viral' }, posts: [], used: [], changed: [] },
});

it('holds different friends: none you have, none on offer next to it, no legends, no posts', () => {
  const s = morning({ friends: ['pets.seen.4', 'risk.like.3'] });
  const near = s.shop!.friends!.map((o) => o.friend);
  for (let i = 0; i < 60; i++) {
    const p = rollObjectPack(s, `f${i}`, '1of5', 'friends');
    expect(new Set(p.objects).size).toBe(5);
    expect(p.posts).toEqual([]);
    for (const id of p.objects) {
      expect(FRIEND_MAP[id].rarity).not.toBe('legend');
      expect([...s.friends, ...near]).not.toContain(id);
    }
    expect(Object.keys(p.buzz!).every((id) => p.objects.includes(id))).toBe(true);
    expect(rollObjectPack(s, `f${i}`, '1of5', 'friends')).toEqual(p);
  }
});

it('some come Hyped, Trending or Viral, as often as the ones in the shop', () => {
  const s = morning();
  const got = Array.from({ length: 1500 }, (_, i) => Object.keys(rollObjectPack(s, `f${i}`, '1of3', 'friends').buzz!).length).reduce((a, x) => a + x, 0);
  const { rare, trending, viral } = BASE.friends.buzz.odds;
  expect(got / 4500).toBeCloseTo(rare + trending + viral, 1.5);
});

it('you pay for the pack, then follow for free: the friend joins as it came', () => {
  const s = morning();
  const shop = { ...s.shop!, objectPacks: [{ id: 'op', size: '2of5' as const, kind: 'friends' as const, sold: false }] };
  const open = buyObjectPack({ ...s, shop }, 'op');
  expect(open.clout).toBe(50 - BASE.objects.packs.sizes['2of5'].price - BASE.objects.packs.more.friends!);
  expect(open.objectPack!.objects).toHaveLength(5);

  const p = opened('1of3', ['risk.like.3', 'food.seen.4', 'pets.seen.4']);
  const next = applyPack(p, 0, []);
  expect(next.clout).toBe(p.clout);
  expect(next.used).toBe(p.used);
  expect(friendsOf(next).map((f) => [f.id, f.buzz])).toEqual([['risk.like.3', 'viral']]);
  expect(picksLeft(next)).toBe(0);
  expect(applyPackWhy(next, 1, [])).toBe('All used');
});

it('a full bar: sell a friend first', () => {
  const full = opened('1of3', ['food.seen.4', 'risk.like.3', 'travel.seen.4'], { friends: ['pets.seen.4', 'fitness.seen.4', 'bw.seen.15', 'bw.like.4', 'hyped.seen.20', 'hyped.like.6'] });
  expect(applyPackWhy(full, 0, [])).toBe('No room: sell a friend');
  expect(applyPack(full, 0, [])).toBe(full);
  expect(applyPackWhy({ ...full, friends: full.friends.slice(1) }, 0, [])).toBeNull();
});

it('your own objects for posts have nothing to be used on; a saved open pack stays open', () => {
  const p = opened('1of3', ['food.seen.4', 'risk.like.3', 'travel.seen.4'], { objects: ['make.viral'] });
  expect(applyOwnedWhy(p, 0, [])).toBe('No posts here');
  const back = migrateSave(JSON.parse(JSON.stringify(p)))!;
  expect(back.objectPack).toMatchObject({ kind: 'friends', objects: p.objectPack!.objects, buzz: { 'food.seen.4': 'viral' } });
  expect(migrateSave(JSON.parse(JSON.stringify({ ...p, objectPack: { ...p.objectPack!, objects: ['gone.friend'] } })))!.objectPack).toBeNull();
});

it('says what it lets you do', () => {
  expect(packText('friends', '1 of 3')).toBe('Follow 1 of 3 friends');
});

it('the VIP List voucher: Rare friends show up twice as often, in packs and in the shop', () => {
  const plain = morning();
  const vip = { ...plain, upgrades: { ...plain.upgrades, vip: 1 } };
  const share = (s: SaveData) => {
    const ids = Array.from({ length: 1500 }, (_, i) => [...rollObjectPack(s, `f${i}`, '1of3', 'friends').objects, ...rollSuggestions({ ...s, day: 2 + i }).friends.map((o) => o.friend)]).flat();
    return ids.filter((id) => FRIEND_MAP[id].rarity === 'rare').length / ids.length;
  };
  const a = share(plain);
  const z = share(vip);
  // (twice the odds, out of a bigger whole)
  expect(z / (1 - z) / (a / (1 - a))).toBeGreaterThan(1.75);
  expect(z / (1 - z) / (a / (1 - a))).toBeLessThan(2.25);
});

it('a voucher that has one level is offered once', () => {
  const s = makeSave({ clout: 99, upgrades: { ...makeSave().upgrades, vip: 1, scout: 1 } });
  for (let seed = 1; seed < 60; seed++) expect(ensureVouchers({ ...s, seed, vouchers: undefined }).vouchers!.offers.map((o) => o.key)).not.toEqual(expect.arrayContaining(['vip']));
  const v: SaveData = { ...s, upgrades: { ...s.upgrades, vip: 0 }, vouchers: { week: 1, offers: [{ id: 'v', kind: 'phone', key: 'vip', sold: false }] } };
  expect(buyVoucher(v, 'v')).toMatchObject({ clout: 99 - BASE.costs.vip, upgrades: { vip: 1 } });
});
