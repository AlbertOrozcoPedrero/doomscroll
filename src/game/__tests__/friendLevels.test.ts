/** Friends level up: another copy of a friend you have adds a level; effect and sell value scale with it. */
import { makeSave } from '../../../test/fixtures';
import { getBalance } from '../balance';
import { applySeen, applyLike } from '../apps';
import { FRIEND_MAP, friendHooks, friendMaxLevel, friendText } from '../friends';
import { addFriend, buyOffer, ensureShop, friendCandidates, friendLevel, offerCost, unfriend, unfriendValue } from '../shop';
import { postOf } from '../../../test/fixtures';

const s0 = { seenCount: 0, likedCount: 0, activeCombos: [], firstOfType: false };

describe('friend levels', () => {
  it('a copy of a friend you have levels it up instead of adding it twice', () => {
    let s = addFriend(makeSave({ friends: [] }), 'friends-like');
    expect(s.friends).toEqual(['friends-like']);
    expect(friendLevel(s, 'friends-like')).toBe(1);
    s = addFriend(s, 'friends-like');
    expect(s.friends).toEqual(['friends-like']);
    expect(friendLevel(s, 'friends-like')).toBe(2);
  });

  it('effects scale with the level (and the text says so)', () => {
    const post = postOf({ type: 'friends' });
    const like1 = applyLike(friendHooks(['friends-like'], { 'friends-like': 1 }), 10, post, s0);
    const like3 = applyLike(friendHooks(['friends-like'], { 'friends-like': 3 }), 10, post, s0);
    expect(like1).toBe(12);
    expect(like3).toBe(14); // +2, +1 per level
    // only its own category
    expect(applyLike(friendHooks(['friends-like']), 10, postOf({ type: 'food' }), s0)).toBe(10);
    expect(applySeen(friendHooks(['food-see'], { 'food-see': 2 }), 2, postOf({ type: 'food' }), s0)).toBe(5); // +2 +1
    expect(friendText(FRIEND_MAP['friends-like'], 3)).toContain('+4');
    expect(friendText(FRIEND_MAP.plug, 1)).toBe('+1 [icon:heart] every night');
  });

  it('sell value is the rarity value × level; removing forgets the level', () => {
    let s = addFriend(addFriend(makeSave({ friends: [] }), 'jetset-see'), 'jetset-see');
    const per = getBalance('normal').friends.unfriendValue.uncommon;
    expect(unfriendValue(s, 'jetset-see')).toBe(per * 2);
    const before = s.dopamine;
    s = unfriend(s, 'jetset-see');
    expect(s.dopamine).toBe(before + per * 2);
    expect(friendLevel(s, 'jetset-see')).toBe(1);
  });

  it('maxed friends (and friends that do not level) are not offered again', () => {
    const max = getBalance('normal').friends.maxLevel;
    const s = makeSave({ friends: ['friends-like', 'zen'], friendLevels: { 'friends-like': max } });
    const ids = friendCandidates(s).map((f) => f.id);
    expect(ids).not.toContain('friends-like');
    expect(ids).not.toContain('zen');
    expect(friendMaxLevel('zen')).toBe(1);
    expect(addFriend(s, 'friends-like')).toBe(s);
  });

  it('buying a friend offer you already have levels it up', () => {
    let s = ensureShop(makeSave({ day: 2, dopamine: 9999, friends: ['memes-see'] }));
    s = { ...s, shop: { ...s.shop!, offers: [{ id: 'f1', kind: 'friends', key: 'memes-see', sold: false }] } };
    expect(offerCost(s, s.shop!.offers[0])).toBeGreaterThan(0);
    const after = buyOffer(s, 'f1');
    expect(friendLevel(after, 'memes-see')).toBe(2);
    expect(after.friends).toEqual(['memes-see']);
    expect(after.shop!.offers[0].sold).toBe(true);
  });
});

describe('your dad', () => {
  it('has no category: takes no share of any post', () => {
    const { FRIEND_MAP, takesShareOf } = require('../friends');
    const { TYPES } = require('../content');
    expect(FRIEND_MAP.dad.type).toBeNull();
    expect(FRIEND_MAP.dad.types).toEqual([]);
    expect(FRIEND_MAP.dad.rarity).toBe('legend');
    for (const t of TYPES) expect(takesShareOf('dad', t.id)).toBe(false);
  });
});

describe('friend order', () => {
  it('friends apply left to right, in your order: +N then ×N beats ×N then +N', () => {
    const post = postOf({ type: 'pets' });
    const addFirst = applySeen(friendHooks(['pets-see', 'wholesome-seex']), 10, post, s0);
    const multFirst = applySeen(friendHooks(['wholesome-seex', 'pets-see']), 10, post, s0);
    expect(addFirst).toBe(Math.round((10 + 2) * 1.5));
    expect(multFirst).toBe(Math.round(10 * 1.5) + 2);
  });
});
