/** Object packs: the shop offer, opening one, the per-kind post limits (balance), using objects on deck cards, and make.delete. */
import { makeSave } from '../../../test/fixtures';
import { ART_IDS } from '../artIds.generated';
import { BASE } from '../balance';
import { startingDeck } from '../deck';
import { applyObject, applyObjectWhy, Ctx, ctxFromSave, finishNight, likeCurrent, nextPost, startNight } from '../engine';
import { newFriendSet } from '../friendShop';
import { applyOwned, applyOwnedWhy, applyPack, applyPackWhy, buyObjectPack, buyObjectPackWhy, closeObjectPack, maxPosts, objectPackCost, objectTexts, packPosts, picksLeft, rollObjectPack } from '../objectPack';
import { OBJECT_MAP, OBJECTS } from '../objects';
import { pinDeckArt } from '../postArt';
import { ensureShop } from '../shop';
import { migrateSave } from '../storage';
import { DeckCard, NightState, ObjectPackKind, ObjectPackSize, SaveData } from '../types';

const deck = startingDeck(7);
const morning = (o: Partial<SaveData> = {}) => ensureShop(makeSave({ day: 3, clout: 50, deck, ...o }));

/** A save with a pack of `size` open, holding these objects and the first 6 cards of the deck */
function opened(size: ObjectPackSize, objects: string[], o: Partial<SaveData> = {}, kind?: ObjectPackKind): SaveData {
  const s = morning(o);
  return { ...s, objectPack: { id: 'p1', size, ...(kind ? { kind } : {}), objects, posts: (s.deck ?? []).slice(0, 6).map((c) => c.id), used: [], changed: [] } };
}
const card = (s: SaveData, id: string) => s.deck!.find((c) => c.id === id)!;
const ids = (s: SaveData, n: number, skip = 0) => packPosts(s).slice(skip, skip + n).map((c) => c.id);

describe('the shop offers a pack', () => {
  it('the "Amazin\' offer" row has two packs; Refresh rolls them again', () => {
    const s = morning();
    expect(s.shop!.objectPacks).toHaveLength(BASE.objects.packs.offers);
    expect(Object.keys(BASE.objects.packs.sizes)).toContain(s.shop!.objectPacks![0].size);
    const again = newFriendSet({ ...s, clout: 99 });
    expect(again.shop!.objectPacks).toHaveLength(BASE.objects.packs.offers);
    expect(again.shop!.objectPacks![0].id).not.toBe(s.shop!.objectPacks![0].id);
  });

  it('a shop from before packs gets its pack row', () => {
    const s = morning();
    const { objectPacks: _drop, ...shop } = s.shop!;
    expect(ensureShop({ ...s, shop }).shop!.objectPacks).toHaveLength(BASE.objects.packs.offers);
  });

  it('buying pays and opens it: its objects (all different) and 6 posts from your feed', () => {
    const s = morning();
    const offer = s.shop!.objectPacks![0];
    const b = buyObjectPack(s, offer.id);
    expect(b.clout).toBe(s.clout - objectPackCost(s, offer.size));
    expect(b.shop!.objectPacks![0].sold).toBe(true);
    const p = b.objectPack!;
    expect(p.objects).toHaveLength(BASE.objects.packs.sizes[offer.size].objects);
    expect(new Set(p.objects).size).toBe(p.objects.length);
    expect(p.objects.every((id) => OBJECT_MAP[id])).toBe(true);
    expect(p.posts).toHaveLength(6);
    expect(p.posts.every((id) => deck.some((c) => c.id === id))).toBe(true);
    // it doesn't take a slot in your bar
    expect(b.objects).toEqual(s.objects);
    // one at a time, and not twice
    expect(buyObjectPackWhy(b, offer.id)).toBe('Opened');
  });

  it('the same run, day and offer draw the same pack', () => {
    const s = morning();
    expect(rollObjectPack(s, 'x', '2of5')).toEqual(rollObjectPack(s, 'x', '2of5'));
  });

  it("can't be bought without the clout", () => {
    const s = morning({ clout: 0 });
    expect(buyObjectPackWhy(s, s.shop!.objectPacks![0].id)).toBe('Not enough clout');
  });
});

describe('how many posts an object takes (balance objects.maxPosts)', () => {
  it('category 3, filter 2, delete 1, hashtag 1, rarity 1', () => {
    expect(maxPosts(OBJECT_MAP['make.food'], BASE)).toBe(3);
    expect(maxPosts(OBJECT_MAP['make.sparkle'], BASE)).toBe(2);
    expect(maxPosts(OBJECT_MAP['make.delete'], BASE)).toBe(1);
    expect(maxPosts(OBJECT_MAP['make.duet'], BASE)).toBe(1);
    expect(maxPosts(OBJECT_MAP['make.viral'], BASE)).toBe(1);
  });

  it('make.food on 3 posts is fine; make.sparkle on the same 3 is not', () => {
    const s = opened('1of3', ['make.food', 'make.sparkle', 'make.viral']);
    const three = ids(s, 3);
    expect(applyPackWhy(s, 0, three)).toBeNull();
    expect(applyPackWhy(s, 1, three)).toBe('Glitter Bomb takes up to 2');
    expect(applyPackWhy(s, 1, three.slice(0, 2))).toBeNull();
    expect(applyPackWhy(s, 2, three.slice(0, 2))).toBe('Viral Energy takes 1 post');
    expect(applyPackWhy(s, 2, [])).toBe('Pick a post');
    expect(applyPackWhy(s, 2, ['nope'])).toBe('Not in this pack');
  });

  it('the numbers live in the balance: change one and the rule follows', () => {
    const b = { ...BASE, objects: { ...BASE.objects, maxPosts: { ...BASE.objects.maxPosts, filter: 3 } } };
    expect(maxPosts(OBJECT_MAP['make.sparkle'], b)).toBe(3);
  });
});

describe('using a pack', () => {
  it('a category object turns the posts into that category: each gets a different picture of it', () => {
    const base = opened('1of3', ['make.food', 'make.sparkle', 'make.viral']);
    const picked = packPosts(base).filter((c) => c.type !== 'food').slice(0, 3).map((c) => c.id);
    const next = applyPack(base, 0, picked);
    for (const id of picked) expect(card(next, id).type).toBe('food');
    // and they give more dopamine from then on
    for (const id of picked) expect(card(next, id).bonus ?? 0).toBe(BASE.objects.typeBonus);
    for (const id of picked) expect(ART_IDS.food).toContain(card(next, id).pic);
    expect(new Set(picked.map((id) => card(next, id).pic)).size).toBe(3);
    expect(next.objectPack!.changed).toEqual(picked);
    expect(picksLeft(next)).toBe(0);
    expect(applyPackWhy(next, 1, picked.slice(0, 1))).toBe('All used');
    // the rest of the feed is as it was
    expect(next.deck!.filter((c) => !picked.includes(c.id))).toEqual(base.deck!.filter((c) => !picked.includes(c.id)));
  });

  it('a plain post that gets its first layer gets a picture and keeps it; one with a picture keeps its own', () => {
    const base = opened('1of3', ['make.sparkle', 'make.food', 'make.viral']);
    const [a, b] = ids(base, 2).map((id) => card(base, id));
    const withPic: DeckCard = { ...b, rarity: 'rare', pic: ART_IDS[b.type]?.[0] };
    const s = { ...base, deck: base.deck!.map((c) => (c.id === b.id ? withPic : c)) };
    const next = applyPack(s, 0, [a.id, b.id]);
    expect(card(next, a.id).filter).toBe('sparkle');
    if (ART_IDS[a.type]?.length) expect(ART_IDS[a.type]).toContain(card(next, a.id).pic);
    expect(card(next, b.id)).toEqual({ ...withPic, filter: 'sparkle' });
  });

  it('a 2 of 5 pack stays open after the first use; the used object is spent', () => {
    const s = opened('2of5', ['make.viral', 'make.sparkle', 'make.food', 'make.duet', 'make.bw']);
    const one = applyPack(s, 0, ids(s, 1));
    expect(one.objectPack).toBeTruthy();
    expect(picksLeft(one)).toBe(1);
    expect(applyPackWhy(one, 0, ids(s, 1, 1))).toBe('Used');
    const two = applyPack(one, 3, ids(s, 1, 1));
    expect(card(two, ids(s, 1, 1)[0]).seal).toBe('duet');
    expect(picksLeft(two)).toBe(0);
    expect(closeObjectPack(two).objectPack).toBeNull();
  });

  it('refuses when every post picked has it already, a category too', () => {
    const s = opened('1of3', ['make.food', 'make.sparkle', 'make.viral']);
    const [a] = ids(s, 1);
    const has = { ...s, deck: s.deck!.map((c) => (c.id === a ? { ...c, type: 'food' as const, filter: 'sparkle' as const } : c)) };
    expect(applyPackWhy(has, 1, [a])).toBe('It has that already');
    expect(applyPackWhy(has, 0, [a])).toBe('It has that already');
  });

  it('a bad post can\'t be turned into another category; deleting it is fine', () => {
    const s0 = morning();
    // a pack that deals a bad post and a good one
    const bad = s0.deck!.find((c) => c.type === 'ads')!;
    const good = s0.deck!.find((c) => c.type === 'pets')!;
    const s = { ...s0, objectPack: { id: 'p1', size: '1of3' as ObjectPackSize, objects: ['make.food', 'make.delete', 'make.viral'], posts: [bad.id, good.id], used: [], changed: [] } };
    expect(applyPackWhy(s, 0, [bad.id])).toBe('Not on a bad post');
    expect(applyPackWhy(s, 0, [good.id])).toBeNull();
    expect(applyPackWhy(s, 1, [bad.id])).toBeNull();
    expect(applyPack(s, 1, [bad.id]).deck!.some((c) => c.id === bad.id)).toBe(false);
  });

  it('make.delete takes 1 post out of your feed', () => {
    const s = opened('1of3', ['make.delete', 'make.sparkle', 'make.viral']);
    const [one] = ids(s, 1);
    expect(applyPackWhy(s, 0, ids(s, 2))).toBe('Unpost Shredder takes 1 post');
    const next = applyPack(s, 0, [one]);
    expect(next.deck).toHaveLength(deck.length - 1);
    expect(next.deck!.some((c) => c.id === one)).toBe(false);
    expect(packPosts(next)).toHaveLength(5);
  });

  it('one of your own objects works on the pack\'s posts too: same limits; it leaves your bar, the pack\'s picks stay', () => {
    const s = opened('1of3', ['make.food', 'make.sparkle', 'make.viral'], { objects: ['make.duet', 'make.sparkle'] });
    const [a, b, c] = ids(s, 3);
    expect(applyOwnedWhy(s, 1, [a, b, c])).toBe('Glitter Bomb takes up to 2');
    expect(applyOwnedWhy(s, 0, [])).toBe('Pick a post');
    expect(applyOwnedWhy(s, 5, [a])).toBe('Pick an object');
    const next = applyOwned(s, 1, [a, b]);
    expect(card(next, a).filter).toBe('sparkle');
    expect(card(next, b).filter).toBe('sparkle');
    expect(next.objects).toEqual(['make.duet']);
    expect(picksLeft(next)).toBe(1);
    expect(next.objectPack!.used).toEqual([]);
    // no pack open: no posts to use it on
    expect(applyOwnedWhy(closeObjectPack(s), 0, [a])).toBe('No posts here');
  });

  it('with no pack open, your objects that need no post can be used', () => {
    const s = { ...closeObjectPack(opened('1of3', ['make.food', 'make.sparkle', 'make.viral'], { objects: ['make.duet', 'double.clout', 'level.tripledouble'] })), clout: 6 };
    expect([0, 1, 2].map((i) => applyOwnedWhy(s, i, []))).toEqual(['No posts here', null, null]);
    const paid = applyOwned(s, 1, []);
    expect([paid.clout, paid.objects, paid.objectPack ?? null]).toEqual([12, ['make.duet', 'level.tripledouble'], null]);
    expect(applyOwned(paid, 1, []).handLevels?.full).toBe((s.handLevels?.full ?? 0) + 1);
    expect(applyOwned(s, 0, [])).toBe(s);
    // (posts of a pack: not without one)
    for (const o of OBJECTS.filter((x) => x.gives.kind === 'pack')) expect(applyOwnedWhy({ ...s, objects: [o.id] }, 0, [])).toBe('No posts here');
  });

  it('a save keeps its open pack; one with objects the game no longer has loses it', () => {
    const s = opened('1of3', ['make.food', 'make.sparkle', 'make.viral']);
    expect(migrateSave(JSON.parse(JSON.stringify(s))).objectPack).toEqual(s.objectPack);
    const bad = { ...s, objectPack: { ...s.objectPack!, objects: ['make.nothing'] } };
    expect(migrateSave(JSON.parse(JSON.stringify(bad))).objectPack).toBeNull();
  });
});

describe('make.delete at night: only the post on screen, gone at once', () => {
  it('on to the next post, for free; the feed loses it when the night ends', () => {
    const save = makeSave({ deck, objects: ['make.delete'] });
    const ctx = ctxFromSave(save);
    let n = startNight(save, 42, ctx);
    n = nextPost(ctx, { ...n, sleepiness: 0 });
    const post = n.posts[n.index];
    expect(applyObjectWhy(ctx, n, 'make.delete')).toBeNull();
    const after = applyObject(ctx, n, 'make.delete');
    expect(after.deleted).toEqual([post.card]);
    expect([after.index, after.seenCount, after.sleepiness, after.skipped]).toEqual([n.index + 1, n.seenCount + 1, n.sleepiness, n.skipped]);
    expect(after.posts[after.index].id).toBe(n.posts[n.index + 1].id);
    expect(after.posts[after.index + 1]).toBeDefined();
    expect(after.earned).toBe(n.earned);
    const r = finishNight(ctx, { ...after, ended: 'asleep' });
    expect(r.deck).toHaveLength(deck.length - 1);
    expect(r.deck!.some((c) => c.id === post.card)).toBe(false);
  });
});

describe('the kinds of pack', () => {
  /** the open pack shows posts of several categories */
  const mixed = (s: SaveData): SaveData => ({ ...s, objectPack: { ...s.objectPack!, posts: ['pets', 'fitness', 'food', 'travel', 'ads'].map((t) => deck.find((c) => c.type === t)!.id) } });

  it('each holds only its own objects, all different; a hands pack has no posts', () => {
    const s = morning();
    for (let i = 0; i < 30; i++) {
      const hands = rollObjectPack(s, `h${i}`, '1of3', 'hands');
      expect(hands.objects.every((id) => OBJECT_MAP[id].only === 'hands')).toBe(true);
      expect(new Set(hands.objects).size).toBe(3);
      const dark = rollObjectPack(s, `d${i}`, '1of5', 'dark');
      expect(dark.objects.every((id) => OBJECT_MAP[id].only === 'dark')).toBe(true);
      expect(rollObjectPack(s, `o${i}`, '1of5').objects.every((id) => !OBJECT_MAP[id].only)).toBe(true);
    }
    expect(rollObjectPack(s, 'x', '1of3', 'hands').posts).toEqual([]);
  });

  it('a level: no posts needed, and none allowed for', () => {
    const s = opened('1of3', ['level.tripledouble', 'level.two', 'level.penta'], {}, 'hands');
    expect(maxPosts(OBJECT_MAP['level.tripledouble'], BASE)).toBe(0);
    expect(applyPackWhy(s, 0, [])).toBeNull();
    const next = applyPack(s, 0, []);
    expect(next.handLevels).toEqual({ full: 1 });
    expect(picksLeft(next)).toBe(0);
    expect(next.deck).toEqual(s.deck);
  });

  it('purge.4 takes 4 of its posts out of the feed and pays; swap.3 takes 1 and adds 3 with a layer', () => {
    const s = opened('1of3', ['purge.4', 'swap.3', 'mix.one'], {}, 'dark');
    const purged = applyPack(s, 0, []);
    expect(purged.deck).toHaveLength(deck.length - BASE.objects.purge.posts);
    expect(purged.clout).toBe(s.clout + BASE.objects.purge.clout);
    const swapped = applyPack(s, 1, []);
    expect(swapped.deck).toHaveLength(deck.length - 1 + BASE.objects.swapPosts);
    const added = swapped.deck!.filter((c) => !deck.some((d) => d.id === c.id));
    expect(added).toHaveLength(BASE.objects.swapPosts);
    expect(added.every((c) => c.rarity !== 'common' || c.filter || c.seal)).toBe(true);
  });

  it('mix.one turns its good posts into one category, bad ones stay', () => {
    const s = mixed(opened('1of3', ['purge.4', 'swap.3', 'mix.one'], {}, 'dark'));
    const good = s.objectPack!.posts.filter((id) => card(s, id).type !== 'ads');
    const next = applyPack(s, 2, []);
    expect(new Set(good.map((id) => card(next, id).type)).size).toBe(1);
    expect(card(next, s.objectPack!.posts.at(-1)!).type).toBe('ads');
  });

  it('copy.2 adds 2 posts like the one picked, each with a name of its own; glow.up stays on the card', () => {
    const s = opened('1of3', ['copy.2', 'glow.up', 'level.all'], {}, 'dark');
    const id = s.objectPack!.posts.find((p) => card(s, p).type !== 'ads')!;
    const next = applyPack(s, 0, [id]);
    expect(next.deck).toHaveLength(deck.length + 2);
    expect(new Set(next.deck!.map((c) => c.id)).size).toBe(deck.length + 2);
    expect(card(applyPack(s, 1, [id]), id).bonus).toBe(BASE.objects.bonus);
  });

  it('the jackpots (level.all, find.legend) are in few dark packs', () => {
    const s = morning();
    const packs = Array.from({ length: 400 }, (_, i) => rollObjectPack(s, `j${i}`, '1of3', 'dark').objects);
    const share = packs.filter((p) => p.includes('level.all') || p.includes('find.legend')).length / packs.length;
    expect(share).toBeGreaterThan(0);
    expect(share).toBeLessThan(0.16);
  });

  it('every object in the game can be used from a pack', () => {
    for (const o of OBJECTS) {
      const s = mixed(opened('1of3', [o.id, 'make.viral', 'make.duet'], { clout: 5, friends: ['pets.seen.4'], lastObject: 'make.viral', made: { full: 1 } }));
      const pick = maxPosts(o, BASE) ? s.objectPack!.posts.filter((p) => !applyPackWhy(s, 0, [p])).slice(0, 1) : [];
      expect([o.id, applyPackWhy(s, 0, pick)]).toEqual([o.id, null]);
      expect(applyPack(s, 0, pick)).not.toBe(s);
    }
  });
});

describe('a copy at night: the very next post, and in your feed for good', () => {
  const start = (objects: string[]) => {
    const save = makeSave({ deck, objects });
    const ctx = ctxFromSave(save);
    const good = (n: NightState) => n.posts[n.index].type !== 'ads';
    let n = nextPost(ctx, { ...startNight(save, 42, ctx), sleepiness: 0 });
    while (!good(n)) n = nextPost(ctx, { ...n, sleepiness: 0 });
    return { ctx, n };
  };
  const on = (n: NightState) => n.posts[n.index];
  const walk = (ctx: Ctx, n: NightState, k: number) => Array.from({ length: k }, () => on((n = nextPost(ctx, { ...n, sleepiness: 0 }))).card);

  it.each([['copy.1', 1], ['copy.2', 2]] as const)('%s: %d of the same category, with their own cards and pictures; then the feed goes on as it was', (id, k) => {
    const { ctx, n } = start([id]);
    const after = applyObject(ctx, n, id);
    expect(on(after)).toEqual(on(n));
    const copies = after.posts.slice(n.index + 1, n.index + 1 + k);
    expect(copies.map((p) => [p.type, !!p.seen, !!p.liked])).toEqual(Array(k).fill([on(n).type, false, false]));
    expect(new Set([on(n), ...copies].map((p) => p.pic)).size).toBe(k + 1);
    expect(new Set(after.posts.map((p) => p.id)).size).toBe(after.posts.length);
    expect(after.posts.every((p, i) => p.index === i)).toBe(true);
    expect(walk(ctx, after, 60)).toEqual([...copies.map((p) => p.card), ...walk(ctx, n, 60 - k)]);
    const liked = likeCurrent(nextPost(ctx, likeCurrent(after, ctx)), ctx);
    expect(liked.pot!.posts).toHaveLength((n.pot?.posts.length ?? 0) + 2);
    const r = finishNight(ctx, { ...liked, ended: 'asleep' });
    expect(r.deck!.filter((c) => copies.some((p) => p.card === c.id))).toHaveLength(k);
  });

  it('objects work on a copy too, and it keeps what they gave', () => {
    const { ctx, n } = start(['copy.1']);
    let c = nextPost(ctx, applyObject(ctx, n, 'copy.1'));
    const id = on(c).card!;
    const feed = c.posts.length;
    c = applyObject(ctx, applyObject(ctx, c, 'make.viral'), 'glow.up');
    expect([on(c).card, on(c).rarity, on(c).viewReward]).toEqual([id, 'viral', on(n).viewReward + ctx.b.objects.bonus]);
    const type = on(c).type === 'food' ? 'pets' : 'food';
    c = applyObject(ctx, c, `make.${type}`);
    expect([on(c).card, on(c).type]).toEqual([id, type]);
    expect(c.posts.length).toBeGreaterThanOrEqual(feed);
    expect(c.deck).toHaveLength(deck.length);
    const twice = applyObject(ctx, c, 'copy.1');
    expect(twice.posts[twice.index + 1]).toMatchObject({ type, rarity: 'viral' });
    const kept = finishNight(ctx, { ...twice, ended: 'asleep' }).deck!;
    expect(kept.find((x) => x.id === id)).toMatchObject({ type, rarity: 'viral', bonus: ctx.b.objects.bonus + ctx.b.objects.typeBonus });
    expect(kept).toHaveLength(deck.length + 2);
    // deleted: gone, and never in your feed
    const gone = applyObject(ctx, c, 'make.delete');
    expect(gone.index).toBe(c.index + 1);
    expect(finishNight(ctx, { ...gone, ended: 'asleep' }).deck).toHaveLength(deck.length);
  });
});

describe('a feed pack', () => {
  const many = Array.from({ length: 400 }, (_, i) => rollObjectPack(morning({ seed: i + 1 }), 'x', '2of5', 'posts').cards!).flat();
  const gives = (c: DeckCard) => BASE.categories[c.type as 'pets'].view[0] + (c.bonus ?? 0);

  it('new posts of every category, 5 to 50 dopamine, the more the rarer; some with layers, some plain', () => {
    const count = (v: number) => many.filter((c) => gives(c) === v).length;
    expect([...new Set(many.map(gives))].sort((a, z) => a - z)).toEqual([5, 10, 15, 20, 25, 30, 35, 40, 45, 50]);
    expect(count(5)).toBeGreaterThan(count(20));
    expect(count(20)).toBeGreaterThan(count(35));
    expect(count(35)).toBeGreaterThan(count(50));
    expect(new Set(many.map((c) => c.type)).size).toBe(4);
    for (const has of [(c: DeckCard) => c.rarity !== 'common', (c: DeckCard) => !!c.filter, (c: DeckCard) => !!c.seal]) {
      expect(many.filter(has).length / many.length).toBeGreaterThan(0.2);
      expect(many.filter(has).length / many.length).toBeLessThan(0.3);
    }
  });

  it('the ones you add join your feed as they are, each with a picture of its own; the rest are lost', () => {
    const s = morning({ deck: pinDeckArt(deck, 7) });
    const open = { ...s, objectPack: rollObjectPack(s, 'x', '2of5', 'posts') };
    expect(open.objectPack.cards).toHaveLength(5);
    const one = applyPack(open, 3, []);
    expect(one.deck).toHaveLength(deck.length + 1);
    expect(one.deck![deck.length]).toEqual(open.objectPack.cards![3]);
    expect(applyPackWhy(one, 3, [])).toBe('Used');
    const two = applyPack(one, 0, []);
    expect(picksLeft(two)).toBe(0);
    expect(applyPack(two, 1, [])).toBe(two);
    const pics = two.deck!.filter((c) => c.type !== 'ads').map((c) => c.pic);
    expect(pics.every(Boolean)).toBe(true);
    expect(new Set(pics).size).toBe(pics.length);
    expect(new Set(two.deck!.map((c) => c.id)).size).toBe(two.deck!.length);
    expect(closeObjectPack(two).deck).toBe(two.deck);
    // (the app closed with it open: it's still there)
    expect(migrateSave(JSON.parse(JSON.stringify(one))).objectPack).toEqual(one.objectPack);
  });

  it('its dopamine counts at night', () => {
    const c: DeckCard = { id: 'pets-x1', type: 'pets', rarity: 'common', bonus: 45 };
    const { night } = (() => { const s = makeSave({ day: 3, deck: [c] }); return { night: startNight(s) }; })();
    expect(night.posts[0].viewReward).toBe(50);
  });
});

describe('what an object says it does', () => {
  const says = (id: string) => objectTexts(OBJECT_MAP[id], BASE).map((l) => `${l.label}: ${l.text}`);

  it('one that changes posts: in the feed and in a pack, with the same number of posts', () => {
    expect(says('make.relatable')).toEqual(['In the feed: The post on screen gets [tag:relatable] for the rest of the run', 'In a pack: Pick 1 post: it gets [tag:relatable] for the rest of the run']);
    expect(says('glow.up')).toEqual([
      'In the feed: The post on screen and the next good one give +20 Dopamine more for the rest of the run',
      'In a pack: Pick up to 2 posts: they give +20 Dopamine more for the rest of the run',
    ]);
  });

  it('the rest say one thing', () => {
    for (const id of ['level.two', 'double.clout', 'purge.4']) expect(says(id)).toHaveLength(1);
  });
});
