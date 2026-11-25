/**
 * The deck (deck.ts): a fixed set of posts, shuffled every night, looped when the night outlasts it.
 * (Written with the deck redesign; not run yet: a test cleanup comes later.)
 */
import { BASE } from '../balance';
import { applyDeckChange, changes, deckBySuit, deckCardAt, deckChoices, deckOrder, deckPosition, deckRarities, dealtThisPass, startingDeck, SUITS } from '../deck';
import { applyResult, ctxFromSave, finishNight, startNight, upcomingPosts } from '../engine';
import { newSave } from '../economy';
import { migrateSave } from '../storage';
import { rngFor } from '../rng';
import { DeckCard, NightState, Post } from '../types';
import { makeSave } from '../../../test/fixtures';

const ids = (cards: { id: string }[]) => cards.map((c) => c.id).sort();

describe('starting deck', () => {
  const deck = startingDeck(42);

  it('is 4 suits × 13 posts + 12 ads = 64 posts, all common', () => {
    expect(deck).toHaveLength(64);
    for (const s of SUITS) expect(deck.filter((c) => c.type === s)).toHaveLength(BASE.deck.perSuit);
    expect(deck.filter((c) => c.type === 'ads')).toHaveLength(BASE.deck.ads);
    expect(deck.every((c) => c.rarity === 'common')).toBe(true);
    expect(new Set(deck.map((c) => c.id)).size).toBe(64);
  });

  it('suits are pets, fitness, food and travel; nothing else is in it', () => {
    expect(SUITS).toEqual(['pets', 'fitness', 'food', 'travel']);
    expect(new Set(deck.map((c) => c.type))).toEqual(new Set([...SUITS, 'ads']));
  });

  it('is the same for every run; nothing starts with a seal', () => {
    expect(startingDeck(42)).toEqual(deck);
    expect(deck.every((c) => !c.seal)).toBe(true);
  });

  it('new saves start with it', () => {
    const s = newSave(7);
    expect(s.version).toBe(4);
    expect(s.deck).toEqual(startingDeck(7));
  });
});

describe('dealing a night', () => {
  const deck = startingDeck(1);

  it('each pass is a shuffle of the whole deck, different every pass', () => {
    const a = deckOrder(deck, 99, 0);
    const b = deckOrder(deck, 99, 1);
    expect([...a].sort((x, y) => x - y)).toEqual(deck.map((_, i) => i));
    expect([...b].sort((x, y) => x - y)).toEqual(deck.map((_, i) => i));
    expect(a).not.toEqual(b);
    expect(deckOrder(deck, 99, 0)).toEqual(a);
  });

  it('the first post of a night is never an ad', () => {
    for (let seed = 0; seed < 300; seed++) expect(deck[deckOrder(deck, seed, 0)[0]].type).not.toBe('ads');
  });

  it('interruption slots (app promos, playable ads) deal no card', () => {
    const n = { seed: 5, appAdSlots: [4], playableSlots: [2], deck };
    expect(deckCardAt(n, 2)).toBeNull();
    expect(deckCardAt(n, 4)).toBeNull();
    expect(deckPosition(n, 5)).toBe(3);
    expect(deckCardAt(n, 5)).toBe(deck[deckOrder(deck, 5, 0)[3]]);
  });

  it('a night deals the whole deck, then reshuffles and deals it again', () => {
    const save = makeSave();
    const ctx = ctxFromSave(save);
    const night = startNight(save, 1234, ctx);
    const feed: Post[] = [night.posts[0], ...upcomingPosts(ctx, night, 200)];
    const dealt = feed.filter((p) => p.card);
    const first = dealt.slice(0, save.deck.length);
    const second = dealt.slice(save.deck.length, save.deck.length * 2);
    expect(ids(first.map((p) => ({ id: p.card! })))).toEqual(ids(save.deck));
    expect(ids(second.map((p) => ({ id: p.card! })))).toEqual(ids(save.deck));
    expect(first.map((p) => p.card)).not.toEqual(second.map((p) => p.card));
  });

  it('a dealt post is its card: category, edition, and its seal as its only tag', () => {
    const save = makeSave({ deck: startingDeck(3).map((c, i) => (i % 5 === 0 && c.type !== 'ads' ? { ...c, rarity: 'viral' as const } : c)) });
    const ctx = ctxFromSave(save);
    const night = startNight(save, 77, ctx);
    for (const p of [night.posts[0], ...upcomingPosts(ctx, night, 64)].filter((q) => q.card)) {
      const card = save.deck.find((c) => c.id === p.card)!;
      expect(p.type).toBe(card.type);
      expect(p.rarity).toBe(card.rarity);
      expect(p.tags).toEqual(card.seal ? [card.seal] : []);
      expect(p.seal).toBe(card.seal);
    }
  });

  it('combos are rolled when shown (not part of the card) and always target the post\'s own category', () => {
    const save = makeSave();
    const ctx = ctxFromSave(save);
    const night = startNight(save, 4321, ctx);
    const feed = upcomingPosts(ctx, night, 200).filter((p) => p.card);
    const withCombo = feed.filter((p) => p.combo);
    expect(withCombo.length).toBeGreaterThan(0);
    for (const p of withCombo) expect(p.combo!.match).toEqual({ kind: 'type', id: p.type });
    // the same card shows up with and without a combo on different passes
    const byCard = new Map<string, boolean[]>();
    for (const p of feed) byCard.set(p.card!, [...(byCard.get(p.card!) ?? []), !!p.combo]);
    expect([...byCard.values()].some((v) => v.includes(true) && v.includes(false))).toBe(true);
  });

  it('a night without a deck falls back to the old random feed', () => {
    const save = makeSave({ deck: [] });
    const night = startNight(save, 1);
    expect(night.deck).toBeUndefined();
    expect(night.posts[0].card).toBeUndefined();
  });
});

describe('scrolled by this pass (Feed view greys them out)', () => {
  const deck = startingDeck(1);
  const n = (index: number, o: { appAdSlots?: number[]; playableSlots?: number[] } = {}) => ({ seed: 8, appAdSlots: [], playableSlots: [], deck, index, ...o });

  it('the post on screen and every card before it in this pass', () => {
    expect(dealtThisPass(n(0))).toEqual(new Set([deck[deckOrder(deck, 8, 0)[0]].id]));
    expect(dealtThisPass(n(9)).size).toBe(10);
  });

  it('interruption slots don\'t count', () => {
    expect(dealtThisPass(n(9, { playableSlots: [3], appAdSlots: [5] })).size).toBe(8);
  });

  it('the whole deck at the end of a pass; a reshuffle starts again from the first card of the new pass', () => {
    expect(dealtThisPass(n(63)).size).toBe(64);
    expect(dealtThisPass(n(64))).toEqual(new Set([deck[deckOrder(deck, 8, 1)[0]].id]));
  });

  it('no deck: nothing', () => {
    expect(dealtThisPass({ seed: 1, appAdSlots: [], index: 5 }).size).toBe(0);
  });
});

describe('deck changes (tarot-style items)', () => {
  const deck = startingDeck(9);
  const pets = deck.filter((c) => c.type === 'pets').slice(0, 3).map((c) => c.id);

  it('choices are different posts, never ads', () => {
    const ch = deckChoices(deck, rngFor('t'), BASE.deck.choices);
    expect(ch).toHaveLength(6);
    expect(new Set(ch).size).toBe(6);
    expect(ch.every((id) => deck.find((c) => c.id === id)!.type !== 'ads')).toBe(true);
  });

  it('Glow Up / Go Viral make posts rare / viral, never a downgrade', () => {
    const rare = applyDeckChange(deck, pets, { kind: 'rarity', rarity: 'rare' }, 1);
    expect(pets.every((id) => rare.find((c) => c.id === id)!.rarity === 'rare')).toBe(true);
    const viral = applyDeckChange(rare, pets.slice(0, 1), { kind: 'rarity', rarity: 'viral' }, 1);
    expect(viral.find((c) => c.id === pets[0])!.rarity).toBe('viral');
    const back = applyDeckChange(viral, pets.slice(0, 1), { kind: 'rarity', rarity: 'rare' }, 1);
    expect(back.find((c) => c.id === pets[0])!.rarity).toBe('viral');
    expect(changes(back.find((c) => c.id === pets[0])!, { kind: 'rarity', rarity: 'rare' })).toBe(false);
    expect(deckRarities(viral)).toEqual({ common: 49, rare: 2, trending: 0, viral: 1 });
  });

  it('Rebrand changes the category, keeps the edition and the seal', () => {
    const glow = applyDeckChange(deck, pets.slice(0, 1), { kind: 'rarity', rarity: 'rare' }, 1);
    const re = applyDeckChange(glow, pets, { kind: 'type', type: 'fitness' }, 1);
    for (const id of pets) expect(re.find((c) => c.id === id)!.type).toBe('fitness');
    expect(re.find((c) => c.id === pets[0])!.rarity).toBe('rare');
    expect(re.filter((c) => c.type === 'fitness')).toHaveLength(16);
    expect(re.filter((c) => c.type === 'pets')).toHaveLength(10);
    expect(re).toHaveLength(64);
  });

  it('ads never change', () => {
    const ad = deck.find((c) => c.type === 'ads')!;
    expect(changes(ad, { kind: 'rarity', rarity: 'viral' })).toBe(false);
    expect(applyDeckChange(deck, [ad.id], { kind: 'type', type: 'pets' }, 1)).toEqual(deck);
  });

  it('the deck view groups by suit, ads last', () => {
    expect(deckBySuit(deck).map((g) => g.type)).toEqual([...SUITS, 'ads']);
  });
});

describe('the deck lasts the run', () => {
  it('the night keeps its own copy and the result saves it', () => {
    const save = makeSave();
    const ctx = ctxFromSave(save);
    const night = startNight(save, 1, ctx);
    const changed: DeckCard[] = applyDeckChange(night.deck!, [night.deck![0].id], { kind: 'rarity', rarity: 'viral' }, 1);
    const ended: NightState = { ...night, deck: changed, ended: 'asleep', earned: 10_000 };
    const after = applyResult(save, finishNight(ctx, ended));
    expect(after.deck).toEqual(changed);
    expect(save.deck[0].rarity).toBe('common');
  });

  it('saves from before the deck (version 3) start a new run, with a deck', () => {
    const old = { ...newSave(3), version: 3, day: 9, dopamine: 500, meta: { runs: 4, bestDay: 9, bestNight: 300, lifetimeDopamine: 9000 } } as unknown as Parameters<typeof migrateSave>[0];
    delete (old as { deck?: unknown }).deck;
    const m = migrateSave(old);
    expect(m.version).toBe(4);
    expect(m.day).toBe(1);
    expect(m.deck).toHaveLength(64);
    expect(m.meta.runs).toBe(4);
  });

  it('version 4 saves keep their deck', () => {
    const s = { ...newSave(3), deck: applyDeckChange(startingDeck(3), ['pets-0'], { kind: 'type', type: 'travel' }, 1) };
    expect(migrateSave(s).deck).toEqual(s.deck);
  });
});
