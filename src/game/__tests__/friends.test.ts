/** Friends (friends.ts): the roster and its aliases, how they score, and the save operations. */
import { makeSave } from '../../../test/fixtures';
import { BASE } from '../balance';
import { collectionEntries } from '../collection';
import { ctxFromSave, isInteractive, nextPost, startNight } from '../engine';
import { addFriend, addFriendWhy, FRIEND_MAP, FriendPostInfo, friendHandle, friendOps, FRIENDS, friendSellValue, friendsNeedingArt, friendText, moveFriend, sellFriend } from '../friends';
import { migrateSave } from '../storage';
import { Post, SaveData } from '../types';

describe('the roster', () => {
  it('22 friends: one per category, then a +10 and a ×2 friend per filter, rarity and hashtag', () => {
    expect(FRIENDS.map((f) => f.id)).toEqual([
      'pets.seen.4', 'fitness.seen.4', 'food.seen.4', 'travel.seen.4',
      'bw.seen.10', 'bw.seen.x2', 'sparkle.seen.10', 'sparkle.seen.x2', 'goldhour.seen.10', 'goldhour.seen.x2',
      'hyped.seen.10', 'hyped.seen.x2', 'trending.seen.10', 'trending.seen.x2', 'viral.seen.10', 'viral.seen.x2',
      'onrepeat.seen.10', 'onrepeat.seen.x2', 'sponsored.seen.10', 'sponsored.seen.x2', 'duet.seen.10', 'duet.seen.x2',
    ]);
  });

  it('+N friends are Common, ×N friends Uncommon; every avatar is a different emoji', () => {
    for (const f of FRIENDS) expect(f.rarity).toBe(f.x ? 'uncommon' : 'common');
    expect(new Set(FRIENDS.map((f) => f.emoji)).size).toBe(FRIENDS.length);
  });

  it('every friend is still a placeholder emoji (they all need their profile picture)', () => {
    expect(friendsNeedingArt()).toHaveLength(FRIENDS.length);
  });

  it('shows as @alias until it has a name; its text says what it does', () => {
    const f = FRIEND_MAP['pets.seen.4'];
    expect(friendHandle(f)).toBe('@pets.seen.4');
    expect(friendHandle({ ...f, name: 'doglover' })).toBe('@doglover');
    expect(friendText(f)).toBe('[type:pets] posts: [see] +4');
    expect(friendText(FRIEND_MAP['viral.seen.x2'])).toBe('[icon:flame] Viral posts: [see] ×2');
    expect(friendText(FRIEND_MAP['duet.seen.10'])).toBe('[tag:duet] posts: [see] +10');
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

  it('+N adds Points (before the Mult); ×N is a ×Mult step; both on Seen only', () => {
    const { points, xmult } = friendOps([FRIEND_MAP['pets.seen.4'], FRIEND_MAP['viral.seen.x2']], post({ rarity: 'viral' }), good);
    expect(points).toEqual([expect.objectContaining({ stage: 'points', side: 'seen', kind: 'add', value: 4 })]);
    expect(xmult).toEqual([expect.objectContaining({ stage: 'xmult', side: 'seen', kind: 'x', value: 2 })]);
  });

  it('only matching posts: category, filter, rarity, hashtag', () => {
    const ops = (id: string, p: Partial<Post>, info = good) => {
      const o = friendOps([FRIEND_MAP[id]], post(p), info);
      return o.points.length + o.xmult.length;
    };
    expect(ops('pets.seen.4', { type: 'food' }, { edited: true, category: 'food' })).toBe(0);
    expect(ops('sparkle.seen.10', { filter: 'sparkle' })).toBe(1);
    expect(ops('sparkle.seen.10', { filter: 'goldhour' })).toBe(0);
    expect(ops('hyped.seen.x2', { rarity: 'rare' })).toBe(1);
    expect(ops('trending.seen.10', { rarity: 'viral' })).toBe(0);
    expect(ops('onrepeat.seen.10', { seal: 'relatable' })).toBe(1);
    expect(ops('sponsored.seen.x2', { seal: 'duet' })).toBe(0);
  });

  it('a Black & White post has no category; ads and minigames get nothing', () => {
    expect(friendOps([FRIEND_MAP['pets.seen.4']], post({ filter: 'bw' }), { edited: true, category: 'none' }).points).toHaveLength(0);
    expect(friendOps([FRIEND_MAP['bw.seen.10']], post({ filter: 'bw' }), { edited: true, category: 'none' }).points).toHaveLength(1);
    expect(friendOps([FRIEND_MAP['pets.seen.4']], post({}), { edited: false, category: 'pets' }).points).toHaveLength(0);
  });

  /** every post seen in one night of this save */
  function night(save: SaveData): Post[] {
    const ctx = ctxFromSave(save);
    let n = startNight(save, 42, ctx);
    for (let i = 0; i < 40 && !n.ended; i++) n = nextPost(ctx, { ...n, sleepiness: 0 });
    return n.posts.filter((p) => p.seen);
  }

  it('in a night: every good pets post (not Black & White) gets +4 Seen from @pets.seen.4, nothing else does', () => {
    const posts = night(makeSave({ friends: ['pets.seen.4'] }));
    const step = (p: Post) => p.viewSteps.find((s) => s.source.includes('@pets.seen.4'));
    const pets = posts.filter((p) => p.type === 'pets' && p.filter !== 'bw' && isInteractive(p) && !p.playable);
    expect(pets.length).toBeGreaterThan(0);
    for (const p of pets) expect(step(p)?.delta).toBe(4);
    for (const p of posts.filter((x) => !pets.includes(x))) expect(step(p)).toBeUndefined();
  });

  it('in a night: the same posts score more with the friend, the rest the same', () => {
    const without = night(makeSave());
    const withF = night(makeSave({ friends: ['pets.seen.4'] }));
    expect(withF.map((p) => p.id)).toEqual(without.map((p) => p.id));
    withF.forEach((p, i) => {
      const hit = p.viewSteps.some((s) => s.source.includes('@pets.seen.4'));
      if (hit) expect(p.viewReward).toBeGreaterThan(without[i].viewReward);
      else expect(p.viewReward).toBe(without[i].viewReward);
      expect(p.likeReward).toBe(without[i].likeReward);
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
    expect(addFriendWhy(s, 'viral.seen.x2', b)).toBe('No room: sell a friend');
  });

  it('sell: it leaves and pays half its price (at least 1)', () => {
    const s = { ...makeSave({ friends: ['pets.seen.4', 'viral.seen.x2'] }), clout: 10 };
    const sold = sellFriend(s, 1, b);
    expect(sold.friends).toEqual(['pets.seen.4']);
    expect(sold.clout).toBe(10 + friendSellValue(FRIEND_MAP['viral.seen.x2'], b));
    expect(friendSellValue(FRIEND_MAP['viral.seen.x2'], b)).toBe(3);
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
});
