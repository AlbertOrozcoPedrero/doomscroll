/** Objects: the roster, using one on the post on screen (the engine re-scores it), and the shop's "Amazin' offer" row. */
import { makeSave } from '../../../test/fixtures';
import { BASE } from '../balance';
import { deckOrder, FILTER_IDS, SEAL_IDS, startingDeck, SUITS } from '../deck';
import { applyObject, applyObjectWhy, applyResult, ctxFromSave, Ctx, finishNight, likeCurrent, nextPost, putBack, startNight, toggleSave } from '../engine';
import { ART_IDS } from '../artIds.generated';
import { FRIEND_MAP, FRIENDS } from '../friends';
import { buyObject, buyObjectWhy, objectCost, rollSuggestions, sellObjectAt } from '../friendShop';
import { giveCard, isPostGives, LOOSE_OBJECTS, OBJECT_MAP, OBJECTS, ObjectGives, objectSellValue } from '../objects';
import { runUse, runUseWhy, useResult } from '../objectUse';
import { ensureShop } from '../shop';
import { migrateSave } from '../storage';
import { NightState, SaveData, TypeId } from '../types';
import { createNightStore } from '../../state/nightStore';

describe('the roster', () => {
  it('has one object per rarity, hashtag, filter and category, then the ones for posts, your run, hands packs and dark packs', () => {
    const gives = (kind: ObjectGives['kind']) => OBJECTS.filter((o) => o.gives.kind === kind).map((o) => ('id' in o.gives ? o.gives.id : '')).sort();
    expect(gives('rarity')).toEqual(['rare', 'trending', 'viral']);
    expect(gives('seal')).toEqual([...SEAL_IDS].sort());
    expect(gives('filter')).toEqual([...FILTER_IDS].sort());
    expect(gives('type')).toEqual([...SUITS].sort());
    expect(OBJECTS.map((o) => o.id)).toEqual([
      'make.hyped', 'make.trending', 'make.viral', 'make.relatable', 'make.motivation', 'make.duet', 'make.bw', 'make.sparkle', 'make.goldhour', 'make.doodles', 'make.glitch', 'make.instant',
      'make.pets', 'make.fitness', 'make.food', 'make.travel', 'make.delete',
      'glow.up', 'copy.1', 'layer.random', 'copy.last', 'cash.friends', 'level.two', 'double.clout', 'find.objects', 'find.friend',
      'level.plain', 'level.doubledouble', 'level.triple', 'level.tripledouble', 'level.quad', 'level.penta', 'level.most',
      'copy.2', 'purge.4', 'mix.one', 'swap.3', 'find.rare', 'slot.friend', 'up.friend', 'level.all', 'find.legend',
    ]);
  });
});

/** Plays a night up to its first post at or after `from` that an object can be used on */
function playTo(save: SaveData, from: number, ok: (ctx: Ctx, n: NightState) => boolean = () => true): { ctx: Ctx; n: NightState } {
  const ctx = ctxFromSave(save);
  let n = startNight(save, 42, ctx);
  while (!n.ended && (n.index < from || !ok(ctx, n))) n = nextPost(ctx, { ...n, sleepiness: 0 });
  return { ctx, n };
}
const cur = (n: NightState) => n.posts[n.index];
const usable = (id: string) => (ctx: Ctx, n: NightState) => !applyObjectWhy(ctx, n, id);

describe('using an object on the post on screen', () => {
  // The honest check: a post given an effect by an object scores exactly as if its deck card had it all along
  it.each(OBJECTS.filter((o) => isPostGives(o.gives) || o.gives.kind === 'bonus').map((o) => o.id))('%s: the post scores as if its card always had it', (id) => {
    const o = OBJECT_MAP[id];
    const save = makeSave();
    const { ctx, n } = playTo(save, 3, usable(id));
    const used = applyObject(ctx, n, id);
    expect(used).not.toBe(n);

    // the same night, with that card holding the effect from the start
    const card = cur(n).card!;
    const had = makeSave({ deck: save.deck.map((c) => (c.id === card ? (o.gives.kind === 'bonus' ? { ...c, bonus: BASE.objects.bonus } : giveCard(o.gives, c, BASE)) : c)) });
    const { n: ref } = playTo(had, n.index, (_, m) => m.index === n.index);
    expect(cur(ref).card).toBe(card);

    const look = (p: NightState['posts'][number]) => ({ rarity: p.rarity, seal: p.seal, filter: p.filter, tags: p.tags, viewReward: p.viewReward, likeReward: p.likeReward });
    expect(look(cur(used))).toEqual(look(cur(ref)));
    expect(used.earned).toBe(ref.earned);
    expect(used.pot).toEqual(ref.pot);
    expect(used.hands?.length ?? 0).toBe(ref.hands?.length ?? 0);
    // the card keeps it (Tarot style), and its own picture (postArt.ts: every post has one from the run's start)
    const { pic, ...kept } = used.deck!.find((c) => c.id === card)!;
    const { pic: _hadPic, ...hadCard } = had.deck.find((c) => c.id === card)!;
    expect(kept).toEqual(hadCard);
    // the picture: its own; a post that changed category gets one of its new category's, and shows it
    if (o.gives.kind === 'type') {
      expect(ART_IDS[o.gives.id]).toContain(pic);
      expect(cur(used).pic).toBe(pic);
    } else expect(pic).toBe(save.deck.find((c) => c.id === card)!.pic);
  });

  it('the card keeps it after the night is banked', () => {
    const save = makeSave();
    const { ctx, n } = playTo(save, 2, usable('make.viral'));
    const used = applyObject(ctx, n, 'make.viral');
    const next = applyResult(save, finishNight(ctx, used));
    expect(next.deck.find((c) => c.id === cur(n).card)!.rarity).toBe('viral');
  });

  it('is refused on an ad, and on a post that already has it', () => {
    const save = makeSave();
    const ad = playTo(save, 0, (_, m) => cur(m).type === 'ads');
    expect(applyObjectWhy(ad.ctx, ad.n, 'make.viral')).toBe('Not on this post');
    expect(applyObject(ad.ctx, ad.n, 'make.viral')).toBe(ad.n);
    // a bad post can't become a good one; it can be deleted
    expect(applyObjectWhy(ad.ctx, ad.n, 'make.pets')).toBe('Not on a bad post');
    expect(applyObjectWhy(ad.ctx, ad.n, 'make.delete')).toBeNull();
    expect(applyObject(ad.ctx, ad.n, 'make.delete').deleted).toContain(cur(ad.n).card);

    const { ctx, n } = playTo(save, 1, usable('make.viral'));
    const once = applyObject(ctx, n, 'make.viral');
    expect(applyObjectWhy(ctx, once, 'make.viral')).toBe('It has that already');
    // another object still works on it (one of each kind)
    expect(applyObjectWhy(ctx, once, 'make.duet')).toBeNull();
  });

  it('is refused once you liked it (it\'s in your hand)', () => {
    const { ctx, n } = playTo(makeSave(), 2, usable('make.goldhour'));
    const liked = likeCurrent(n, ctx);
    expect(applyObjectWhy(ctx, liked, 'make.goldhour')).toBe('You [like:Liked] it already');
  });

  it('keeps the drowsiness built up since the post was seen', () => {
    const { ctx, n } = playTo(makeSave(), 2, usable('make.hyped'));
    const later = { ...n, sleepiness: 30 };
    const used = applyObject(ctx, later, 'make.hyped');
    expect(used.sleepiness).toBeCloseTo(later.sleepiness);
  });

  it('logs what it did', () => {
    const { ctx, n } = playTo(makeSave(), 1, usable('make.duet'));
    const used = applyObject(ctx, n, 'make.duet');
    expect(used.eventLog.at(-1)!.source).toContain('Split Buds');
  });

  it('a category object counts it as a post of its new category tonight', () => {
    const { ctx, n } = playTo(makeSave(), 2, usable('make.pets'));
    const was = cur(n).type;
    const used = applyObject(ctx, n, 'make.pets');
    expect(used.typeSeen.pets).toBe((n.typeSeen.pets ?? 0) + 1);
    expect(used.typeSeen[was]).toBe((n.typeSeen[was] ?? 0) - 1);
    expect(used.seenCount).toBe(n.seenCount);
  });
});

describe('an object that changes several posts, at night', () => {
  const changed = (a: NightState, z: NightState) => z.deck!.filter((c, i) => c !== a.deck![i] && JSON.stringify(c) !== JSON.stringify(a.deck![i]));

  it.each(['make.sparkle', 'glow.up', 'make.pets'])('%s: the post on screen, then the next good ones, as many as in a pack', (id) => {
    const o = OBJECT_MAP[id];
    const { ctx, n } = playTo(makeSave(), 2, usable(id));
    const used = applyObject(ctx, n, id);
    const cards = changed(n, used);
    expect(cards).toHaveLength(BASE.objects.maxPosts[o.gives.kind as 'type' | 'filter' | 'bonus']);
    expect(cards.map((c) => c.id)).toContain(cur(n).card);
    expect(cards.every((c) => c.type !== 'ads')).toBe(true);
    // the ones to come show it when they're dealt, with the picture they had
    const ahead = used.posts.filter((p, i) => i > used.index && cards.some((c) => c.id === p.card));
    expect(ahead).toHaveLength(cards.length - 1);
    if (o.gives.kind === 'filter') for (const p of ahead) expect(p.filter).toBe(o.gives.id);
    if (o.gives.kind === 'bonus') for (const p of ahead) expect(p.viewSteps!.some((x) => x.delta === BASE.objects.bonus)).toBe(true);
    if (o.gives.kind !== 'type') for (const p of ahead) if (n.posts[p.index]) expect(p.pic).toBe(n.posts[p.index].pic);
  });

  /** A saved post back on screen, with the good one you were looking at right behind it */
  function broughtBack(id: string) {
    const free = (_: Ctx, m: NightState) => cur(m).type !== 'ads' && !!cur(m).card && !applyObjectWhy(_, m, id);
    const first = playTo(makeSave(), 2, free);
    const { ctx } = first;
    let n = nextPost(ctx, toggleSave(ctx, first.n));
    while (!free(ctx, n)) n = nextPost(ctx, { ...n, sleepiness: 0 });
    return { ctx, n: putBack(ctx, n, 0), behind: cur(n) };
  }

  it.each(['make.sparkle', 'glow.up', 'make.fitness'])('%s on a post back from your saves: the one you were looking at, now right behind it, gets it too', (id) => {
    const o = OBJECT_MAP[id];
    const { ctx, n, behind } = broughtBack(id);
    expect(n.posts[n.index + 1].id).toBe(behind.id);
    const used = applyObject(ctx, n, id);
    expect(changed(n, used)).toHaveLength(BASE.objects.maxPosts[o.gives.kind as 'type' | 'filter' | 'bonus']);
    const [on, next] = [used.posts[used.index], used.posts[used.index + 1]];
    for (const p of [on, next]) {
      const card = used.deck!.find((c) => c.id === p.card)!;
      if (o.gives.kind === 'type') expect([p.type, card.type, p.pic]).toEqual(['fitness', 'fitness', card.pic]);
      if (o.gives.kind === 'filter') expect([p.filter, card.filter]).toEqual(['sparkle', 'sparkle']);
      if (o.gives.kind === 'bonus') expect([card.bonus, p.viewSteps!.some((x) => x.delta === BASE.objects.bonus)]).toEqual([BASE.objects.bonus, true]);
      expect(p.seen).toBe(true);
    }
    // still the one from your saves, and nothing counts twice
    expect([on.fromSaves, next.fromSaves]).toEqual([true, undefined]);
    expect(used.seenCount).toBe(n.seenCount);
    const total = (x: NightState) => Object.values(x.typeSeen).reduce((a, k) => a + (k ?? 0), 0);
    expect(total(used)).toBe(total(n));
    // scrolling on to it keeps it
    const later = nextPost(ctx, likeCurrent(used, ctx));
    expect(cur(later)).toEqual(next);
  });

  it('a liked post pushed behind the one from your saves is left alone: the next good one gets it', () => {
    const { ctx, n: back, behind } = broughtBack('make.sparkle');
    const n = { ...back, posts: back.posts.map((p) => (p.id === behind.id ? { ...p, liked: true } : p)) };
    const used = applyObject(ctx, n, 'make.sparkle');
    expect(used.posts[used.index + 1].filter).toBeUndefined();
    expect(changed(n, used)).toHaveLength(2);
  });

  it('a hashtag, a rarity: only the post on screen', () => {
    for (const id of ['make.duet', 'make.viral']) {
      const { ctx, n } = playTo(makeSave(), 2, usable(id));
      expect(changed(n, applyObject(ctx, n, id)).map((c) => c.id)).toEqual([cur(n).card]);
    }
  });
});

describe('the night store', () => {
  it('using an object takes it out of your bar', () => {
    const base = makeSave({ objects: ['make.viral', 'make.duet'] });
    const { n } = playTo(base, 1, usable('make.viral'));
    const store = createNightStore(base, {}, { night: n, phase: 'playing' });
    expect(store.getState().applyObject(0)).toBe(true);
    expect(store.getState().save.objects).toEqual(['make.duet']);
    expect(cur(store.getState().night).rarity).toBe('viral');
    // nothing happens on a post that can't take it
    const again = store.getState().night;
    store.getState().applyObject(5);
    expect(store.getState().night).toBe(again);
  });
});

describe('objects for your run', () => {
  const use = (s: SaveData, id: string) => runUse(s, OBJECT_MAP[id].gives, 'test');

  it('at night: the object leaves the bar and works on the run, the post stays as it was', () => {
    const base = makeSave({ objects: ['level.two', 'double.clout'], clout: 4 });
    const { n } = playTo(base, 1);
    const store = createNightStore(base, {}, { night: n, phase: 'playing' });
    expect(store.getState().applyObject(0)).toBe(true);
    expect(Object.values(store.getState().save.handLevels!)).toEqual([1, 1]);
    expect(store.getState().applyObject(0)).toBe(true);
    expect(store.getState().save).toMatchObject({ objects: [], clout: 8 });
    expect(cur(store.getState().night)).toEqual(cur(n));
  });

  it('double.clout is capped, and refused with none', () => {
    expect(use(makeSave({ clout: 40 }), 'double.clout').clout).toBe(40 + BASE.objects.doubleMax);
    expect(runUseWhy(makeSave({ clout: 0 }), OBJECT_MAP['double.clout'].gives)).toBe('You have no clout');
  });

  it('find.* bring a friend of their kind if there is room; find.rare takes your clout', () => {
    const rarity = (s: SaveData) => FRIEND_MAP[s.friends.at(-1)!].rarity;
    const s = makeSave({ clout: 9, friends: ['pets.seen.4'] });
    expect(rarity(use(s, 'find.legend'))).toBe('legend');
    expect(use(s, 'find.legend').clout).toBe(9);
    expect(rarity(use(s, 'find.rare'))).toBe('rare');
    expect(use(s, 'find.rare').clout).toBe(0);
    const full = makeSave({ friends: FRIENDS.slice(0, BASE.friends.slots).map((f) => f.id) });
    expect(runUseWhy(full, OBJECT_MAP['find.friend'].gives)).toBe('No room: sell a friend');
    expect(use(full, 'find.friend')).toBe(full);
  });

  it('level.all levels every hand; what it did is said in a few words', () => {
    const s = makeSave();
    const next = use(s, 'level.all');
    expect(next.handLevels).toEqual({ none: 1, twoPair: 1, triple: 1, full: 1, four: 1, five: 1 });
    expect(useResult(s, next)).toBe('Every hit +1 level');
    expect(useResult(s, use(s, 'level.tripledouble'))).toBe('Triple-Double +1 level');
    expect(useResult(s, s)).toBeNull();
  });

  it("the shop's rows never offer a legend, nor what only packs hold", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const s = makeSave({ seed, day: 5 });
      expect(rollSuggestions(s).friends.every((o) => FRIEND_MAP[o.friend].rarity !== 'legend')).toBe(true);
      expect(rollSuggestions(s).objects.every((o) => LOOSE_OBJECTS.some((x) => x.id === o.object))).toBe(true);
    }
  });
});

describe('objects in the shop', () => {
  const morning = (o: Partial<SaveData> = {}) => ensureShop(makeSave({ day: 3, clout: 50, ...o }));

  const stocked = (s: SaveData): SaveData => ({ ...s, shop: { ...s.shop!, friends: [], objects: ['make.viral', 'make.food', 'make.sparkle'].map((object, i) => ({ id: `ob3-0-${i}`, object, sold: false })) } });

  it('BUY pays the price and adds it; a full bar refuses; SELL pays half back', () => {
    let s = stocked(morning());
    const [a, b, c] = s.shop!.objects!;
    const price = objectCost(s, a.object);
    s = buyObject(s, a.id);
    expect(s.objects).toEqual([a.object]);
    expect(s.clout).toBe(50 - price);
    expect(buyObjectWhy(s, a.id)).toBe('Bought');
    s = buyObject(s, b.id);
    expect(buyObjectWhy(s, c.id)).toBe('No room: sell an object');
    const before = s.clout;
    s = sellObjectAt(s, 0);
    expect(s.objects).toEqual([b.object]);
    expect(s.clout).toBe(before + objectSellValue(OBJECT_MAP[a.object], BASE));
  });

  it("a shop from before objects keeps its friends; a save loses objects the game doesn't have", () => {
    const s = morning();
    const old = { ...s, shop: { ...s.shop!, objects: undefined } };
    const fixed = ensureShop(old);
    expect(fixed.shop!.objects).toEqual([]);
    expect(fixed.shop!.friends).toEqual(s.shop!.friends);
    expect(migrateSave({ ...makeSave(), objects: ['make.viral', 'make.gone'] }).objects).toEqual(['make.viral']);
  });
});

describe('category objects: the post changes category', () => {
  /** A deck (no ads) that deals these categories first, in this order, on night seed 42 */
  function dealing(first: TypeId[]): SaveData {
    const deck = startingDeck(1).filter((c) => c.type !== 'ads');
    const order = deckOrder(deck, 42, 0);
    first.forEach((type, k) => (deck[order[k]] = { ...deck[order[k]], type }));
    return makeSave({ deck });
  }
  /** Plays until the `k`th card dealt is on screen */
  function onCard(save: SaveData, k: number) {
    const card = save.deck[deckOrder(save.deck, 42, 0)[k]].id;
    return playTo(save, 0, (_, m) => cur(m).card === card);
  }

  it('it goes into the hand as its new category, with a picture of it, and its card stays so', () => {
    const { ctx, n } = onCard(dealing(['pets', 'pets', 'food', 'travel']), 2);
    expect(cur(n).type).toBe('food');
    const used = applyObject(ctx, n, 'make.pets');
    expect(cur(used).type).toBe('pets');
    expect(cur(used).id).toBe(cur(n).id);
    expect(likeCurrent(used, ctx).pot!.posts.at(-1)!.type).toBe('pets');
    // its card stays a pets post, with a pets girl's picture (her post: her account)
    const card = used.deck!.find((c) => c.id === cur(n).card)!;
    expect(card.type).toBe('pets');
    expect(ART_IDS.pets).toContain(card.pic);
    expect(cur(used).pic).toBe(card.pic);
    expect(cur(used).girl).toBeDefined();
  });

  it('not on a post already of that category', () => {
    const { ctx, n } = onCard(dealing(['pets', 'pets', 'food']), 2);
    expect(applyObjectWhy(ctx, n, 'make.food')).toBe('It has that already');
  });
});
