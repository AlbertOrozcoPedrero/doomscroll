/** What each pair can do (abilities.ts): every ability does what its text says, for the girl and the boy alike. */
import { ABILITIES, abilityOf, KAEDE_SKIP, TARGETS } from '../abilities';
import { BASE } from '../balance';
import { CHARACTER_MAP, PLAYABLE } from '../characters';
import { newRun, newSave, startAs } from '../economy';
import { applyResult, ctxFromSave, foreseeCount, handFacts, nextPost, nightTarget, skipsLeft, startNight } from '../engine';
import { FRIEND_MAP, NO_FACTS } from '../friends';
import { newFriendSet, newSetCost } from '../friendShop';
import { scorePot } from '../hands';
import { runBalance } from '../locations';
import { packKind, rollObjectPackOffers } from '../objectPack';
import { OBJECT_MAP } from '../objects';
import { ensureShop } from '../shop';
import type { NightResult, SaveData } from '../types';

const as = (id: string, seed = 5) => startAs(newSave(seed), id);
const plain = newSave(5);
const good = (s: SaveData) => s.deck!.filter((c) => c.type !== 'ads');
const bad = (s: SaveData) => s.deck!.filter((c) => c.type === 'ads');
const layered = (s: SaveData) => good(s).filter((c) => c.rarity !== 'common' || c.filter || c.seal);

it('every pair has one, the same for both; a run without a character has none', () => {
  expect(Object.keys(ABILITIES)).toHaveLength(16);
  for (const c of PLAYABLE) {
    expect(abilityOf(c.id)).toBeDefined();
    expect(abilityOf(c.id)).toBe(abilityOf(c.pair));
    expect(runBalance(as(c.id))).toEqual(runBalance(as(c.pair)));
    expect({ ...as(c.id), character: '' }).toEqual({ ...as(c.pair), character: '' });
  }
  expect(abilityOf(undefined)).toBeUndefined();
  expect(runBalance(plain)).toBe(runBalance({ ...plain, character: undefined }));
  expect(startAs(plain, undefined)).toEqual(plain);
});

it('a new run starts as who you play as; every post has its own picture', () => {
  const s = newRun({ ...plain, character: 'mateo' });
  expect(s.character).toBe('mateo');
  expect(new Set(good(s).map((c) => c.type))).toEqual(new Set(['travel', 'fitness']));
  for (const c of PLAYABLE) {
    const pics = good(as(c.id)).map((x) => x.pic);
    expect(pics.every(Boolean)).toBe(true);
    expect(new Set(as(c.id).deck!.map((x) => x.id)).size).toBe(as(c.id).deck!.length);
  }
});

describe('fitness', () => {
  /** how much higher the targets are than without an ability */
  const targets = (id: string) => nightTarget(as(id), 15) / nightTarget(plain, 15);

  it('freya & finn: one more hand; targets 35% higher', () => {
    expect(startNight(as('finn')).handsLeft).toBe(startNight(plain).handsLeft + 1);
    expect(targets('finn')).toBeCloseTo(TARGETS.freya, 2);
  });

  it('kaede & kenji: every good post skipped gives the hands after it dopamine', () => {
    const s = as('kaede');
    const ctx = ctxFromSave(s);
    expect(ctx.b.hand.perSkipped).toBe(KAEDE_SKIP);
    const five = Array.from({ length: 5 }, (_, i) => ({ id: `p${i}`, type: 'pets' as const, seen: 5, liked: true }));
    const at = (b: typeof BASE, skipped: number) => scorePot(b, { posts: five }, 0, () => '', [], { ...NO_FACTS, skipped }).points;
    expect(at(ctx.b, 6) - at(ctx.b, 0)).toBe(6 * KAEDE_SKIP);
    expect(at(BASE, 6)).toBe(at(BASE, 0));
    let n = startNight(s);
    for (let k = 0; k < 12 && !n.ended; k++) n = nextPost(ctx, n);
    expect(n.skipped).toBeGreaterThan(0);
    expect(handFacts(ctx, n).skipped).toBe(n.skipped);
  });

  it('rin & ren: no bad posts; targets higher', () => {
    expect(targets('rin')).toBeCloseTo(TARGETS.rin, 2);
    expect(bad(as('rin'))).toHaveLength(0);
    expect(good(as('rin'))).toHaveLength(48);
  });

  it('nia & niko: dopamine and Rush become their average; targets ×2.5', () => {
    const s = as('nia');
    const posts = [1, 2, 3, 4, 5].map((i) => ({ id: `${i}`, type: 'pets' as const, seen: 20 }));
    // 100 dopamine × 8 Rush → 54 × 54
    expect(scorePot(BASE, { posts }, 0).total).toBe(800);
    const h = scorePot(ctxFromSave(s).b, { posts }, 0);
    expect(h).toMatchObject({ points: 100, mult: 8, even: 54, total: 54 * 54 });
    expect(targets('nia')).toBeCloseTo(TARGETS.nia, 2);
  });
});

describe('pets', () => {
  it('hana & haru: the three lowest hands at level 2, an Algorithm pack in every shop, one object slot fewer; targets higher', () => {
    expect(nightTarget(as('hana'), 15) / nightTarget(plain, 15)).toBeCloseTo(TARGETS.hana, 2);
    expect(as('hana').handLevels).toEqual({ none: 1, twoPair: 1, triple: 1 });
    for (let day = 2; day < 20; day++) for (const sets of [0, 1]) expect(rollObjectPackOffers({ ...as('haru'), day }, sets).some((o) => packKind(o) === 'hands')).toBe(true);
    expect(runBalance(as('hana')).objects.slots).toBe(BASE.objects.slots - 1);
  });

  it('yara & yusuf: 2 objects, and room for one more', () => {
    const s = as('yara');
    expect(s.objects).toHaveLength(2);
    for (const id of s.objects!) expect(OBJECT_MAP[id].only).toBeUndefined();
    expect(runBalance(s).objects.slots).toBe(BASE.objects.slots + 1);
  });

  it('pip & percy: 3 more posts ahead, one more save', () => {
    expect(foreseeCount(ctxFromSave(as('pip')))).toBe(foreseeCount(ctxFromSave(plain)) + 3);
    expect(ctxFromSave(as('pip')).b.start.saves).toBe(BASE.start.saves + 1);
  });

  it('sol & silas: an Uncommon friend, room for one more, 3 skips fewer', () => {
    expect(as('sol').friends.map((f) => FRIEND_MAP[f].rarity)).toEqual(['uncommon']);
    expect(as('silas').friends).toEqual(as('sol').friends);
    expect(runBalance(as('sol')).friends.slots).toBe(BASE.friends.slots + 1);
    expect(skipsLeft(ctxFromSave(as('sol')), startNight(as('sol')))).toBe(BASE.sleep.skips - 3);
  });
});

describe('food', () => {
  it('mei & ming: a Rare friend; the first new set each morning is free, the next one costs what the first did', () => {
    const s = ensureShop({ ...as('mei'), day: 3, clout: 10 });
    expect(s.friends.map((f) => FRIEND_MAP[f].rarity)).toEqual(['rare']);
    expect(newSetCost(s)).toBe(0);
    const next = newFriendSet(s);
    expect(next.clout).toBe(10);
    expect(newSetCost(next)).toBe(BASE.friends.newSetBase);
  });

  it('bianca & bruno: 5 more clout', () => expect(as('bruno').clout).toBe(plain.clout + 5));

  it('lulu & louis: 3 posts with a layer', () => {
    expect(layered(as('lulu'))).toHaveLength(3);
    expect(as('lulu').deck).toHaveLength(56);
  });

  it('ama & ato: random categories, 3 with a layer', () => {
    const s = as('ama');
    const count = (t: string) => good(s).filter((c) => c.type === t).length;
    expect(good(s)).toHaveLength(48);
    expect(['pets', 'fitness', 'food', 'travel'].map(count)).not.toEqual([12, 12, 12, 12]);
    expect(layered(s)).toHaveLength(3);
  });
});

describe('travel', () => {
  it('marisol & mateo: 24 Travel and 24 Fitness posts; the feed has lost none; targets 45% higher', () => {
    const s = as('marisol');
    expect(nightTarget(s, 15) / nightTarget(plain, 15)).toBeCloseTo(TARGETS.marisol, 2);
    expect(good(s).filter((c) => c.type === 'travel')).toHaveLength(24);
    expect(good(s).filter((c) => c.type === 'fitness')).toHaveLength(24);
    expect(bad(s)).toHaveLength(8);
    expect(ctxFromSave(s).run.thin).toBe(0);
  });

  it('lena & lars: 40 good posts and one bad one of each kind; the feed has lost none; targets 20% higher', () => {
    const s = as('lars');
    expect(nightTarget(s, 15) / nightTarget(plain, 15)).toBeCloseTo(TARGETS.lena, 2);
    expect(good(s)).toHaveLength(40);
    expect(bad(s)).toHaveLength(4);
    expect(ctxFromSave(s).run.thin).toBe(0);
  });

  it('juno & jude: 2 Dark web objects you can use at night, and one of its packs in every shop', () => {
    for (let seed = 1; seed < 30; seed++) {
      const ids = as('juno', seed).objects!;
      expect(ids).toHaveLength(2);
      for (const id of ids) expect([OBJECT_MAP[id].only, OBJECT_MAP[id].gives.kind === 'pack']).toEqual(['dark', false]);
      expect(rollObjectPackOffers(as('jude', seed), 0).some((o) => packKind(o) === 'dark')).toBe(true);
    }
  });

  it('priya & pranav: a Rare friend after a boss; no room: what it sells for', () => {
    const night = (s: SaveData, day: number, passed = true) => applyResult({ ...s, day }, { day, passed, total: 9, target: 5, reason: 'target', postsSeen: 9, liked: 5, comboHits: 0, typeSeen: {}, typeLiked: {}, handsLeft: 0 } as unknown as NightResult);
    const s = night(as('priya'), 7);
    expect(s.friends).toHaveLength(1);
    expect(FRIEND_MAP[s.friends[0]].rarity).toBe('rare');
    expect(s.lastPayout!.found).toEqual({ friend: s.friends[0], clout: 0 });
    // not on other nights, not when you lose, not without her
    expect(night(as('priya'), 5).friends).toHaveLength(0);
    expect(night(as('priya'), 6).friends).toHaveLength(1);
    expect(night(as('priya'), 7, false).friends).toHaveLength(0);
    expect(night(plain, 7).friends).toHaveLength(0);
    const full = { ...as('priya'), friends: ['pets.seen.4', 'food.seen.4', 'travel.seen.4', 'fitness.seen.4', 'bw.seen.15', 'bw.like.4'] };
    const f = night(full, 7);
    expect(f.friends).toEqual(full.friends);
    expect(f.lastPayout!.found!.clout).toBe(4);
    expect(f.clout).toBe(night({ ...full, character: undefined }, 7).clout + 4);
  });
});

it('texts say it in the game\'s words', () => {
  for (const [id, a] of Object.entries(ABILITIES)) {
    expect(CHARACTER_MAP[id]).toBeDefined();
    expect(a.text).not.toMatch(/undefined|NaN/);
  }
});
