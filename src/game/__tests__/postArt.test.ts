/**
 * Post pictures (postArt.ts): the night's pictures are decided when it starts (NightState.art); every post dealt
 * from the deck gets a slot in its category's pile, so no picture repeats within a pass; and a post showing a
 * girl's picture is her post (her account, her caption for that picture).
 */
import { artSlot, badPic, keepPic, keptPics, nightPics, picFromIndex, picOwner, picPost, pickPic, pinDeckArt, planNightArt, restickDeck } from '../postArt';
import { ART_IDS, BAD_PIC_IDS } from '../artIds.generated';
import { GIRL_CAPTIONS } from '../girlCaptions';
import { GIFT_GIRLS } from '../girls';
import { applyObject, applyObjectWhy, applyResult, ctxFromSave, finishNight, nextPost, startNight, upcomingPosts } from '../engine';
import { BAD_KINDS, BAD_POSTS, badOf, SUITS, startingDeck } from '../deck';
import { Post } from '../types';
import { makeSave } from '../../../test/fixtures';
import { newSave } from '../economy';

function nightFeed(seed: number, count: number): Post[] {
  const save = makeSave();
  const ctx = ctxFromSave(save);
  const night = startNight(save, seed, ctx);
  return [night.posts[0], ...upcomingPosts(ctx, night, count)];
}

describe('planNightArt', () => {
  it('each category: every picture once, shuffled per night and per category, the same for the same night', () => {
    const a = planNightArt(7);
    for (const [type, ids] of Object.entries(ART_IDS)) expect([...a[type as keyof typeof a]!].sort()).toEqual([...ids].sort());
    expect(planNightArt(1).fitness).not.toEqual(planNightArt(2).fitness);
    expect(planNightArt(1)).toEqual(planNightArt(1));
  });

  it('the night decides it when it starts', () => {
    const save = makeSave();
    expect(startNight(save, 42, ctxFromSave(save)).art).toEqual(planNightArt(42));
  });
});

describe('pickPic', () => {
  const art = { fitness: ['a-1', 'a-2', 'a-3', 'a-4', 'a-5'] };
  it('goes through the pile, then round again', () => {
    expect([0, 1, 2, 3, 4, 5].map((s) => pickPic(art, 'fitness', s))).toEqual(['a-1', 'a-2', 'a-3', 'a-4', 'a-5', 'a-1']);
  });
  it('kept pictures are left out; if every one is kept, the whole pile again', () => {
    expect([0, 1, 2].map((s) => pickPic(art, 'fitness', s, ['a-1', 'a-3']))).toEqual(['a-2', 'a-4', 'a-5']);
    expect(pickPic(art, 'fitness', 1, art.fitness)).toBe('a-2');
  });
  it('no pictures: none', () => expect(pickPic(art, 'food', 3)).toBeUndefined());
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

describe('whose post', () => {
  it('every girl with pictures has her account and a caption for each picture', () => {
    for (const ids of Object.values(ART_IDS)) {
      for (const pic of ids!) {
        const who = picPost(pic);
        expect(who).not.toBeNull();
        expect(who!.caption).toBeTruthy();
      }
    }
    for (const [girl, caps] of Object.entries(GIRL_CAPTIONS)) {
      expect(GIFT_GIRLS.some((g) => g.id === girl)).toBe(true);
      const mine = Object.values(ART_IDS).flatMap((l) => l!).filter((p) => picOwner(p)!.girl === girl);
      // (a retired picture leaves its number, and its caption, unused)
      if (mine.length) expect(caps.length).toBeGreaterThanOrEqual(Math.max(...mine.map((p) => picOwner(p)!.n)));
    }
  });

  it('a post with a girl\'s picture is hers: her handle, her caption for that picture', () => {
    const feed = nightFeed(3, 40).filter((p) => p.pic && !p.bad);
    expect(feed.length).toBeGreaterThan(20);
    for (const p of feed) {
      const o = picOwner(p.pic!)!;
      const g = GIFT_GIRLS.find((x) => x.id === o.girl)!;
      expect(p.girl).toBe(g.id);
      expect(p.user).toBe(`@${g.handle}`);
      expect(p.caption).toBe(GIRL_CAPTIONS[g.id][o.n - 1]);
      expect(g.category).toBe(p.type);
    }
  });
});

describe('a night', () => {
  it('every dealt post of a category with pictures has one; no picture repeats in a pass', () => {
    for (const seed of [1, 42, 999]) {
      const save = makeSave();
      const feed = nightFeed(seed, save.deck.length * 2 + 10).filter((p) => p.card);
      for (const p of feed) if (ART_IDS[p.type]?.length) expect(p.pic).toEqual(expect.any(String));
      for (let pass = 0; pass < 2; pass++) {
        const posts = feed.slice(pass * save.deck.length, (pass + 1) * save.deck.length);
        for (const suit of SUITS) {
          const n = ART_IDS[suit]?.length ?? 0;
          const pics = posts.filter((p) => p.type === suit).map((p) => p.pic);
          // (a category with fewer pictures than cards repeats once it runs out)
          expect(new Set(pics).size).toBe(Math.min(pics.length, n));
        }
      }
    }
  });

  it('the same night gives the same pictures', () => {
    expect(nightFeed(5, 40).map((p) => p.pic)).toEqual(nightFeed(5, 40).map((p) => p.pic));
  });

  it('nightPics lists every picture the first two passes show (what the screen preloads)', () => {
    const save = makeSave();
    const ctx = ctxFromSave(save);
    const night = startNight(save, 11, ctx);
    const list = new Set(nightPics(night.art!, night.deck!));
    const shown = [night.posts[0], ...upcomingPosts(ctx, night, save.deck.length * 2 - 1)].filter((p) => p.pic);
    for (const p of shown) expect(list.has(p.pic!)).toBe(true);
  });
});

describe('kept pictures', () => {
  it('a post keeps its picture only when it gets its first layer', () => {
    const plain = { id: 'f', type: 'fitness' as const, rarity: 'common' as const };
    expect(keepPic(plain, { ...plain, rarity: 'viral' }, 'rin-4').pic).toBe('rin-4');
    expect(keepPic(plain, plain, 'rin-4').pic).toBeUndefined();
    // already had a layer: no new picture
    const layered = { ...plain, seal: 'duet' as const };
    expect(keepPic(layered, { ...layered, rarity: 'viral' }, 'rin-4').pic).toBeUndefined();
    // already kept one: it stays
    expect(keepPic(plain, { ...plain, rarity: 'viral', pic: 'rin-9' }, 'rin-4').pic).toBe('rin-9');
  });

  it('an old save\'s picture index becomes its id; a picture that is gone is dropped', () => {
    expect(picFromIndex('fitness', 0)).toBe(ART_IDS.fitness![0]);
    expect(picFromIndex('fitness', ART_IDS.fitness![3])).toBe(ART_IDS.fitness![3]);
    expect(picFromIndex('fitness', 'nobody-1')).toBeUndefined();
    expect(picFromIndex('ads', 2)).toBeUndefined();
  });

  it('using an object keeps the picture on the card, the post shows it, and the others skip it', () => {
    const save = makeSave();
    const ctx = ctxFromSave(save);
    let n = startNight(save, 42, ctx);
    while (!n.ended && (n.posts[n.index].type !== 'fitness' || applyObjectWhy(ctx, n, 'make.viral'))) n = nextPost(ctx, { ...n, sleepiness: 0 });
    const shown = n.posts[n.index].pic!;
    expect(shown).toEqual(expect.any(String));
    const used = applyObject(ctx, n, 'make.viral');
    const id = n.posts[n.index].card!;
    expect(used.deck!.find((c) => c.id === id)!.pic).toBe(shown);
    expect(used.posts[used.index].pic).toBe(shown);
    const next = upcomingPosts(ctx, used, 30).filter((p) => p.type === 'fitness' && p.card !== id);
    expect(next.length).toBeGreaterThan(0);
    for (const p of next) expect(p.pic).not.toBe(shown);
    // and it keeps it after the night is banked, for the rest of the run
    expect(applyResult(save, finishNight(ctx, used)).deck.find((c) => c.id === id)!.pic).toBe(shown);
  });
});

describe('a card that changes posts\' category (restickDeck)', () => {
  const art = { fitness: ['f-1', 'f-2', 'f-3'], pets: ['p-1', 'p-2', 'p-3'] };
  // (a card with a picture has a layer: Hyped)
  const card = (id: string, type: 'fitness' | 'pets' | 'ads', pic?: string, plain = !pic) => ({ id, type, rarity: plain ? ('common' as const) : ('rare' as const), ...(pic ? { pic } : {}) });

  it('the moved post gets a picture of its new category that no other post keeps, and keeps it', () => {
    const before = [card('a', 'fitness', 'f-2'), card('b', 'pets', 'p-1'), card('c', 'pets')];
    const after = restickDeck(before, [card('a', 'pets', 'f-2'), before[1], before[2]], art);
    expect(after[0]).toEqual(card('a', 'pets', 'p-2'));
    // its old picture is free again: plain fitness posts can show it
    expect(keptPics(after, 'fitness')).toEqual([]);
    expect(after.slice(1)).toEqual(before.slice(1));
  });

  it('a plain post that moves gets a picture of its new category too (every post has its own)', () => {
    expect(restickDeck([card('a', 'fitness', 'f-1', true)], [card('a', 'pets', 'f-1', true)], art)[0].pic).toBe('p-1');
  });

  it('several posts moved at once each get a different picture', () => {
    const before = [card('a', 'fitness', 'f-1'), card('b', 'fitness', undefined, false), card('c', 'pets', 'p-2')];
    const after = restickDeck(before, before.map((c) => ({ ...c, type: 'pets' as const })), art);
    expect(after.map((c) => c.pic)).toEqual(['p-1', 'p-3', 'p-2']);
  });

  it('a copy added to the feed gets its own free picture; so does a new post with none', () => {
    const before = [card('a', 'pets', 'p-1'), card('b', 'pets', 'p-3')];
    const after = restickDeck(before, [...before, card('a2', 'pets', 'p-1'), card('n', 'pets')], art);
    // (pets has 3 pictures: once they're all taken, the pile's first repeats)
    expect(after.map((c) => c.pic)).toEqual(['p-1', 'p-3', 'p-2', 'p-1']);
    // two copies of the same post: each its own (while there are free ones)
    const two = restickDeck([card('a', 'pets', 'p-1')], [card('a', 'pets', 'p-1'), card('a2', 'pets', 'p-1'), card('a3', 'pets', 'p-1')], art);
    expect(two.map((c) => c.pic)).toEqual(['p-1', 'p-2', 'p-3']);
  });

  it('no free picture left: it repeats one; a category with no pictures: none', () => {
    const before = [card('a', 'fitness', undefined, false), card('b', 'pets', 'p-1'), card('c', 'pets', 'p-2'), card('d', 'pets', 'p-3')];
    expect(restickDeck(before, [card('a', 'pets', undefined, false), ...before.slice(1)], art)[0].pic).toBe('p-1');
    expect(restickDeck([card('a', 'fitness', 'f-1')], [card('a', 'ads', 'f-1')], art)[0].pic).toBeUndefined();
  });
});

describe('every post has its own picture from the start of the run (pinDeckArt)', () => {
  it('a new run: every post but the ads has one of its category, all different; the same seed gives the same', () => {
    const deck = newSave(7).deck;
    const posts = deck.filter((c) => c.type !== 'ads');
    for (const c of posts) expect(ART_IDS[c.type]).toContain(c.pic);
    expect(new Set(posts.map((c) => c.pic)).size).toBe(posts.length);
    expect(deck.filter((c) => c.type === 'ads').every((c) => c.pic === undefined)).toBe(true);
    expect(newSave(7).deck).toEqual(deck);
  });

  it('posts that have one keep it; one with none gets a free one', () => {
    const deck = pinDeckArt([{ id: 'a', type: 'pets', rarity: 'common', pic: ART_IDS.pets![0] }, { id: 'b', type: 'pets', rarity: 'common' }], 3);
    expect(deck[0].pic).toBe(ART_IDS.pets![0]);
    expect(ART_IDS.pets!).toContain(deck[1].pic);
    expect(deck[1].pic).not.toBe(ART_IDS.pets![0]);
  });
});

describe('bad posts: their character\'s pictures', () => {
  it('each kind shows its character\'s picture with the caption written for it, no repeats within a kind', () => {
    const posts = nightFeed(11, 80).filter((p) => p.bad);
    expect(posts.length).toBeGreaterThan(0);
    for (const p of posts) {
      const def = BAD_POSTS[p.bad!];
      const o = picOwner(p.pic!)!;
      expect(o.girl).toBe(def.who);
      expect(p.caption).toBe(def.captions[o.n - 1]);
    }
    const deck = startingDeck(11).filter((c) => c.type === 'ads');
    for (const kind of BAD_KINDS) {
      // her pictures are in her kind's folder (bad/<kind>/), all hers
      expect(BAD_PIC_IDS[kind]?.length).toBeGreaterThan(0);
      expect(BAD_PIC_IDS[kind]!.every((p) => picOwner(p)!.girl === BAD_POSTS[kind].who)).toBe(true);
      const pics = deck.filter((c) => badOf(c) === kind).map((c) => badPic(kind, c.id, 11)!.pic);
      expect(new Set(pics).size).toBe(pics.length);
    }
  });
});
