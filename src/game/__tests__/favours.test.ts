/** Friends you ask for something, so many times a target (favours.ts) */
import { makeSave } from '../../../test/fixtures';
import { BadKind, badOf, dealtThisPass, startingDeck } from '../deck';
import { applyResult, Ctx, ctxFromSave, finishNight, likeCurrent, nextPost, paySeals, potNow, putBack, savesLeft, settle, skipsLeft, startNight, toggleSave, upcomingPosts } from '../engine';
import { askFriend, asksLeft, askWhy } from '../favours';
import { FRIENDS, friendsOf, friendText, FRIEND_MAP, ownIds } from '../friends';
import { tradedObject } from '../objects';
import { mulberry32 } from '../rng';
import { BossId, DeckCard, NightState, SaveData } from '../types';

const ALL = FRIENDS.filter((f) => f.target.kind === 'favour').map((f) => f.id);
const pets = startingDeck(1).filter((c) => c.type !== 'ads').map((c): DeckCard => ({ ...c, type: 'pets' }));
const begin = (friends: string[], deck = pets, more: Partial<SaveData> = {}, seed = 3) => {
  const save = makeSave({ friends, deck, ...more });
  const ctx = ctxFromSave(save);
  return { save, ctx, n: startNight(save, seed, ctx) };
};
const on = (n: NightState) => n.posts[n.index];
const like = (ctx: Ctx, n: NightState, k = 1) => {
  for (let i = 0; i < k; i++) n = nextPost(ctx, likeCurrent(n, ctx));
  return n;
};
/** On screen: a bad post of this kind, after doing `first` on each post before it */
function atBad(kind: BadKind, friends: string[], first: (ctx: Ctx, n: NightState, i: number) => NightState) {
  const bad = startingDeck(1).find((c) => badOf(c) === kind)!;
  const deck = [...pets.slice(0, 7), bad];
  // (a seed that deals it after 2 to 3 posts)
  const seed = Array.from({ length: 200 }, (_, i) => i).find((s) => {
    const { ctx, n } = begin(friends, deck, {}, s);
    const at = upcomingPosts(ctx, n, 7).findIndex((p) => p.bad);
    return at === 1 || at === 2;
  })!;
  const g = begin(friends, deck, {}, seed);
  let n = g.n;
  let before = n;
  for (let i = 0; !on(n).bad; i++) n = nextPost(g.ctx, (before = first(g.ctx, n, i)));
  return { ...g, n, before, bad };
}

it('says how often, and the next target has them all again', () => {
  expect(ALL.map((id) => friendText(FRIEND_MAP[id]))).toMatchInlineSnapshot(`
[
  "Twice per target, you can ask me to remove the bad post on screen until the target ends, and undo what it did",
  "Three times per target, you can ask me to swap the next two posts",
  "Twice per target, you can ask me to take back your last [like:Like], if its hit hasn't scored yet",
  "Once per target, you can ask me to give ×2 Rush on your next hit",
  "Once per target, you can ask me to make the post on screen count as any category until the target ends",
  "Twice per target, you can ask me to bring back the last post you [skip:Skipped]",
  "Three times per target, you can ask me to move the post on screen 5 posts further down, without using a [skip:Skip]",
  "Once per target, you can ask me to [skip:Skip] the next 3 posts without using your [skip:Skips]",
  "Once per target, you can ask me to swap your last object for a random one",
  "Twice per target, you can ask me to score your hit now, with the posts it has",
  "Once per target, you can ask me for a 50% chance of ×3 Rush on your next hit. If it fails, it gets ×0.5 Rush",
  "Once per target, you can ask me to move your last [like:Liked] post from your hit to your [save:Saves], and give you the [like:Like] back",
  "Once per target, you can ask me to give you 3 [like:Likes] for 5 [skip:Skips]",
  "Once per target, you can ask me to give the post on screen a random rarity, filter or hashtag until the target ends",
  "Once per target, you can ask me to put a copy of the post on screen next. It leaves your feed when the target ends",
  "Once per target, you can ask me to make your next hit count as one kind better, up to a Penta",
  "You can ask me to give ×4 Rush on your next hit, but then I unfollow you when the target ends",
  "Once per target, you can ask me to block the boss until your next hit scores",
  "Once per target, you can ask me to do the same favor as the friend to my right",
]
`);
  const { ctx, n } = begin(['ask.swap.3']);
  let m = n;
  for (const left of [2, 1, 0]) expect(asksLeft((m = askFriend(ctx, m, 'ask.swap.3')), 'ask.swap.3')).toBe(left);
  expect(askWhy(ctx, m, 'ask.swap.3')).toBe('You can ask me again on the next target');
  expect(askFriend(ctx, m, 'ask.swap.3')).toBe(m);
  expect(asksLeft(startNight(makeSave({ friends: ['ask.swap.3'], deck: pets })), 'ask.swap.3')).toBe(3);
});

it('swap: the next two posts change places, and the first of them is still to come in your feed', () => {
  const { ctx, n } = begin(['ask.swap.3']);
  const [a, b, c] = upcomingPosts(ctx, n, 3);
  const m = askFriend(ctx, n, 'ask.swap.3');
  expect(upcomingPosts(ctx, m, 3).map((p) => p.id)).toEqual([b.id, a.id, c.id]);
  const next = nextPost(ctx, m);
  expect(on(next).id).toBe(b.id);
  expect([dealtThisPass(next).has(a.card!), dealtThisPass(next).has(b.card!)]).toEqual([false, true]);
  const two = nextPost(ctx, next);
  expect(on(two).id).toBe(a.id);
  expect(dealtThisPass(two).has(a.card!)).toBe(true);
  expect(on(nextPost(ctx, two)).id).toBe(c.id);
});

describe('remove', () => {
  const ID = 'ask.remove.2';
  const justLike = (ctx: Ctx, n: NightState) => likeCurrent(n, ctx);

  it('only a bad post', () => {
    const { ctx, n } = begin([ID]);
    expect(askWhy(ctx, n, ID)).toBe("This isn't a bad post");
  });
  it('an Ad gives its place in the hit back', () => {
    const { ctx, n, before } = atBad('ad', [ID], justLike);
    expect(n.pot!.posts.some((p) => p.dead)).toBe(true);
    const m = askFriend(ctx, n, ID);
    expect(m.pot!.posts).toEqual(before.pot!.posts);
    expect([on(m).bad, m.index]).toEqual([undefined, n.index + 1]);
  });
  it('the post your ex took is in your hit again', () => {
    const { ctx, n, before } = atBad('ex', [ID], justLike);
    expect(n.pot!.posts.length).toBe(before.pot!.posts.length - 1);
    const m = askFriend(ctx, n, ID);
    expect(m.pot!.posts).toEqual(before.pot!.posts);
  });
  it('an ex with nothing to take did nothing: it can’t be asked', () => {
    const { ctx, n } = atBad('ex', [ID], (_c, m) => m);
    expect(askWhy(ctx, n, ID)).toBe("It isn't doing anything to you");
    expect(askFriend(ctx, n, ID)).toBe(n);
  });
  it('the posts Clickbait threw back are in your saves again, and no longer in the feed', () => {
    const { ctx, n, before } = atBad('clickbait', [ID], (c, m) => toggleSave(c, m));
    expect(n.saved!.length).toBeLessThan(before.saved!.length);
    const m = askFriend(ctx, n, ID);
    const ids = before.saved!.map((p) => p.id).sort();
    expect(m.saved!.map((p) => p.id).sort()).toEqual(ids);
    expect(m.posts.slice(m.index).some((p) => ids.includes(p.id))).toBe(false);
    expect(m.savesUsed).toBe(before.savesUsed);
    m.posts.forEach((p, i) => expect(p.index).toBe(i));
  });
  it('Rage bait lets you like again', () => {
    const { ctx, n } = atBad('ragebait', [ID], (_c, m) => m);
    expect(n.noLikes).toBeGreaterThan(0);
    const m = askFriend(ctx, n, ID);
    expect(m.noLikes).toBeUndefined();
    expect(likeCurrent(m, ctx).likedCount).toBe(1);
  });
  it('it doesn’t come back when the feed starts again; another time it does', () => {
    const { ctx, n, bad } = atBad('ragebait', [ID], (_c, m) => m);
    const later = (m: NightState) => upcomingPosts(ctx, m, 24).filter((p) => p.card === bad.id).length;
    expect(later(n)).toBeGreaterThan(1);
    expect(later(askFriend(ctx, n, ID))).toBe(0);
  });
});

describe('take a like back', () => {
  const ID = 'ask.unlike.2';
  it('the like is yours again, its post out of the hit, its card as it was', () => {
    const deck = pets.map((c) => ({ ...c, likes: 1, likedOn: 1 }));
    const { ctx, n } = begin([ID], deck, { day: 3 });
    const liked = likeCurrent(n, ctx);
    const m = askFriend(ctx, liked, ID);
    expect(m.deck).toEqual(n.deck);
    expect([m.likesLeft, m.likedCount, m.pot!.posts.length, on(m).liked]).toEqual([n.likesLeft, 0, 0, false]);
    // (still on screen: you can like it again)
    expect(likeCurrent(m, ctx).pot!.posts.map((p) => p.id)).toEqual([on(n).id]);
  });
  it('again: the one before it; none left: it says why', () => {
    const { ctx, n } = begin([ID, 'ask.unlike.2~2']);
    expect(askWhy(ctx, n, ID)).toBe("You haven't [like:Liked] anything yet");
    const two = like(ctx, n, 2);
    const m = askFriend(ctx, askFriend(ctx, two, ID), ID);
    expect([m.pot!.posts.length, m.likesLeft]).toEqual([0, n.likesLeft]);
    expect(askWhy(ctx, like(ctx, { ...n, target: 1e9 }, 5), ID)).toBe('Your last hit has scored already');
  });
  it('the clout a friend paid for it goes back, so it can’t be paid twice', () => {
    const deck = pets.map((c) => ({ ...c, likes: 2 }));
    const { ctx, n, save } = begin([ID, 'rule.thirdlike.2'], deck, { clout: 10 });
    const liked = likeCurrent(n, ctx);
    const paid = paySeals(save, liked);
    expect(paid.clout).toBe(12);
    const m = askFriend(ctx, liked, ID);
    const back = paySeals(paid, m);
    expect(back.clout).toBe(10);
    expect(paySeals(back, likeCurrent(m, ctx)).clout).toBe(12);
  });
  it('one your ex took: you get the like, and the post can’t be had back too', () => {
    const friends = [ID, 'ask.remove.2'];
    const { ctx, n } = atBad('ex', friends, (c, m, i) => (i ? m : likeCurrent(m, c)));
    expect(n.pot!.posts.length).toBe(0);
    const m = askFriend(ctx, n, ID);
    expect(m.likesLeft).toBe(n.likesLeft + 1);
    expect(askWhy(ctx, m, 'ask.remove.2')).toBe("It isn't doing anything to you");
  });
});

it('×2 Rush: on the next hit, seen before it scores, and only that one', () => {
  const ID = 'ask.rush.x2';
  const { ctx, n } = begin([ID]);
  const four = like(ctx, n, 4);
  const asked = askFriend(ctx, four, ID);
  expect(potNow(ctx, asked)!.mult).toBe(potNow(ctx, four)!.mult * 2);
  const ten = like(ctx, { ...asked, target: 1e9 }, 6);
  const plain = like(ctx, { ...four, target: 1e9 }, 6);
  expect(ten.hands!.map((h) => h.mult)).toEqual([plain.hands![0].mult * 2, plain.hands![1].mult]);
  expect(ten.promised).toBeUndefined();
});

describe('the feed', () => {
  it('bring back: the last post you skipped is on screen, the one you were on comes next; each comes back once', () => {
    const ID = 'ask.back.2';
    const { ctx, n } = begin([ID]);
    expect(askWhy(ctx, n, ID)).toBe("You haven't [skip:Skipped] anything yet");
    const m = nextPost(ctx, nextPost(ctx, n));
    const back = askFriend(ctx, m, ID);
    expect([on(back).id, upcomingPosts(ctx, back, 1)[0].id]).toEqual([m.posts[1].id, on(m).id]);
    expect(skipsLeft(ctx, back)).toBe(skipsLeft(ctx, m));
    expect(on(askFriend(ctx, back, ID)).id).toBe(m.posts[0].id);
    expect(likeCurrent(back, ctx).likedCount).toBe(1);
  });
  it('further down: it comes again 5 posts later, and no skip is used', () => {
    const ID = 'ask.snooze.3';
    const { ctx, n } = begin([ID]);
    const next = upcomingPosts(ctx, n, 6).map((p) => p.id);
    const m = askFriend(ctx, n, ID);
    expect([on(m).id, ...upcomingPosts(ctx, m, 6).map((p) => p.id)]).toEqual([...next.slice(0, 5), on(n).id, next[5]]);
    expect([skipsLeft(ctx, m), m.skipped ?? 0]).toEqual([skipsLeft(ctx, n), 0]);
    expect(askWhy(ctx, likeCurrent(n, ctx), ID)).toBe('You [like:Liked] it already');
    expect(askWhy(ctx, toggleSave(ctx, n), ID)).toBe("It's in your saves");
  });
  it('skip 3 for free: they count as skipped, and the post on screen stays', () => {
    const ID = 'ask.drive.1';
    const { ctx, n } = begin([ID, 'ask.back.2']);
    const next = upcomingPosts(ctx, n, 4).map((p) => p.id);
    const m = askFriend(ctx, n, ID);
    expect([on(m).id, upcomingPosts(ctx, m, 1)[0].id]).toEqual([on(n).id, next[3]]);
    expect([m.skipped, m.sleepiness]).toEqual([3, n.sleepiness]);
    // (the last of them can be brought back, and it's seen then)
    const back = askFriend(ctx, m, 'ask.back.2');
    expect([on(back).id, on(back).seen, back.seenCount]).toEqual([next[2], true, n.seenCount + 1]);
  });
  it('skip 3: a bad post among them does nothing', () => {
    const ID = 'ask.drive.1';
    const { ctx, before } = atBad('ad', [ID], (c, m) => likeCurrent(m, c));
    const m = askFriend(ctx, before, ID);
    expect(m.pot).toEqual(before.pot);
    expect(m.skipped).toBe((before.skipped ?? 0) + 2);
  });
  it('a copy: it comes next, and leaves your feed when the target ends', () => {
    const { save, ctx, n } = begin(['ask.copy.1']);
    const m = askFriend(ctx, n, 'ask.copy.1');
    const next = upcomingPosts(ctx, m, 1)[0];
    expect([next.type, next.card]).toEqual([on(n).type, m.added![0].id]);
    expect(finishNight(ctx, { ...m, ended: 'target', earned: 1e9 }).deck!.map((c) => c.id)).toEqual(save.deck.map((c) => c.id));
  });
  it('a random layer: on the post until the target ends, then its card is as it was', () => {
    const plain = pets.map((c): DeckCard => ({ id: c.id, type: c.type, rarity: 'common' }));
    const { ctx, n } = begin(['ask.layer.1', 'ask.copy.1'], plain);
    const layers = (x: { rarity: string; filter?: string; seal?: string }) => [x.rarity !== 'common', !!x.filter, !!x.seal].filter(Boolean).length;
    const one = askFriend(ctx, n, 'ask.layer.1');
    // (asked again, as the one to its left would: another layer)
    const two = askFriend(ctx, { ...one, asked: {} }, 'ask.layer.1');
    expect([layers(on(n)), layers(on(one)), layers(on(two))]).toEqual([0, 1, 2]);
    // (a copy of it has them for this target only, too)
    const after = finishNight(ctx, { ...askFriend(ctx, two, 'ask.copy.1'), ended: 'target', earned: 1e9 }).deck!;
    expect(after).toEqual(plain);
  });
});

describe('the hit', () => {
  it('score now: with the posts it has, and the next one starts', () => {
    const ID = 'ask.score.2';
    const { ctx, n } = begin([ID]);
    expect(askWhy(ctx, n, ID)).toBe('Your hit is empty');
    const three = like(ctx, { ...n, target: 1e9 }, 3);
    const m = askFriend(ctx, three, ID);
    expect([m.hands!.map((h) => h.id), m.pot, m.likesLeft]).toEqual([['triple'], undefined, three.likesLeft]);
    expect(m.earned).toBe(potNow(ctx, three)!.total);
    // it can beat the target
    expect(askFriend(ctx, { ...three, target: 1 }, ID).ended).toBe('target');
  });
  it('one kind better: the next hit, only that one; a Penta stays a Penta', () => {
    const ID = 'ask.better.1';
    const { ctx, n } = begin([ID]);
    const four = askFriend(ctx, like(ctx, { ...n, target: 1e9 }, 4), ID);
    expect(potNow(ctx, four)!.id).toBe('five');
    expect(like(ctx, four, 1).hands!.map((h) => h.id)).toEqual(['five']);
    const three = askFriend(ctx, like(ctx, n, 3), ID);
    expect(potNow(ctx, three)!.id).toBe('full');
  });
  it('the coin: ×3 or ×0.5, about as often, the same each time you look', () => {
    const ID = 'ask.coin.x3';
    const got = Array.from({ length: 200 }, (_, k) => {
      const { ctx, n } = begin([ID], pets, {}, k);
      const m = askFriend(ctx, n, ID);
      expect(askFriend(ctx, n, ID)).toEqual(m);
      return m.promised![ID].x;
    });
    const { ctx, n } = begin([ID]);
    const asked = askFriend(ctx, n, ID);
    expect(askWhy(ctx, asked, ID)).toBe(`×${asked.promised![ID].x} Rush on your next hit`);
    expect([...new Set(got)].sort()).toEqual([0.5, 3]);
    expect(got.filter((x) => x === 3).length).toBeGreaterThan(75);
    expect(got.filter((x) => x === 3).length).toBeLessThan(125);
  });
  it('×4, and it unfollows you when the target ends', () => {
    const ID = 'ask.martyr.x4';
    const { save, ctx, n } = begin([ID, 'pets.seen.4']);
    const four = like(ctx, n, 4);
    const m = askFriend(ctx, four, ID);
    expect(potNow(ctx, m)!.mult).toBe(potNow(ctx, four)!.mult * 4);
    const end = (x: NightState) => applyResult(save, finishNight(ctx, { ...x, ended: 'target', earned: 1e9 }));
    expect(end(m).friends).toEqual(['pets.seen.4']);
    expect(end(m).lastPayout!.news).toEqual([{ friend: ID, left: true }]);
    expect(end(four).friends).toEqual([ID, 'pets.seen.4']);
  });
  it('to your saves: the last liked post, and the like is yours again', () => {
    const ID = 'ask.stash.1';
    const { ctx, n } = begin([ID]);
    const two = like(ctx, n, 2);
    const m = askFriend(ctx, two, ID);
    expect([m.pot!.posts.length, m.likesLeft, m.saved!.map((p) => p.id), savesLeft(ctx, m)]).toEqual([1, two.likesLeft + 1, [two.posts[1].id], savesLeft(ctx, two) - 1]);
    expect(likeCurrent(putBack(ctx, m, 0), ctx).pot!.posts.length).toBe(2);
    expect(askWhy(ctx, { ...two, savesUsed: 99 }, ID)).toBe('No saves left on this target');
  });
});

it('3 likes for 5 skips: only with 5 left', () => {
  const ID = 'ask.likes.1';
  const { ctx, n } = begin([ID]);
  const m = askFriend(ctx, n, ID);
  expect([m.likesLeft - n.likesLeft, skipsLeft(ctx, n) - skipsLeft(ctx, m)]).toEqual([3, 5]);
  let few = n;
  while (skipsLeft(ctx, few) >= 5) few = nextPost(ctx, few);
  expect(askWhy(ctx, few, ID)).toBe('You need 5 [skip:Skips]');
});

it('an object for another: your last one, never for the same', () => {
  const ID = 'ask.trade.1';
  expect(askWhy(begin([ID]).ctx, begin([ID]).n, ID)).toBe('You have no objects');
  for (let k = 0; k < 40; k++) {
    const { save, ctx, n } = begin([ID], pets, { objects: ['make.hyped', 'make.bw'] }, k);
    const got = tradedObject(save, n, askFriend(ctx, n, ID), ctx.b)!;
    expect(got.objects).toEqual(['make.hyped', got.id]);
    expect(got.id).not.toBe('make.bw');
  }
});

describe('block the boss', () => {
  const ID = 'ask.calm.1';
  /** a target with this boss */
  const against = (boss: BossId, friends = [ID], more: Partial<SaveData> = {}) => {
    for (const day of [3, 6, 9, 24]) for (let seed = 1; seed < 200; seed++) {
      const g = begin(friends, pets, { day, seed, bossOrder: [], ...more });
      if (g.n.boss === boss) return { ...g, n: { ...g.n, target: 1e9 } };
    }
    throw new Error(boss);
  };
  it('its rules stop until your next hit scores, then they are back', () => {
    const { save, ctx, n } = against('loweffort');
    const m = settle(save, ctx, askFriend(ctx, n, ID));
    expect([m.ctx.b.tonight, !!ctx.b.tonight]).toEqual([undefined, true]);
    expect(askWhy(m.ctx, { ...m.night, asked: {} }, ID)).toBe('The boss is blocked already');
    const scored = settle(save, m.ctx, like(m.ctx, m.night, 5));
    expect([scored.night.hands!.length, scored.night.calm, scored.ctx.b.tonight]).toEqual([1, undefined, ctx.b.tonight]);
  });
  it('Old News: you can like those posts meanwhile, and not after', () => {
    const deck = pets.map((c) => ({ ...c, likes: 1, likedOn: 5 }));
    const g = against('oldnews', [ID], { deck, day: 6 });
    expect(on(g.n).old).toBe(true);
    const m = settle(g.save, g.ctx, askFriend(g.ctx, g.n, ID));
    expect(likeCurrent(m.night, m.ctx).likedCount).toBe(1);
    const after = settle(g.save, m.ctx, like(m.ctx, m.night, 5));
    expect(upcomingPosts(after.ctx, after.night, 3).every((p) => p.old)).toBe(true);
  });
  it('Sore Thumb: your skips are back meanwhile; the ones you used stay used', () => {
    const { save, ctx, n } = against('sorethumb');
    const two = nextPost(ctx, nextPost(ctx, n));
    const m = settle(save, ctx, askFriend(ctx, two, ID));
    expect(skipsLeft(m.ctx, m.night)).toBe(m.ctx.b.sleep.skips - 2);
    expect(skipsLeft(ctx, two)).toBe(ctx.b.sleep.skips - 2);
  });
  it('says why it can’t', () => {
    const none = begin([ID]);
    expect(askWhy(none.ctx, none.n, ID)).toBe("There's no boss on this target");
    const late = against('adbreak');
    expect(askWhy(late.ctx, late.n, ID)).toBe("It's too late to block this boss");
  });
});

describe('the favor of the friend to its right', () => {
  const ID = 'ask.echo.1';
  it('as its own, and the other keeps theirs', () => {
    const { ctx, n } = begin([ID, 'ask.rush.x2']);
    const four = like(ctx, n, 4);
    const m = askFriend(ctx, four, ID);
    expect(potNow(ctx, m)!.mult).toBe(potNow(ctx, four)!.mult * 2);
    expect([asksLeft(m, ID), asksLeft(m, 'ask.rush.x2')]).toEqual([0, 1]);
    expect(potNow(ctx, askFriend(ctx, m, 'ask.rush.x2'))!.mult).toBe(potNow(ctx, four)!.mult * 4);
  });
  it('its price too: it’s the one that unfollows you', () => {
    const { ctx, n } = begin([ID, 'ask.martyr.x4']);
    expect(askFriend(ctx, n, ID).gone).toEqual([ID]);
  });
  it('none to its right, or one that does no favors: it says so', () => {
    for (const friends of [[ID], [ID, 'pets.seen.4'], ['ask.rush.x2', ID]]) {
      const { ctx, n } = begin(friends);
      expect(askWhy(ctx, n, ID)).toBe("The friend to my right doesn't do favors");
    }
  });
});

it('any category: it makes a Penta with 4 posts of another, until the target ends', () => {
  const ID = 'ask.anycat.1';
  const deck = pets.map((c, i) => ({ ...c, type: i % 2 ? ('food' as const) : c.type }));
  const { ctx, n } = begin([ID], deck);
  let m = n;
  const main = on(m).type;
  while ((m.pot?.posts.length ?? 0) < 4) m = nextPost(ctx, on(m).type === main ? likeCurrent(m, ctx) : m);
  while (on(m).type === main) m = nextPost(ctx, m);
  const other = on(m);
  const asked = askFriend(ctx, m, ID);
  expect(likeCurrent(asked, ctx).hands![0].id).toBe('five');
  expect(likeCurrent(m, ctx).hands![0].id).toBe('four');
  // (saved and brought back, or liked first and asked then: the same)
  expect(likeCurrent(putBack(ctx, nextPost(ctx, toggleSave(ctx, asked)), 0), ctx).hands![0].id).toBe('five');
  const first = askFriend(ctx, likeCurrent(n, ctx), ID);
  expect(first.pot!.posts[0].wild).toBe(true);
  // its card doesn't keep it
  expect(asked.deck).toEqual(m.deck);
  expect(askWhy(ctx, { ...asked, asked: {} }, ID)).toBe('It counts as any category already');
  expect(other.any).toBeUndefined();
});

describe('who can be asked', () => {
  it('a copy of one does nothing: you can’t ask it', () => {
    const own = friendsOf({ friends: ['rule.copy', 'ask.swap.3'] });
    expect(own).toHaveLength(2);
    const { ctx, n } = begin(['rule.copy', 'ask.rush.x2']);
    expect(asksLeft(n, 'rule.copy')).toBe(0);
    expect(askFriend(ctx, n, 'rule.copy')).toBe(n);
  });
  it('two of the same each have their own: ×2 and ×2', () => {
    const ids = ownIds(['ask.rush.x2', 'ask.rush.x2']);
    const { ctx, n } = begin(ids);
    const one = like(ctx, n, 2);
    const both = ids.reduce((m, id) => askFriend(ctx, m, id), one);
    expect(potNow(ctx, both)!.mult).toBe(potNow(ctx, one)!.mult * 4);
  });
  it('one a boss has switched off says so', () => {
    const { ctx, n } = begin(['ask.swap.3']);
    const off = { ...ctx, b: { ...ctx.b, tonight: { ...ctx.b.tonight, friendsOff: 1 } } } as Ctx;
    expect(askWhy(off, n, 'ask.swap.3')).toBe("The boss won't let me right now");
    expect(askFriend(off, n, 'ask.swap.3')).toBe(n);
  });
  it('not once the target is over', () => {
    const { ctx, n } = begin(['ask.swap.3']);
    expect(askWhy(ctx, { ...n, ended: 'hands' }, 'ask.swap.3')).toBe('This target is over');
  });
});

/** What a player could tell apart: the night, but the count of favours, the log, and posts made in advance */
const felt = (ctx: Ctx, n: NightState) => {
  const { asked: _a, eventLog: _e, posts: _p, ...rest } = n;
  return JSON.stringify({ ...rest, on: n.posts[n.index], next: n.ended ? 0 : upcomingPosts(ctx, n, 4) });
};

it('random targets: one that can be asked always changes something, one that can’t always says why and isn’t used up', () => {
  const could: Record<string, number> = {};
  const whys = new Set<string>();
  for (let k = 0; k < 120; k++) {
    const rng = mulberry32(k);
    // (one that does the favour of the friend to its right: a different one each time)
    const others = ALL.filter((id) => id !== 'ask.echo.1');
    const friends = [...others.slice(0, k % others.length), 'ask.echo.1', ...others.slice(k % others.length)];
    let save = makeSave({ seed: k, day: 1 + (k % 24), friends, deck: startingDeck(k), objects: ['make.bw'] });
    let ctx = ctxFromSave(save);
    let n = startNight(save, k, ctx);
    n = { ...n, target: 1e9 };
    const likes = n.likesLeft;
    let more = 0;
    for (let g = 0; g < 160 && !n.ended; g++) {
      for (const id of ALL) {
        const why = askWhy(ctx, n, id);
        const m = askFriend(ctx, n, id);
        if (why !== null) {
          expect(why.length).toBeGreaterThan(5);
          whys.add(why);
          expect(m).toBe(n);
          continue;
        }
        expect(asksLeft(m, id)).toBe(asksLeft(n, id) - 1);
        expect(felt(ctx, m)).not.toBe(felt(ctx, n));
        could[id] = (could[id] ?? 0) + 1;
        if (rng() < 0.1) {
          if (m.likesLeft === n.likesLeft + 3) more += 3;
          const got = tradedObject(save, n, m, ctx.b);
          if (got) ctx = ctxFromSave((save = { ...save, objects: got.objects }), n.calm);
          ({ ctx, night: n } = settle(save, ctx, m));
          // the feed is whole, and nothing is in two places
          n.posts.forEach((p, i) => expect(p.index).toBe(i));
          if (!n.ended) expect(n.posts[n.index + 1]).toBeDefined();
          const ahead = n.posts.slice(n.index + 1).map((p) => p.id);
          expect(new Set(ahead).size).toBe(ahead.length);
          expect((n.saved ?? []).filter((p) => ahead.includes(p.id) && p.id !== on(n).id)).toEqual([]);
          expect(n.pot?.posts.length ?? 0).toBeLessThan(ctx.b.hand.size);
          expect(n.likesLeft + n.likedCount).toBe(likes + more);
        }
        if (n.ended) break;
      }
      if (n.ended) break;
      const r = rng();
      if (r < 0.4) n = likeCurrent(n, ctx);
      else if (r < 0.55) n = toggleSave(ctx, n);
      else if (r < 0.65) n = putBack(ctx, n, 0);
      ({ ctx, night: n } = settle(save, ctx, n));
      if (rng() < 0.9) n = nextPost(ctx, n);
      ({ ctx, night: n } = settle(save, ctx, n));
    }
  }
  for (const id of ALL) expect([id, (could[id] ?? 0) > 20]).toEqual([id, true]);
  expect(whys.size).toBeGreaterThan(6);
});
