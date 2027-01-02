/** Friends (friends.ts): the roster and its aliases, how they score, and the save operations. */
import { makeSave } from '../../../test/fixtures';
import { BASE } from '../balance';
import { collectionEntries } from '../collection';
import { ctxFromSave, finishNight, likeCurrent, nextPost, startNight } from '../engine';
import { FRIEND_ART, OBJECT_ART } from '../../components/friendArt.generated';
import { OBJECTS } from '../objects';
import { addFriend, addFriendWhy, FRIEND_MAP, FriendPostInfo, friendHandle, friendsOn, FRIENDS, friendSellValue, friendText, HandFacts, isLayerFriend, moveFriend, NO_FACTS, sellFriend, withCopies, withRules } from '../friends';
import { ChainPost, scorePot, withHandLevels } from '../hands';
import { migrateSave } from '../storage';
import { Post, SaveData } from '../types';

describe('the roster', () => {
  it('one per category, a dopamine and a Rush friend per filter, rarity and hashtag, then hands, the night, rules and legends', () => {
    expect(FRIENDS.map((f) => f.id)).toEqual([
      'pets.seen.4', 'fitness.seen.4', 'food.seen.4', 'travel.seen.4',
      'bw.seen.20', 'bw.like.6', 'sparkle.seen.20', 'sparkle.like.6', 'goldhour.seen.20', 'goldhour.like.6',
      'doodles.seen.20', 'doodles.like.6', 'glitch.seen.20', 'glitch.like.6', 'instant.seen.20', 'instant.like.6',
      'hyped.seen.20', 'hyped.like.6', 'trending.seen.30', 'trending.like.8', 'viral.seen.40', 'viral.like.12',
      'relatable.seen.20', 'relatable.like.6', 'motivation.seen.20', 'motivation.like.6', 'duet.seen.20', 'duet.like.6',
      'doubledouble.seen.15', 'doubledouble.like.3', 'triple.seen.8', 'triple.like.2', 'tripledouble.like.4', 'quad.like.x1.5', 'penta.like.x3', 'rainbow.like.5',
      'last.like.x2', 'noskips.like.x2', 'layered.like.x1.5', 'first.seen.25', 'repeat.like.x1.5', 'every.4.like.x2', 'melt.seen.40', 'risk.like.3', 'triple.grow.2', 'tripledouble.grow.like.1',
      'skips.seen.1', 'bad.seen.3', 'thin.like.1', 'clout.seen.3', 'clout5.like.2', 'layered.seen.2', 'used.seen.1', 'friends.seen.3', 'joined.like.2', 'levels.seen.3', 'made.seen.3', 'uncommon.like.x1.1', 'used.like.x0.2', 'level.like.x0.2', 'saved.seen.30', 'saved.each.like.3', 'saves.left.seen.8', 'saved.hit.like.x3', 'fifth.like.x2',
      'likes.seen.2', 'firstlike.seen.5', 'liked5.like.x1.5', 'skipped3.like.x1.5',
      'rule.saves.2', 'rule.skips.6', 'rule.likes.5', 'rule.pay.3', 'rule.badpay.1', 'rule.egg.2', 'rule.tripledoublepay.3', 'rule.growpay.1', 'rule.object', 'rule.levelup', 'rule.clean', 'rule.thirdlike.2', 'rule.skipup.2', 'rule.makeover', 'rule.savedup.1', 'rule.backobject', 'rule.backpay.1', 'rule.savedpay.1', 'rule.backagain', 'rule.keepsaves', 'rule.savelayer', 'rule.again', 'rule.copy',
      'ask.remove.2', 'ask.swap.3', 'ask.unlike.2', 'ask.rush.x2', 'ask.anycat.1',
      'ask.back.2', 'ask.snooze.3', 'ask.drive.1', 'ask.trade.1', 'ask.score.2', 'ask.coin.x3', 'ask.stash.1', 'ask.likes.1', 'ask.layer.1', 'ask.copy.1', 'ask.better.1', 'ask.martyr.x4', 'ask.calm.1',
      'rarity.like.x1.5', 'saved.like.x2.5', 'ask.echo.1', 'rule.noboss', 'rule.encore', 'rule.clone',
    ]);
  });

  it('layer friends: dopamine ones are Common, Rush ones Uncommon; every avatar is a different emoji', () => {
    for (const f of FRIENDS.filter(isLayerFriend)) expect(f.rarity).toBe(f.side === 'like' ? 'uncommon' : 'common');
    expect(new Set(FRIENDS.map((f) => f.emoji)).size).toBe(FRIENDS.length);
  });

  it('every filter\'s and every hashtag\'s friends give the same: +20 Dopamine, +6 Rush', () => {
    for (const f of FRIENDS.filter((x) => x.target.kind === 'filter' || x.target.kind === 'seal')) expect([f.id, f.add]).toEqual([f.id, f.side === 'seen' ? 20 : 6]);
  });

  it('every layer friend and every object that changes a post has its picture (the rest show their emoji until drawn)', () => {
    // one not drawn yet: name it here, and in scripts/post-art-prompt.md, Part 3, as the first to make
    const TO_DRAW: string[] = [];
    const bare = [...FRIENDS.filter((f) => isLayerFriend(f) && !FRIEND_ART[f.id]), ...OBJECTS.filter((o) => o.id.startsWith('make.') && !OBJECT_ART[o.id])].map((x) => x.id);
    expect(bare).toEqual(TO_DRAW);
  });

  it('shows as its @name; its text says what it does', () => {
    const f = FRIEND_MAP['pets.seen.4'];
    expect(friendHandle(f)).toBe('@walkies.wes');
    expect(friendText(f)).toBe('When a [type:pets] post scores, I give +4 Dopamine');
    expect(friendText(FRIEND_MAP['viral.like.12'])).toBe('When a [post:viral] post scores, I give +12 Rush');
    expect(friendText(FRIEND_MAP['duet.seen.20'])).toBe('When a [tag:duet] post scores, I give +20 Dopamine');
  });

  it('the Collection lists every friend in its own tab', () => {
    const tab = collectionEntries().filter((e) => e.tab === 'friends');
    expect(tab).toHaveLength(FRIENDS.length);
    expect(tab[0].name).toBe('@walkies.wes');
  });
});

describe('scoring', () => {
  const post = (o: Partial<Post>) => ({ type: 'pets', rarity: 'common', ...o }) as Post;
  const good: FriendPostInfo = { edited: true, category: 'pets' };

  it('in a hand, its kind\'s own first (once, on its first card), then each card\'s own steps, then friends: dopamine friends on the dopamine, Rush friends on the Rush', () => {
    const friends = ['viral.like.12', 'pets.seen.4'].map((id) => FRIEND_MAP[id]);
    const h = scorePot(BASE, { posts: [{ id: 'a', type: 'pets', seen: 5, rarity: 'viral' }, { id: 'b', type: 'pets', seen: 5 }, { id: 'c', type: 'pets', seen: 5 }] }, 0, undefined, friends);
    expect(h.cards[0].map((st) => [st.by.kind === 'friend' ? st.by.hit.id : st.by.kind, st.to, st.delta])).toEqual([
      ['hand', 'chips', 15], ['hand', 'mult', 2], ['seen', 'chips', 5], ['layer', 'mult', 3], ['viral.like.12', 'mult', 12], ['pets.seen.4', 'chips', 4],
    ]);
    expect(h.cards[1].map((st) => st.by.kind)).toEqual(['seen', 'friend']);
    expect(h).toMatchObject({ points: 15 + 3 * (5 + 4), mult: 3 * 2 + 12 });
  });

  it('only matching posts: category, filter, rarity, hashtag', () => {
    const on = (id: string, p: Partial<Post>, info = good) => friendsOn([FRIEND_MAP[id]], post(p), info).length;
    expect(on('pets.seen.4', { type: 'food' }, { edited: true, category: 'food' })).toBe(0);
    expect(on('sparkle.seen.20', { filter: 'sparkle' })).toBe(1);
    expect(on('sparkle.seen.20', { filter: 'goldhour' })).toBe(0);
    expect(on('hyped.like.6', { rarity: 'rare' })).toBe(1);
    expect(on('trending.seen.30', { rarity: 'viral' })).toBe(0);
    expect(on('relatable.seen.20', { seal: 'relatable' })).toBe(1);
    expect(on('motivation.like.6', { seal: 'duet' })).toBe(0);
  });

  it('a wild (Black & White) card counts as its run\'s category; ads and minigames get nothing', () => {
    expect(friendsOn([FRIEND_MAP['food.seen.4']], post({ filter: 'bw' }), { edited: true, category: 'food' })).toHaveLength(1);
    expect(friendsOn([FRIEND_MAP['bw.seen.20']], post({ filter: 'bw' }), { edited: true, category: 'food' })).toHaveLength(1);
    expect(friendsOn([FRIEND_MAP['pets.seen.4']], post({}), { edited: false, category: 'pets' })).toHaveLength(0);
  });

  /** one night of this save, played out */
  function played(save: SaveData) {
    const ctx = ctxFromSave(save);
    let n = startNight(save, 42, ctx);
    n = { ...n, likesLeft: 500 };
    for (let i = 0; i < 40 && !n.ended; i++) {
      n = nextPost(ctx, { ...n, sleepiness: 0 });
      if (i % 2) n = likeCurrent(n, ctx);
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
      const pets = h.types.flatMap((t, r) => Array(h.runSizes[r]).fill(t)).filter((t, k) => t === 'pets' && h.scored[k]).length;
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
    expect(addFriendWhy(s, 'viral.like.12', b)).toBe('No room: sell a friend');
  });

  it('sell: it leaves and pays half its price (at least 1)', () => {
    const s = { ...makeSave({ friends: ['pets.seen.4', 'viral.like.12'] }), clout: 10 };
    const sold = sellFriend(s, 1, b);
    expect(sold.friends).toEqual(['pets.seen.4']);
    expect(sold.clout).toBe(10 + friendSellValue(FRIEND_MAP['viral.like.12'], b));
    expect(friendSellValue(FRIEND_MAP['viral.like.12'], b)).toBe(3);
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

  it('a stored save\'s ×2 friends become the +2 Mult ones (`bw.seen.x2` → `bw.like.6`)', () => {
    expect(migrateSave({ ...makeSave(), friends: ['bw.seen.x2', 'viral.seen.40'] }).friends).toEqual(['bw.like.6', 'viral.seen.40']);
  });

  it('a stored save keeps the friends whose number (and so their alias) changed', () => {
    const old = ['hyped.seen.10', 'hyped.like.2', 'trending.seen.10', 'trending.like.2', 'viral.seen.10', 'viral.like.2', 'duet.seen.10', 'duet.like.2'];
    const now = ['hyped.seen.20', 'hyped.like.6', 'trending.seen.30', 'trending.like.8', 'viral.seen.40', 'viral.like.12', 'duet.seen.20', 'duet.like.6'];
    expect(migrateSave({ ...makeSave(), friends: old }).friends).toEqual(now);
    // (31 Dec 2026: the filters' and hashtags' all the same)
    expect(migrateSave({ ...makeSave(), friends: ['duet.seen.30', 'duet.like.9', 'relatable.seen.25', 'bw.seen.15', 'bw.like.4'] }).friends).toEqual(['duet.seen.20', 'duet.like.6', 'relatable.seen.20', 'bw.seen.20', 'bw.like.6']);
  });
});

describe('friends that look at the hand, the night and the rules', () => {
  const posts = (...types: string[]) => types.map((type, i) => ({ id: `p${i}`, type, seen: 5 }) as ChainPost);
  const TRIPLE = posts('pets', 'pets', 'pets', 'food', 'travel');
  const PAIRS = posts('pets', 'pets', 'food', 'food', 'travel');
  const score = (p: ChainPost[], ids: string[], facts: Partial<HandFacts> = {}) => scorePot(BASE, { posts: p }, 0, undefined, withCopies(ids.map((id) => FRIEND_MAP[id])), { ...NO_FACTS, ...facts });

  it('a hand friend works on its hand only; its numbers come after the last post that scores', () => {
    const plain = score(TRIPLE, []);
    const h = score(TRIPLE, ['triple.seen.8']);
    expect(h.points).toBe(plain.points + 8);
    expect(h.cards.flat().at(-1)!.by).toMatchObject({ kind: 'friend', hit: { id: 'triple.seen.8' } });
    expect(score(PAIRS, ['triple.seen.8']).points).toBe(score(PAIRS, []).points);
    expect(score(PAIRS, ['doubledouble.like.3']).mult).toBe(score(PAIRS, []).mult + 3);
  });

  it('the rainbow friend wants 3 or more categories', () => {
    const by = (p: ChainPost[]) => score(p, ['rainbow.like.5']).mult - score(p, []).mult;
    expect(by(PAIRS)).toBe(5);
    expect(by(TRIPLE)).toBe(5);
    expect(by(posts('pets', 'pets', 'pets', 'food', 'food'))).toBe(0);
  });

  it('bar order counts: + before × beats × before +', () => {
    const facts = { last: true };
    const base = score(TRIPLE, []).mult;
    expect(score(TRIPLE, ['triple.like.2', 'last.like.x2'], facts).mult).toBe((base + 2) * 2);
    expect(score(TRIPLE, ['last.like.x2', 'triple.like.2'], facts).mult).toBe(base * 2 + 2);
    expect(score(TRIPLE, ['last.like.x2']).mult).toBe(base);
  });

  it('night friends count the skips left, bad posts, posts the feed lost, clout and what they grew', () => {
    const p = score(TRIPLE, []);
    expect(score(TRIPLE, ['skips.seen.1'], { skips: 7 }).points).toBe(p.points + 7);
    expect(score(TRIPLE, ['bad.seen.3'], { bad: 2 }).points).toBe(p.points + 6);
    expect(score(TRIPLE, ['clout.seen.3'], { clout: 9 }).points).toBe(p.points + 27);
    expect(score(TRIPLE, ['layered.seen.2'], { layered: 5 }).points).toBe(p.points + 10);
    expect(score(TRIPLE, ['thin.like.1'], { thin: 3 }).mult).toBe(p.mult + 3);
    // (this hand counts too)
    expect(score(TRIPLE, ['triple.grow.2'], { grown: { 'triple.grow.2': 4 } }).points).toBe(p.points + 10);
    // the Full one grows in Rush, and only with a Full
    const full = posts('pets', 'pets', 'pets', 'food', 'food');
    expect(score(full, ['tripledouble.grow.like.1'], { grown: { 'tripledouble.grow.like.1': 2 } }).mult).toBe(score(full, []).mult + 3);
    expect(score(TRIPLE, ['tripledouble.grow.like.1'], { grown: { 'tripledouble.grow.like.1': 2 } }).mult).toBe(p.mult + 2);
    expect(friendText(FRIEND_MAP['tripledouble.grow.like.1'], { 'tripledouble.grow.like.1': 2 })).toBe("When you make a Triple-Double hit, I grow by +1 Rush. I give all I've grown (currently +2)");
  });

  it('rule.again scores the last post 2 more times; rule.copy does what the friend to its right does', () => {
    expect(score(TRIPLE, ['rule.again']).points).toBe(score(TRIPLE, []).points + 5 * BASE.friends.again);
    expect(score(TRIPLE, ['rule.copy', 'triple.seen.8']).points).toBe(score(TRIPLE, []).points + 16);
    expect(score(TRIPLE, ['triple.seen.8', 'rule.copy']).points).toBe(score(TRIPLE, []).points + 8);
  });

  it('extra times add up: #relatable 1, rule.again 2 (and 2 more for its copy); the post itself gives its own again', () => {
    const last = (seal: 'relatable' | undefined, ...ids: string[]) => {
      const five = posts('pets', 'pets', 'pets', 'pets', 'pets').map((q, i) => (i === 4 ? { ...q, seal } : q));
      return score(five, ids).cards[4].filter((st) => st.by.kind === 'seen').map((st) => st.again);
    };
    const again = { friend: 'rule.again' };
    expect(last(undefined)).toEqual([undefined]);
    expect(last('relatable')).toEqual([undefined, { seal: 'relatable' }]);
    expect(last(undefined, 'rule.again')).toEqual([undefined, again, again]);
    expect(last('relatable', 'rule.again')).toEqual([undefined, { seal: 'relatable' }, again, again]);
    expect(last(undefined, 'rule.copy', 'rule.again')).toEqual([undefined, { friend: 'rule.copy' }, { friend: 'rule.copy' }, again, again]);
    expect(friendText(FRIEND_MAP['rule.again'])).toBe('When the last scoring post of a hit scores, I make it score 2 more times');
  });

  it('rules change the night: skips, saves, hands (and no saves)', () => {
    const b = (...ids: string[]) => withRules(BASE, ids.map((id) => FRIEND_MAP[id]));
    expect(b('rule.skips.6').sleep.skips).toBe(BASE.sleep.skips + 6);
    expect(b('rule.saves.2').start.saves).toBe(BASE.start.saves + 2);
    expect(b('rule.likes.5', 'rule.saves.2').start).toMatchObject({ hands: BASE.start.hands + 1, saves: 0 });
    expect(ctxFromSave(makeSave({ friends: ['rule.skips.6'] })).b.sleep.skips).toBe(ctxFromSave(makeSave()).b.sleep.skips + 6);
  });

  it("a level gives its kind of hand more dopamine and Rush, and no other", () => {
    const b = withHandLevels(BASE, { triple: 2 });
    const { dopamine, rush, perLevel } = BASE.hand;
    expect(b.hand.dopamine.triple).toBe(dopamine.triple + 2 * perLevel.triple.dopamine);
    expect(b.hand.rush.triple).toBe(rush.triple + 2 * perLevel.triple.rush);
    expect(b.hand.dopamine.full).toBe(dopamine.full);
  });
});
