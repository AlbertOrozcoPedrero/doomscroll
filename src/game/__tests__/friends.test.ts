/** Friends (friends.ts): the roster and its aliases, how they score, and the save operations. */
import { makeSave } from '../../../test/fixtures';
import { BASE } from '../balance';
import { collectionEntries } from '../collection';
import { ctxFromSave, finishNight, likeCurrent, nextPost, startNight } from '../engine';
import { FRIEND_ART, OBJECT_ART } from '../../components/friendArt.generated';
import { OBJECTS } from '../objects';
import { addFriend, addFriendWhy, FRIEND_MAP, FriendPostInfo, friendHandle, friendsOn, FRIENDS, friendSellValue, friendText, moveFriend, sellFriend } from '../friends';
import { scorePot } from '../hands';
import { migrateSave } from '../storage';
import { Post, SaveData } from '../types';

describe('the roster', () => {
  it('22 friends: one per category, then a +10 chips and a +2 Mult friend per filter, rarity and hashtag', () => {
    expect(FRIENDS.map((f) => f.id)).toEqual([
      'pets.seen.4', 'fitness.seen.4', 'food.seen.4', 'travel.seen.4',
      'bw.seen.10', 'bw.like.2', 'sparkle.seen.10', 'sparkle.like.2', 'goldhour.seen.10', 'goldhour.like.2',
      'hyped.seen.10', 'hyped.like.2', 'trending.seen.10', 'trending.like.2', 'viral.seen.10', 'viral.like.2',
      'relatable.seen.10', 'relatable.like.2', 'motivation.seen.10', 'motivation.like.2', 'duet.seen.10', 'duet.like.2',
    ]);
  });

  it('chips friends are Common, Mult friends Uncommon; every avatar is a different emoji', () => {
    for (const f of FRIENDS) expect(f.rarity).toBe(f.side === 'like' ? 'uncommon' : 'common');
    expect(new Set(FRIENDS.map((f) => f.emoji)).size).toBe(FRIENDS.length);
  });

  it('every friend and every object has its picture', () => {
    expect(FRIENDS.filter((f) => !FRIEND_ART[f.id])).toEqual([]);
    expect(OBJECTS.filter((o) => !OBJECT_ART[o.id])).toEqual([]);
  });

  it('shows as @alias until it has a name; its text says what it does', () => {
    const f = FRIEND_MAP['pets.seen.4'];
    expect(friendHandle(f)).toBe('@pets.seen.4');
    expect(friendHandle({ ...f, name: 'doglover' })).toBe('@doglover');
    expect(friendText(f)).toBe('[type:pets] posts: +4 dopamine');
    expect(friendText(FRIEND_MAP['viral.like.2'])).toBe('[icon:flame] Viral posts: +2 Rush');
    expect(friendText(FRIEND_MAP['duet.seen.10'])).toBe('[tag:duet] posts: +10 dopamine');
  });

  it('the Collection lists every friend in its own tab', () => {
    const tab = collectionEntries().filter((e) => e.tab === 'friends');
    expect(tab).toHaveLength(FRIENDS.length);
    expect(tab[0].name).toBe('@pets.seen.4');
  });
});

describe('scoring', () => {
  const post = (o: Partial<Post>) => ({ type: 'pets', rarity: 'common', ...o }) as Post;
  const good: FriendPostInfo = { edited: true, category: 'pets' };

  it('in a hand, its kind\'s Rush first (once, on its first card), then each card\'s own steps, then friends: dopamine friends on the dopamine, Rush friends on the Rush', () => {
    const friends = ['viral.like.2', 'pets.seen.4'].map((id) => FRIEND_MAP[id]);
    const h = scorePot(BASE, { posts: [{ id: 'a', type: 'pets', seen: 5, rarity: 'viral' }, { id: 'b', type: 'pets', seen: 5 }, { id: 'c', type: 'pets', seen: 5 }] }, 0, undefined, friends);
    expect(h.cards[0].map((st) => [st.by.kind === 'friend' ? st.by.hit.id : st.by.kind, st.to, st.delta])).toEqual([
      ['hand', 'mult', 2], ['seen', 'chips', 5], ['layer', 'mult', 3], ['viral.like.2', 'mult', 2], ['pets.seen.4', 'chips', 4],
    ]);
    expect(h.cards[1].map((st) => st.by.kind)).toEqual(['seen', 'friend']);
    expect(h).toMatchObject({ points: 3 * (5 + 4), mult: 3 * 2 + 2 });
  });

  it('only matching posts: category, filter, rarity, hashtag', () => {
    const on = (id: string, p: Partial<Post>, info = good) => friendsOn([FRIEND_MAP[id]], post(p), info).length;
    expect(on('pets.seen.4', { type: 'food' }, { edited: true, category: 'food' })).toBe(0);
    expect(on('sparkle.seen.10', { filter: 'sparkle' })).toBe(1);
    expect(on('sparkle.seen.10', { filter: 'goldhour' })).toBe(0);
    expect(on('hyped.like.2', { rarity: 'rare' })).toBe(1);
    expect(on('trending.seen.10', { rarity: 'viral' })).toBe(0);
    expect(on('relatable.seen.10', { seal: 'relatable' })).toBe(1);
    expect(on('motivation.like.2', { seal: 'duet' })).toBe(0);
  });

  it('a wild (Black & White) card counts as its run\'s category; ads and minigames get nothing', () => {
    expect(friendsOn([FRIEND_MAP['food.seen.4']], post({ filter: 'bw' }), { edited: true, category: 'food' })).toHaveLength(1);
    expect(friendsOn([FRIEND_MAP['bw.seen.10']], post({ filter: 'bw' }), { edited: true, category: 'food' })).toHaveLength(1);
    expect(friendsOn([FRIEND_MAP['pets.seen.4']], post({}), { edited: false, category: 'pets' })).toHaveLength(0);
  });

  /** one night of this save, played out */
  function played(save: SaveData) {
    const ctx = ctxFromSave(save);
    let n = startNight(save, 42, ctx);
    n = { ...n, handsLeft: 99 };
    for (let i = 0; i < 40 && !n.ended; i++) {
      n = nextPost(ctx, { ...n, sleepiness: 0 });
      if (i % 4 === 3) n = likeCurrent(n, ctx);
    }
    return finishNight(ctx, { ...n, ended: 'asleep' });
  }

  it('in a night: a friend leaves the posts alone and fires in the pots, on each card it fits', () => {
    const without = played(makeSave());
    const withF = played(makeSave({ friends: ['pets.seen.4'] }));
    const hands = withF.hands ?? [];
    expect(hands.map((h) => h.postIds)).toEqual((without.hands ?? []).map((h) => h.postIds));
    expect(hands.some((h) => h.types.includes('pets'))).toBe(true);
    hands.forEach((h, i) => {
      const hits = h.cards.flat().filter((st) => st.by.kind === 'friend');
      const pets = h.types.flatMap((t, r) => Array(h.runSizes[r]).fill(t)).filter((t) => t === 'pets').length;
      expect(hits.length).toBeGreaterThanOrEqual(pets);
      expect(h.total).toBeGreaterThanOrEqual(without.hands![i].total);
      if (pets) expect(h.total).toBeGreaterThan(without.hands![i].total);
    });
  });
});

describe('the save', () => {
  const b = BASE;

  it('a new run has no friends', () => {
    expect(makeSave().friends).toEqual([]);
  });

  it('add: at the end of the bar, once each, up to the slots', () => {
    let s = makeSave();
    s = addFriend(s, 'pets.seen.4', b);
    s = addFriend(s, 'food.seen.4', b);
    expect(s.friends).toEqual(['pets.seen.4', 'food.seen.4']);
    expect(addFriendWhy(s, 'pets.seen.4', b)).toBe('Already a friend');
    expect(addFriend(s, 'pets.seen.4', b)).toBe(s);
    expect(addFriendWhy(s, 'nobody', b)).toBe('Unknown friend');
    for (const f of FRIENDS.slice(4, 4 + b.friends.slots - 2)) s = addFriend(s, f.id, b);
    expect(s.friends).toHaveLength(b.friends.slots);
    expect(addFriendWhy(s, 'viral.like.2', b)).toBe('No room: sell a friend');
  });

  it('sell: it leaves and pays half its price (at least 1)', () => {
    const s = { ...makeSave({ friends: ['pets.seen.4', 'viral.like.2'] }), clout: 10 };
    const sold = sellFriend(s, 1, b);
    expect(sold.friends).toEqual(['pets.seen.4']);
    expect(sold.clout).toBe(10 + friendSellValue(FRIEND_MAP['viral.like.2'], b));
    expect(friendSellValue(FRIEND_MAP['viral.like.2'], b)).toBe(3);
    expect(friendSellValue(FRIEND_MAP['pets.seen.4'], b)).toBe(2);
    expect(sellFriend(s, 5, b)).toBe(s);
  });

  it('move: bar order is scoring order', () => {
    const s = makeSave({ friends: ['a', 'b', 'c'] as string[] });
    expect(moveFriend(s, 0, 2).friends).toEqual(['b', 'c', 'a']);
    expect(moveFriend(s, 0, 9)).toBe(s);
  });

  it('a stored save keeps its friends and drops ones the game no longer has', () => {
    const m = migrateSave({ ...makeSave(), friends: ['pets.seen.4', 'gone.seen.1'] });
    expect(m.friends).toEqual(['pets.seen.4']);
  });

  it('a stored save\'s ×2 friends become the +2 Mult ones (`bw.seen.x2` → `bw.like.2`)', () => {
    expect(migrateSave({ ...makeSave(), friends: ['bw.seen.x2', 'viral.seen.10'] }).friends).toEqual(['bw.like.2', 'viral.seen.10']);
  });
});
