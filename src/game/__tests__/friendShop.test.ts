/** The shop: the offer, ADD, SELL, New set, the voucher, and old saves. */
import { makeSave } from '../../../test/fixtures';
import { BASE } from '../balance';
import { buyFriend, buyFriendWhy, friendCost, newFriendSet, newSetCost, rollSuggestions, sellFriendAt, suggestions } from '../friendShop';
import { FRIEND_MAP, FRIENDS } from '../friends';
import { buyVoucher, currentVoucher, ensureShop } from '../shop';
import { SaveData } from '../types';

const withTwoFriends = (s: SaveData): SaveData => ({ ...s, shop: { ...s.shop!, objects: [], friends: [{ id: 'fr3-0-0', friend: 'food.seen.4', sold: false }, { id: 'fr3-0-1', friend: 'bw.seen.20', sold: false }] } });
const morning = (o: Partial<SaveData> = {}) => ensureShop(makeSave({ day: 3, clout: 50, ...o }));
const friendly = (o: Partial<SaveData> = {}) => withTwoFriends(morning(o));

describe('the offer', () => {
  it('a new morning suggests two different cards, friends you do not have or objects', () => {
    let friends = 0;
    let objects = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const s = morning({ seed, friends: ['pets.seen.4'] });
      const xs = suggestions(s.shop);
      expect(xs).toHaveLength(2);
      const ids = xs.map((x) => (x.kind === 'friend' ? x.o.friend : x.o.object));
      expect(new Set(ids).size).toBe(2);
      expect(ids).not.toContain('pets.seen.4');
      friends += s.shop!.friends!.length;
      objects += s.shop!.objects!.length;
    }
    // about 5 friends for every 2 objects, as Balatro's jokers and tarots
    expect(friends / objects).toBeGreaterThan(1.7);
    expect(friends / objects).toBeLessThan(3.6);
  });

  it('a morning from when the shop had two long rows gets its two suggestions', () => {
    const s = morning();
    const long = { ...s.shop!, friends: FRIENDS.slice(0, 5).map((f, i) => ({ id: `fr3-0-${i}`, friend: f.id, sold: false })) };
    expect(suggestions(ensureShop({ ...s, shop: long }).shop)).toHaveLength(2);
  });

  it('is the same for the same run and day (closing the app changes nothing)', () => {
    expect(rollSuggestions(makeSave({ day: 3 }))).toEqual(rollSuggestions(makeSave({ day: 3 })));
  });

  it('knowing everyone: two objects', () => {
    const r = rollSuggestions(makeSave({ day: 3, friends: FRIENDS.map((f) => f.id) }));
    expect(r.friends).toHaveLength(0);
    expect(r.objects).toHaveLength(2);
  });

  it('a shop from before friends gets its suggestions', () => {
    const s = morning();
    const old = { ...s, shop: { ...s.shop!, friends: undefined, friendSets: undefined } };
    const fixed = ensureShop(old);
    expect(suggestions(fixed.shop)).toHaveLength(2);
  });
});

describe('ADD and SELL', () => {
  it('ADD pays the price, puts the friend at the end of the bar and marks the offer', () => {
    const s = friendly({ friends: ['pets.seen.4'] });
    const o = s.shop!.friends![0];
    const cost = friendCost(s, o.friend);
    expect(cost).toBe(BASE.friends.price[FRIEND_MAP[o.friend].rarity]);
    const next = buyFriend(s, o.id);
    expect(next.clout).toBe(50 - cost);
    expect(next.friends).toEqual(['pets.seen.4', o.friend]);
    expect(next.shop!.friends![0].sold).toBe(true);
    expect(buyFriendWhy(next, o.id)).toBe('Added');
    expect(buyFriend(next, o.id)).toBe(next);
  });

  it('not with too little clout, nor with a full bar', () => {
    const poor = friendly({ clout: 1 });
    expect(buyFriendWhy(poor, poor.shop!.friends![0].id)).toBe('Not enough clout');
    expect(buyFriend(poor, poor.shop!.friends![0].id)).toBe(poor);
    const full = friendly({ friends: ['pets.seen.4', 'fitness.seen.4', 'viral.like.12', 'travel.seen.4', 'sparkle.seen.20', 'bw.like.6'] });
    expect(buyFriendWhy(full, full.shop!.friends![0].id)).toBe('No room: sell a friend');
  });

  it('SELL takes the friend out of the bar for half its price', () => {
    const s = friendly({ friends: ['pets.seen.4', 'viral.like.12'] });
    const next = sellFriendAt(s, 1);
    expect(next.friends).toEqual(['pets.seen.4']);
    expect(next.clout).toBe(50 + 3);
  });
});

describe('New set', () => {
  it('costs base, then +1 each time this morning, and rolls two new cards and two new packs; the voucher stays', () => {
    let s = withTwoFriends(morning());
    expect(newSetCost(s)).toBe(BASE.friends.newSetBase);
    const first = s.shop!.friends!;
    const packs = s.shop!.objectPacks;
    const voucher = currentVoucher(s);
    expect(packs).toHaveLength(2);
    s = buyFriend(s, first[0].id);
    // (an opened pack left the row: a refresh brings two again)
    s = { ...s, shop: { ...s.shop!, objectPacks: packs!.map((o, i) => (i ? o : { ...o, sold: true })) } };
    const clout = s.clout;
    s = newFriendSet(s);
    expect(s.clout).toBe(clout - BASE.friends.newSetBase);
    expect(s.shop!.friendSets).toBe(1);
    expect(suggestions(s.shop)).toHaveLength(2);
    expect(s.shop!.friends!.map((o) => o.friend)).not.toContain(first[0].friend);
    expect(s.shop!.objectPacks!.filter((o) => !o.sold)).toHaveLength(2);
    for (const o of s.shop!.objectPacks!) expect(packs!.map((x) => x.id)).not.toContain(o.id);
    expect(currentVoucher(s)).toEqual(voucher);
    expect(newSetCost(s)).toBe(BASE.friends.newSetBase + BASE.friends.newSetStep);
  });

  it('not without the clout', () => {
    const s = morning({ clout: 0 });
    expect(newFriendSet(s)).toBe(s);
  });

  it('Test mode: friends and new sets are free', () => {
    const s = friendly({ test: true, clout: 0 });
    expect(newSetCost(s)).toBe(0);
    expect(friendCost(s, s.shop!.friends![0].friend)).toBe(0);
    expect(buyFriend(s, s.shop!.friends![0].id).friends).toHaveLength(1);
  });
});

it('the next morning has a new set', () => {
  const tomorrow = ensureShop({ ...morning(), day: 4 });
  expect(tomorrow.shop!.friendSets).toBe(0);
  expect(suggestions(tomorrow.shop)[0].o.id).toMatch(/^(fr|ob)4-0-0$/);
});

describe('the voucher', () => {
  it('one a round: bought, there is none until after the boss', () => {
    let s = morning({ clout: 99, day: 2 });
    const first = currentVoucher(s)!;
    s = buyVoucher(s, first.id);
    expect(s.upgrades[first.key as 'likes']).toBe(1);
    expect(currentVoucher(s)).toBeUndefined();
    expect(currentVoucher(ensureShop({ ...s, day: 3 }))).toBeUndefined();
    expect(currentVoucher(ensureShop({ ...s, day: 4 }))).toBeTruthy();
  });

  it('stays until the boss if you leave it', () => {
    const s = morning({ day: 2 });
    expect(currentVoucher(ensureShop({ ...s, day: 3 }))).toEqual(currentVoucher(s));
  });

  it('left unbought, it changes for a different one after the boss', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const s = ensureShop({ ...morning({ day: 2 }), seed, vouchers: undefined });
      expect(currentVoucher(ensureShop({ ...s, day: 4 }))!.key).not.toBe(currentVoucher(s)!.key);
    }
  });

  it('the only one left comes back', () => {
    const s = morning({ day: 2 });
    const left = currentVoucher(s)!.key;
    const upgrades = Object.fromEntries(Object.keys(s.upgrades).map((k) => [k, k === left ? 0 : 99])) as unknown as typeof s.upgrades;
    expect(currentVoucher(ensureShop({ ...s, upgrades, day: 4 }))!.key).toBe(left);
  });
});
