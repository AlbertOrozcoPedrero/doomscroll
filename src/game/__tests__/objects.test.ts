/** Objects: the roster, using one on the post on screen (the engine re-scores it), and the shop's "Amazin' offer" row. */
import { makeSave } from '../../../test/fixtures';
import { BASE } from '../balance';
import { FILTER_IDS, SEAL_IDS } from '../deck';
import { applyObject, applyObjectWhy, applyResult, ctxFromSave, Ctx, finishNight, likeCurrent, nextPost, startNight, tick } from '../engine';
import { buyObject, buyObjectWhy, newFriendSet, objectCost, rollObjectOffers, sellObjectAt } from '../friendShop';
import { giveTo, OBJECT_MAP, OBJECTS, ObjectGives, objectSellValue } from '../objects';
import { ensureShop } from '../shop';
import { migrateSave } from '../storage';
import { NightState, SaveData } from '../types';
import { createNightStore } from '../../state/nightStore';

describe('the roster', () => {
  it('has one object per rarity, hashtag and filter, with alias ids', () => {
    const gives = (kind: ObjectGives['kind']) => OBJECTS.filter((o) => o.gives.kind === kind).map((o) => o.gives.id).sort();
    expect(gives('rarity')).toEqual(['rare', 'trending', 'viral']);
    expect(gives('seal')).toEqual([...SEAL_IDS].sort());
    expect(gives('filter')).toEqual([...FILTER_IDS].sort());
    expect(OBJECTS.map((o) => o.id)).toEqual(['make.hyped', 'make.trending', 'make.viral', 'make.onrepeat', 'make.sponsored', 'make.duet', 'make.bw', 'make.sparkle', 'make.goldhour']);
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
  it.each(OBJECTS.map((o) => o.id))('%s: the post scores as if its card always had it', (id) => {
    const o = OBJECT_MAP[id];
    const save = makeSave();
    const { ctx, n } = playTo(save, 3, usable(id));
    const used = applyObject(ctx, n, id);
    expect(used).not.toBe(n);

    // the same night, with that card holding the effect from the start
    const card = cur(n).card!;
    const had = makeSave({ deck: save.deck.map((c) => (c.id === card ? giveTo(o.gives, c) : c)) });
    const { n: ref } = playTo(had, n.index, (_, m) => m.index === n.index);
    expect(cur(ref).card).toBe(card);

    const look = (p: NightState['posts'][number]) => ({ rarity: p.rarity, seal: p.seal, filter: p.filter, tags: p.tags, viewReward: p.viewReward, likeReward: p.likeReward });
    expect(look(cur(used))).toEqual(look(cur(ref)));
    expect(used.earned).toBe(ref.earned);
    expect(used.chain).toEqual(ref.chain);
    expect(used.hands?.length ?? 0).toBe(ref.hands?.length ?? 0);
    // the card keeps it (Tarot style), and the picture it was showing (postArt.ts)
    const { pic, ...kept } = used.deck!.find((c) => c.id === card)!;
    expect(kept).toEqual(had.deck.find((c) => c.id === card));
    if (n.posts[n.index].pic) expect(pic).toBe(n.posts[n.index].pic);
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

    const { ctx, n } = playTo(save, 1, usable('make.viral'));
    const once = applyObject(ctx, n, 'make.viral');
    expect(applyObjectWhy(ctx, once, 'make.viral')).toBe('It has that already');
    // another object still works on it (one of each kind)
    expect(applyObjectWhy(ctx, once, 'make.duet')).toBeNull();
  });

  it('is refused once a hand scored when the post arrived (it already played)', () => {
    const { ctx, n } = playTo(makeSave(), 1, (_, m) => (m.hands?.length ?? 0) > (m.beforeSeen?.hands?.length ?? 0) && cur(m).type !== 'ads');
    expect(n.ended).toBeNull();
    expect(applyObjectWhy(ctx, n, 'make.viral')).toBe('Too late for this post');
  });

  it('a liked post stays liked, with its Like scored again', () => {
    const { ctx, n } = playTo(makeSave(), 2, usable('make.goldhour'));
    const liked = likeCurrent(n, ctx);
    const used = applyObject(ctx, liked, 'make.goldhour');
    expect(cur(used).liked).toBe(true);
    expect(used.likesLeft).toBe(liked.likesLeft);
    expect(used.likedCount).toBe(liked.likedCount);
    expect(cur(used).likeReward).toBeGreaterThan(cur(liked).likeReward);
  });

  it('keeps the time and drowsiness that passed since the post was seen', () => {
    const { ctx, n } = playTo(makeSave(), 2, usable('make.hyped'));
    const later = tick(ctx, n, 5);
    const used = applyObject(ctx, later, 'make.hyped');
    expect(used.elapsed).toBe(later.elapsed);
    expect(used.sleepiness).toBeCloseTo(later.sleepiness);
  });

  it('logs what it did', () => {
    const { ctx, n } = playTo(makeSave(), 1, usable('make.duet'));
    const used = applyObject(ctx, n, 'make.duet');
    expect(used.eventLog.at(-1)!.source).toContain('make.duet');
  });

  it('the snapshot never nests', () => {
    const { n } = playTo(makeSave(), 4);
    expect(n.beforeSeen).toBeDefined();
    expect(n.beforeSeen!.beforeSeen).toBeUndefined();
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

describe("the shop's \"Amazin' offer\" row", () => {
  const morning = (o: Partial<SaveData> = {}) => ensureShop(makeSave({ day: 3, clout: 50, ...o }));

  it('offers different objects, the same for the same run and day', () => {
    const ids = morning().shop!.objects!.map((o) => o.object);
    expect(ids).toHaveLength(BASE.objects.offers);
    expect(new Set(ids).size).toBe(ids.length);
    expect(rollObjectOffers(makeSave({ day: 3 }))).toEqual(rollObjectOffers(makeSave({ day: 3 })));
  });

  it('BUY pays the price and adds it; a full bar refuses; SELL pays half back', () => {
    let s = morning();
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

  it('Refresh rolls the objects again too', () => {
    const s = morning();
    const r = newFriendSet(s);
    expect(r.shop!.objects!.map((o) => o.id)).not.toEqual(s.shop!.objects!.map((o) => o.id));
  });

  it("a shop from before objects gets its row; a save loses objects the game doesn't have", () => {
    const s = morning();
    const old = { ...s, shop: { ...s.shop!, objects: undefined } };
    const fixed = ensureShop(old);
    expect(fixed.shop!.objects).toHaveLength(BASE.objects.offers);
    expect(fixed.shop!.friends).toEqual(s.shop!.friends);
    expect(migrateSave({ ...makeSave(), objects: ['make.viral', 'make.gone'] }).objects).toEqual(['make.viral']);
  });
});
