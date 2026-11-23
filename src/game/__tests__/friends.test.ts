/** Friends: you can have each one once (no levels), unfriending gives back the rarity value, order matters. */
import { makeSave, postOf } from '../../../test/fixtures';
import { getBalance } from '../balance';
import { applyLike, applySeen } from '../apps';
import { FRIEND_MAP, friendHooks, friendText } from '../friends';
import { addFriend, buyOffer, ensureShop, friendCandidates, offerCost, unfriend, unfriendValue } from '../shop';

const s0 = { seenCount: 0, likedCount: 0, activeCombos: [], firstOfType: false };

describe('friends', () => {
  it('you can have each friend once: adding one you have does nothing, and it is never offered again', () => {
    const s = addFriend(makeSave({ friends: [] }), 'friends-like');
    expect(s.friends).toEqual(['friends-like']);
    expect(addFriend(s, 'friends-like')).toBe(s);
    expect(friendCandidates(s).map((f) => f.id)).not.toContain('friends-like');
  });

  it('effects and texts have no level', () => {
    const post = postOf({ type: 'friends' });
    expect(applyLike(friendHooks(['friends-like']), 10, post, s0)).toBe(12);
    expect(applyLike(friendHooks(['friends-like']), 10, postOf({ type: 'food' }), s0)).toBe(10);
    expect(applySeen(friendHooks(['food-see']), 2, postOf({ type: 'food' }), s0)).toBe(4);
    expect(friendText(FRIEND_MAP.plug)).toBe('+1 [icon:heart] every night');
    expect(friendHooks(['plug'])[0].label).toBe(`${FRIEND_MAP.plug.avatar} ${FRIEND_MAP.plug.title}`);
  });

  it('unfriending gives back the rarity value (legends like rares)', () => {
    const b = getBalance('normal').friends.unfriendValue;
    const s = makeSave({ friends: ['jetset-see', 'dad'] });
    expect(unfriendValue(s, 'jetset-see')).toBe(b.uncommon);
    expect(unfriendValue(s, 'dad')).toBe(b.rare);
    expect(unfriend(s, 'jetset-see').dopamine).toBe(s.dopamine + b.uncommon);
  });

  it('a shop offer of a friend you have can\'t be bought', () => {
    let s = ensureShop(makeSave({ day: 2, dopamine: 9999, friends: ['memes-see'] }));
    s = { ...s, shop: { ...s.shop!, offers: [{ id: 'f1', kind: 'friends', key: 'memes-see', sold: false }] } };
    const cost = offerCost(s, s.shop!.offers[0]);
    const after = buyOffer(s, 'f1');
    expect(after.friends).toEqual(['memes-see']);
    if (cost !== null) expect(after.dopamine).toBe(s.dopamine);
  });
});

describe('your dad', () => {
  it('has no category: takes no share of any post', () => {
    const { takesShareOf } = require('../friends');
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
