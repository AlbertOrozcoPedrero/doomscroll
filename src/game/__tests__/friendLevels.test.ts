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
    let s = addFriend(makeSave({ friends: [] }), 'marta');
    expect(s.friends).toEqual(['marta']);
    expect(friendLevel(s, 'marta')).toBe(1);
    s = addFriend(s, 'marta');
    expect(s.friends).toEqual(['marta']);
    expect(friendLevel(s, 'marta')).toBe(2);
  });

  it('effects scale with the level (and the text says so)', () => {
    const post = postOf({ type: 'food' });
    const like1 = applyLike(friendHooks(['marta'], { marta: 1 }), 10, post, s0);
    const like3 = applyLike(friendHooks(['marta'], { marta: 3 }), 10, post, s0);
    expect(like1).toBe(13);
    expect(like3).toBe(17); // +3, +2 per level
    expect(applySeen(friendHooks(['laia'], { laia: 2 }), 2, post, s0)).toBe(10); // +5 +3
    expect(friendText(FRIEND_MAP.marta, 3)).toContain('+7');
    expect(friendText(FRIEND_MAP.lucia, 1)).toBe('+1 [icon:heart] every night');
  });

  it('sell value is the rarity value × level; removing forgets the level', () => {
    let s = addFriend(addFriend(makeSave({ friends: [] }), 'jordi'), 'jordi');
    const per = getBalance('normal').friends.unfriendValue.uncommon;
    expect(unfriendValue(s, 'jordi')).toBe(per * 2);
    const before = s.dopamine;
    s = unfriend(s, 'jordi');
    expect(s.dopamine).toBe(before + per * 2);
    expect(friendLevel(s, 'jordi')).toBe(1);
  });

  it('maxed friends (and friends that do not level) are not offered again', () => {
    const max = getBalance('normal').friends.maxLevel;
    const s = makeSave({ friends: ['marta', 'marc'], friendLevels: { marta: max } });
    const ids = friendCandidates(s).map((f) => f.id);
    expect(ids).not.toContain('marta');
    expect(ids).not.toContain('marc');
    expect(friendMaxLevel('marc')).toBe(1);
    expect(addFriend(s, 'marta')).toBe(s);
  });

  it('buying a friend offer you already have levels it up', () => {
    let s = ensureShop(makeSave({ day: 2, dopamine: 9999, friends: ['nuria'] }));
    s = { ...s, shop: { ...s.shop!, offers: [{ id: 'f1', kind: 'friends', key: 'nuria', sold: false }] } };
    expect(offerCost(s, s.shop!.offers[0])).toBeGreaterThan(0);
    const after = buyOffer(s, 'f1');
    expect(friendLevel(after, 'nuria')).toBe(2);
    expect(after.friends).toEqual(['nuria']);
    expect(after.shop!.offers[0].sold).toBe(true);
  });
});
