/** The shop's stage 1, Friends: the offer, ADD, SELL, New set, and how it fits the shop (stages, Refresh, old saves). */
import { makeSave } from '../../../test/fixtures';
import { BASE } from '../balance';
import { buyFriend, buyFriendWhy, friendCost, newFriendSet, newSetCost, rollFriendOffers, sellFriendAt, setShopStage, shopStage } from '../friendShop';
import { FRIENDS } from '../friends';
import { ensureShop, reroll } from '../shop';
import { SaveData } from '../types';

const morning = (o: Partial<SaveData> = {}) => ensureShop(makeSave({ day: 3, clout: 50, ...o }));

describe('the offer', () => {
  it('a new morning opens on the Friends stage with 5 different friends you do not have', () => {
    const s = morning({ friends: ['pets.seen.4'] });
    expect(shopStage(s)).toBe('friends');
    const ids = s.shop!.friends!.map((o) => o.friend);
    expect(ids).toHaveLength(BASE.friends.offers);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).not.toContain('pets.seen.4');
  });

  it('is the same for the same run and day (closing the app changes nothing)', () => {
    expect(rollFriendOffers(makeSave({ day: 3 }))).toEqual(rollFriendOffers(makeSave({ day: 3 })));
  });

  it('offers what is left when you know nearly everyone', () => {
    const known = FRIENDS.slice(2).map((f) => f.id);
    expect(rollFriendOffers(makeSave({ day: 3, friends: known })).map((o) => o.friend).sort()).toEqual(FRIENDS.slice(0, 2).map((f) => f.id).sort());
  });

  it('a shop from before the stages gets its Friends stage', () => {
    const s = morning();
    const old = { ...s, shop: { ...s.shop!, friends: undefined, friendSets: undefined, stage: undefined } };
    const fixed = ensureShop(old);
    expect(fixed.shop!.friends).toHaveLength(5);
    expect(fixed.shop!.offers).toEqual(s.shop!.offers);
  });
});

describe('ADD and SELL', () => {
  it('ADD pays the price, puts the friend at the end of the bar and marks the offer', () => {
    const s = morning({ friends: ['pets.seen.4'] });
    const o = s.shop!.friends![0];
    const cost = friendCost(s, o.friend);
    expect(cost).toBe(BASE.friends.price[o.friend.includes('.x') ? 'uncommon' : 'common']);
    const next = buyFriend(s, o.id);
    expect(next.clout).toBe(50 - cost);
    expect(next.friends).toEqual(['pets.seen.4', o.friend]);
    expect(next.shop!.friends![0].sold).toBe(true);
    expect(buyFriendWhy(next, o.id)).toBe('Added');
    expect(buyFriend(next, o.id)).toBe(next);
  });

  it('not with too little clout, nor with a full bar', () => {
    const poor = morning({ clout: 1 });
    expect(buyFriendWhy(poor, poor.shop!.friends![0].id)).toBe('Not enough clout');
    expect(buyFriend(poor, poor.shop!.friends![0].id)).toBe(poor);
    const full = morning({ friends: ['pets.seen.4', 'fitness.seen.4', 'food.seen.4', 'travel.seen.4', 'bw.seen.10', 'bw.seen.x2'] });
    expect(buyFriendWhy(full, full.shop!.friends![0].id)).toBe('No room: sell a friend');
  });

  it('SELL takes the friend out of the bar for half its price', () => {
    const s = morning({ friends: ['pets.seen.4', 'viral.seen.x2'] });
    const next = sellFriendAt(s, 1);
    expect(next.friends).toEqual(['pets.seen.4']);
    expect(next.clout).toBe(50 + 3);
  });
});

describe('New set', () => {
  it('costs base, then +1 each time this morning, and rolls 5 new offers without your friends', () => {
    let s = morning();
    expect(newSetCost(s)).toBe(BASE.friends.newSetBase);
    const first = s.shop!.friends!;
    s = buyFriend(s, first[0].id);
    const clout = s.clout;
    s = newFriendSet(s);
    expect(s.clout).toBe(clout - BASE.friends.newSetBase);
    expect(s.shop!.friendSets).toBe(1);
    expect(s.shop!.friends!.map((o) => o.friend)).not.toContain(first[0].friend);
    expect(s.shop!.friends!.every((o) => !o.sold)).toBe(true);
    expect(newSetCost(s)).toBe(BASE.friends.newSetBase + BASE.friends.newSetStep);
  });

  it('not without the clout', () => {
    const s = morning({ clout: 0 });
    expect(newFriendSet(s)).toBe(s);
  });

  it('Test difficulty: friends and new sets are free', () => {
    const s = morning({ difficulty: 'test', clout: 0 });
    expect(newSetCost(s)).toBe(0);
    expect(friendCost(s, s.shop!.friends![0].friend)).toBe(0);
    expect(buyFriend(s, s.shop!.friends![0].id).friends).toHaveLength(1);
  });
});

describe('stages', () => {
  it('on to the shop and back; the shop Refresh keeps the friends and the stage', () => {
    let s = setShopStage(morning(), 'shop');
    expect(shopStage(s)).toBe('shop');
    const friends = s.shop!.friends;
    s = reroll(s);
    expect(s.shop!.rerolls).toBe(1);
    expect(s.shop!.friends).toBe(friends);
    expect(shopStage(s)).toBe('shop');
    expect(shopStage(setShopStage(s, 'friends'))).toBe('friends');
  });

  it('the next morning starts on Friends again, with a new set', () => {
    const today = setShopStage(morning(), 'shop');
    const tomorrow = ensureShop({ ...today, day: 4 });
    expect(shopStage(tomorrow)).toBe('friends');
    expect(tomorrow.shop!.friendSets).toBe(0);
    expect(tomorrow.shop!.friends!.map((o) => o.id)[0]).toMatch(/^fr4-0-/);
  });
});
