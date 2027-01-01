/** Subscriptions: each one's two steps do what they say (likes, skips, saves and Foresee: vouchers.test.ts). */
import { makeSave } from '../../../test/fixtures';
import { BASE, discounted } from '../balance';
import { bossOrderFor } from '../bosses';
import { badOf } from '../deck';
import { offeredUpgrades, STEPS, stepName, UPGRADE_MAP, UPGRADES } from '../economy';
import { nightPayout } from '../engine';
import { NO_FACTS } from '../friends';
import { FRIEND_MAP, friendSellValue } from '../friends';
import { buyObjectPackWhy, objectPackCost, rollObjectPack } from '../objectPack';
import { friendCost, newFriendSet, newSetCost, objectCost, suggestions } from '../friendShop';
import { ChainPost, scorePot } from '../hands';
import { bossFor } from '../run';
import { runBalance } from '../runBalance';
import { buyVoucher, canChangeBoss, changeBoss, changeBossCost, ensureShop, ensureVouchers, voucherCost } from '../shop';
import type { SaveData, UpgradeId } from '../types';

const having = (ups: Partial<SaveData['upgrades']>, more: Partial<SaveData> = {}): SaveData => makeSave({ clout: 100, ...more, upgrades: { ...makeSave().upgrades, ...ups } });
/** Buys the next step of it, in the shop */
const buy = (s: SaveData, id: UpgradeId) => buyVoucher({ ...s, vouchers: { week: 1, offers: [{ id: 'v', kind: 'phone', key: id, sold: false }] } }, 'v');

it('13, two steps each, all for the same price; the second is its Plus', () => {
  expect(UPGRADES).toHaveLength(13);
  for (const u of UPGRADES) {
    expect(stepName(u.id, 2)).toBe(`${stepName(u.id, 1)} Plus`);
    let s = having({}, { day: 2 });
    for (let step = 1; step <= STEPS; step++) {
      s = buy(s, u.id);
      expect([u.id, s.upgrades[u.id], s.clout < 100]).toEqual([u.id, step, true]);
    }
    expect(buy(s, u.id).upgrades[u.id]).toBe(STEPS);
    expect(offeredUpgrades(s).map((x) => x.id)).not.toContain(u.id);
  }
});

it('For You: its new card is there at once, the others stay, and every shop after has it', () => {
  const s = ensureShop(having({}, { day: 2 }));
  const before = suggestions(s.shop).map((x) => x.o.id);
  expect(before).toHaveLength(BASE.suggest.slots);
  const one = buy(s, 'cards');
  expect(suggestions(one.shop).map((x) => x.o.id).slice(0, 2)).toEqual(before);
  expect(suggestions(one.shop)).toHaveLength(3);
  const two = buy(one, 'cards');
  expect(suggestions(two.shop)).toHaveLength(4);
  const all = suggestions(two.shop).map((x) => (x.kind === 'friend' ? x.o.friend : x.o.object));
  expect(new Set(all).size).toBe(4);
  expect(suggestions(ensureShop(two).shop)).toHaveLength(4);
  expect(suggestions(newFriendSet(two).shop)).toHaveLength(4);
  expect(suggestions(ensureShop({ ...two, day: 3 }).shop)).toHaveLength(4);
});

it('Promo Code: everything is cheaper, never free, and buying to sell never pays', () => {
  const prices = (s: SaveData) => [friendCost(s, 'pets.seen.4'), objectCost(s, 'make.bw'), objectPackCost(s, '2of5', 'dark'), newSetCost(s), voucherCost(s), changeBossCost(s)];
  const at = (promo: number) => prices(having({ promo }, { shop: { day: 1 } }));
  const full = at(0);
  for (const [step, off] of [[1, 0.25], [2, 0.5]]) at(step).forEach((p, i) => {
    expect(p).toBeLessThan(full[i]);
    expect(Math.abs(p - full[i] * (1 - off))).toBeLessThanOrEqual(0.5);
  });
  for (const promo of [0, 1, 2]) {
    const s = having({ promo });
    for (const f of Object.values(FRIEND_MAP)) for (const buzz of [undefined, 'rare', 'trending', 'viral'] as const) expect(friendSellValue({ ...f, buzz }, runBalance(s))).toBeLessThanOrEqual(friendCost(s, f.id, buzz));
  }
  expect(discounted(1, runBalance(having({ promo: 2 })))).toBe(1);
  expect(prices(having({ promo: 2 }, { shop: { day: 1 }, test: true })).every((p) => p === 0)).toBe(true);
});

it('Fast Wi-Fi: Refresh starts at 4, then 2, then 1, and still goes up by 1', () => {
  expect([0, 1, 2].map((wifi) => newSetCost(having({ wifi }, { shop: { day: 1 } })))).toEqual([4, 2, 1]);
  expect(newSetCost(having({ wifi: 1 }, { shop: { day: 1, friendSets: 2 } }))).toBe(4);
});

it('Crypto Wallet: interest pays up to 10, then 20', () => {
  const r = { day: 1, passed: true, likesLeft: 0 };
  expect([0, 1, 2].map((wallet) => nightPayout(500, r, runBalance(having({ wallet }))).interest)).toEqual([5, 10, 20]);
  expect(nightPayout(35, r, runBalance(having({ wallet: 2 }))).interest).toBe(7);
});

it('Ad-Free: Ads and Rage baits leave, then exes and Clickbaits; a feed without them is never offered it', () => {
  const kinds = (s: SaveData) => [...new Set(s.deck!.map((c) => badOf(c)).filter(Boolean))].sort();
  const s = having({}, { day: 2 });
  const good = s.deck!.filter((c) => c.type !== 'ads');
  const one = buy(s, 'adfree');
  expect(kinds(one)).toEqual(['clickbait', 'ex']);
  expect(one.deck).toHaveLength(s.deck!.length - 4);
  const two = buy(one, 'adfree');
  expect(two.deck).toEqual(good);
  const offered = (x: SaveData) => Array.from({ length: 80 }, (_, seed) => ensureVouchers({ ...x, seed, vouchers: undefined }).vouchers!.offers[0].key);
  expect(offered(s)).toContain('adfree');
  expect(offered({ ...s, deck: good })).not.toContain('adfree');
});

describe('Analytics', () => {
  const made = { triple: 3, full: 1, none: 9 };
  it('your most made hit is in every Algorithm pack', () => {
    const s = having({ analytics: 1 }, { made });
    for (let i = 0; i < 40; i++) {
      const { objects } = rollObjectPack(s, `x${i}`, '1of3', 'hands');
      expect(objects).toContain('level.triple');
      expect(new Set(objects).size).toBe(3);
    }
    expect(Array.from({ length: 40 }, (_, i) => rollObjectPack(having({}, { made }), `x${i}`, '1of3', 'hands').objects.includes('level.triple'))).toContain(false);
    expect(rollObjectPack(having({ analytics: 1 }), 'x', '1of3', 'hands').objects).toHaveLength(3);
    expect(buyObjectPackWhy(s, 'none')).toBeTruthy();
  });
  it('Plus: that hit gives ×1.5 Rush, last of all; the others and Plain hits nothing', () => {
    const b = runBalance(having({ analytics: 2 }));
    const posts = (types: string[]) => ({ posts: types.map((type, i) => ({ id: `${i}`, type, seen: 10, rarity: 'common' })) as unknown as ChainPost[] });
    const score = (bal: typeof b, types: string[]) => scorePot(bal, posts(types), 0, undefined, [], { ...NO_FACTS, made });
    const triple = ['pets', 'pets', 'pets', 'food', 'travel'];
    expect(score(b, triple).mult).toBe(score(BASE, triple).mult * 1.5);
    for (const other of [['pets', 'pets', 'pets', 'pets', 'food'], ['pets', 'food', 'travel', 'fitness', 'pets']]) expect(score(b, other).total).toBe(score(BASE, other).total);
  });
});

describe('Block Button', () => {
  const boss = (s: SaveData) => bossFor(s, s.day);
  it('changes the next boss once a round, for clout, and only right before it', () => {
    expect(canChangeBoss(having({}, { day: 3 }))).toBe(false);
    expect(canChangeBoss(having({ block: 1 }, { day: 2 }))).toBe(false);
    const s = having({ block: 1 }, { day: 3 });
    const next = changeBoss(s);
    expect(boss(next)).not.toBe(boss(s));
    expect(next.clout).toBe(100 - BASE.subs.boss);
    expect(changeBoss(next)).toBe(next);
    expect(canChangeBoss({ ...next, day: 6 })).toBe(true);
    expect(changeBoss({ ...s, clout: 4 }).blocked).toBeUndefined();
  });
  it('Plus: as often as you like, through all of its tier; the bosses you beat stay the same', () => {
    let s = having({ block: 2 }, { day: 9, clout: 1000 });
    const past = bossFor(s, 3);
    const met: (string | null)[] = [];
    for (let i = 0; i < 5; i++) {
      met.push(boss(s));
      s = changeBoss(s);
    }
    expect(new Set(met).size).toBe(5);
    expect(met).not.toContain(past);
    expect(bossFor(s, 3)).toBe(past);
    for (const day of [3, 9, 15, 21]) expect(bossOrderFor(1, 'minor')).toContain(bossFor(s, day));
    expect(new Set([3, 9, 15, 21].map((d) => bossFor(s, d))).size).toBe(4);
  });
  it('says what it really costs', () => {
    expect(UPGRADE_MAP.block.describe(runBalance(having({ promo: 2 })), 1)).toContain(`for ${changeBossCost(having({ promo: 2 }))} `);
  });
});
