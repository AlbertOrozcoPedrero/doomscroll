/**
 * Post pictures (postArt.ts): every post dealt from the deck gets a slot in its category's picture pile for the
 * night; the pile goes through every picture before any repeats, and no picture repeats within a pass.
 */
import { artPick, artSlot, keepPic } from '../postArt';
import { applyObject, applyObjectWhy, applyResult, ctxFromSave, finishNight, nextPost, startNight, upcomingPosts } from '../engine';
import { SUITS, startingDeck } from '../deck';
import { Post } from '../types';
import { makeSave } from '../../../test/fixtures';

function nightFeed(seed: number, count: number): Post[] {
  const save = makeSave();
  const ctx = ctxFromSave(save);
  const night = startNight(save, seed, ctx);
  return [night.posts[0], ...upcomingPosts(ctx, night, count)];
}

describe('artPick', () => {
  it('a pile is every picture once, then round again in the same order', () => {
    const seen = Array.from({ length: 24 }, (_, slot) => artPick({ seed: 7, slot }, 'fitness', 24));
    expect([...seen].sort((a, b) => a - b)).toEqual(Array.from({ length: 24 }, (_, i) => i));
    expect(artPick({ seed: 7, slot: 24 + 5 }, 'fitness', 24)).toBe(seen[5]);
  });

  it('is shuffled per night and per category', () => {
    const order = (seed: number, type: 'fitness' | 'pets') => Array.from({ length: 24 }, (_, slot) => artPick({ seed, slot }, type, 24));
    expect(order(1, 'fitness')).not.toEqual(order(2, 'fitness'));
    expect(order(1, 'fitness')).not.toEqual(order(1, 'pets'));
    expect(order(1, 'fitness')).toEqual(order(1, 'fitness'));
  });

  it('no pictures: no pick', () => expect(artPick({ seed: 1, slot: 3 }, 'food', 0)).toBe(-1));
});

describe('artSlot', () => {
  it('each card of a category has its own slot in a pass; the next pass carries on', () => {
    const deck = startingDeck(1);
    const fitness = deck.filter((c) => c.type === 'fitness');
    expect(fitness.map((c) => artSlot(deck, c, 0))).toEqual(fitness.map((_, i) => i));
    expect(artSlot(deck, fitness[2], 1)).toBe(fitness.length + 2);
    expect(artSlot(deck, { id: 'nope', type: 'fitness', rarity: 'common' }, 0)).toBeNull();
  });
});

describe('a night', () => {
  it('every dealt post has a slot; no picture repeats in a pass (24 fitness pictures, 13 cards)', () => {
    for (const seed of [1, 42, 999]) {
      const save = makeSave();
      const feed = nightFeed(seed, save.deck.length * 2 + 10).filter((p) => p.card);
      for (const p of feed) expect(p.art).toEqual({ seed: expect.any(Number), slot: expect.any(Number) });
      for (let pass = 0; pass < 2; pass++) {
        const posts = feed.slice(pass * save.deck.length, (pass + 1) * save.deck.length);
        for (const suit of SUITS) {
          const pics = posts.filter((p) => p.type === suit).map((p) => artPick(p.art!, suit, 24));
          expect(new Set(pics).size).toBe(pics.length);
        }
      }
    }
  });

  it('the same night gives the same pictures', () => {
    expect(nightFeed(5, 40).map((p) => p.art)).toEqual(nightFeed(5, 40).map((p) => p.art));
  });
});

describe('kept pictures', () => {
  it('plain posts skip the pictures other posts kept', () => {
    const skip = [0, 3, 7];
    const picks = Array.from({ length: 21 }, (_, slot) => artPick({ seed: 7, slot, skip }, 'fitness', 24));
    expect(picks.some((p) => skip.includes(p))).toBe(false);
    expect(new Set(picks).size).toBe(21);
  });

  it('if every picture is kept, plain posts go through them all again', () => {
    const skip = Array.from({ length: 5 }, (_, i) => i);
    expect(artPick({ seed: 7, slot: 2, skip }, 'fitness', 5)).toBe(artPick({ seed: 7, slot: 2 }, 'fitness', 5));
  });

  it('a post keeps its picture only when it gets its first layer', () => {
    const plain = { id: 'f', type: 'fitness' as const, rarity: 'common' as const };
    expect(keepPic(plain, { ...plain, rarity: 'viral' }, 4).pic).toBe(4);
    expect(keepPic(plain, plain, 4).pic).toBeUndefined();
    // already had a layer: no new picture
    const layered = { ...plain, seal: 'duet' as const };
    expect(keepPic(layered, { ...layered, rarity: 'viral' }, 4).pic).toBeUndefined();
    // already kept one: it stays
    expect(keepPic(plain, { ...plain, rarity: 'viral', pic: 9 }, 4).pic).toBe(9);
  });

  it('using an object keeps the picture on the card, the post shows it, and the others skip it', () => {
    const save = makeSave();
    const ctx = ctxFromSave(save);
    let n = startNight(save, 42, ctx);
    while (!n.ended && (n.posts[n.index].type !== 'fitness' || applyObjectWhy(ctx, n, 'make.viral'))) n = nextPost(ctx, { ...n, sleepiness: 0 });
    const used = applyObject(ctx, n, 'make.viral', 5);
    const id = n.posts[n.index].card!;
    expect(used.deck!.find((c) => c.id === id)!.pic).toBe(5);
    expect(used.posts[used.index].pic).toBe(5);
    const next = upcomingPosts(ctx, used, 30).filter((p) => p.type === 'fitness' && p.card !== id);
    expect(next.length).toBeGreaterThan(0);
    for (const p of next) expect(p.art?.skip).toEqual([5]);
    // and it keeps it after the night is banked, for the rest of the run
    expect(applyResult(save, finishNight(ctx, used)).deck.find((c) => c.id === id)!.pic).toBe(5);
  });
});
