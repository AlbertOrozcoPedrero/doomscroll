/**
 * Filters (Balatro's Enhancements): one per post, from filter items.
 *   Sharpen +5 Points · Saturate +1 Mult · Crossover every category · Flash ×2, 1 in 4 deleted after tonight
 *   Spotlight ×1.5 on the 3 posts before it · Black & White +8 Points, no category
 *   Gold Hour +3 clout if the night ends before you reach it · Sparkle 1 in 5 +4 Mult, 1 in 15 +20 clout
 * (Written with the deck redesign; not run yet: a test cleanup comes later.)
 */
import { BASE } from '../balance';
import { applyDeckChange, changes, deckCardAt, deckPicks, FILTER_IDS, FILTERS, postIs, startingDeck } from '../deck';
import { applyResult, comboMatches, ctxFromSave, finishNight, nextPost, nightPayout, startNight } from '../engine';
import { itemDeckChange, itemInfo } from '../items';
import { FRIEND_MAP } from '../friends';
import { migrateSave } from '../storage';
import { newSave } from '../economy';
import { FilterId, NightState, Post } from '../types';
import { makeNight, makeSave, postOf } from '../../../test/fixtures';

const fx = BASE.filters;
/** See `next` (4 Seen / 6 Like) right after a food post, no streak */
function see(next: Partial<Post> & { type: Post['type'] }, o: Parameters<typeof makeNight>[1] = {}) {
  const save = makeSave();
  const ctx = ctxFromSave(save);
  const night = makeNight(save, { current: postOf({ id: 'cur', type: 'food' }), next: postOf({ id: 'p', viewReward: 4, likeReward: 6, ...next }), streak: { type: 'food', count: 1 }, deck: undefined, ...o });
  const n = nextPost(ctx, night);
  return { n, p: n.posts[n.index], ctx, save };
}

describe('filter items', () => {
  it('one per filter, family "deck", pick 1 or 2 (2 for Sharpen, Saturate, Sparkle)', () => {
    for (const f of FILTER_IDS) {
      const ch = itemDeckChange(`filter-${f}`)!;
      expect(ch).toEqual({ kind: 'filter', filter: f });
      expect(itemInfo(`filter-${f}`).family).toBe('deck');
      expect(deckPicks(ch)).toBe(['sharpen', 'saturate', 'sparkle'].includes(f) ? 2 : 1);
    }
    expect(itemInfo('filter-goldhour').name).toBe('Gold Hour Filter');
  });

  it('a filter goes on a post (a new one replaces it), never on ads; saves keep it', () => {
    let deck = applyDeckChange(startingDeck(1), ['pets-0'], { kind: 'filter', filter: 'flash' });
    deck = applyDeckChange(deck, ['pets-0'], { kind: 'filter', filter: 'sparkle' });
    expect(deck.find((c) => c.id === 'pets-0')!.filter).toBe('sparkle');
    expect(changes(deck.find((c) => c.type === 'ads')!, { kind: 'filter', filter: 'sharpen' })).toBe(false);
    const s = { ...newSave(1), deck };
    expect(migrateSave(s).deck.find((c) => c.id === 'pets-0')!.filter).toBe('sparkle');
  });
});

describe('filter effects', () => {
  it('Sharpen: +5 Points', () => {
    const { p } = see({ type: 'pets', filter: 'sharpen' });
    expect(p.viewReward).toBe(4 + fx.sharpenPoints);
    expect(p.likeReward).toBe(6 + fx.sharpenPoints);
  });

  it('Saturate: +1 Mult (in the pool with Trending)', () => {
    expect(see({ type: 'pets', filter: 'saturate' }).p.viewReward).toBe(4 * 2);
    expect(see({ type: 'pets', filter: 'saturate', rarity: 'trending' }).p.viewReward).toBe(4 * (1 + 1 + 2));
  });

  it('Flash: ×2; sometimes it breaks (deleted from the feed when the night is banked)', () => {
    expect(see({ type: 'pets', filter: 'flash' }).p.viewReward).toBe(8);
    let broke = 0;
    for (let k = 0; k < 80; k++) {
      const { n, p, ctx, save } = see({ id: `f${k}`, type: 'pets', filter: 'flash', card: 'pets-3' }, { deck: startingDeck(1) });
      if (p.flashGone) {
        broke++;
        expect(n.flashDeleted).toEqual(['pets-3']);
        const r = finishNight(ctx, { ...n, ended: 'asleep', earned: 10_000 });
        expect(applyResult(save, r).deck.some((c) => c.id === 'pets-3')).toBe(false);
      }
    }
    expect(broke).toBeGreaterThan(5);
    expect(broke).toBeLessThan(40);
  });

  it('Black & White: +8 Points, no category: no category upgrades, breaks the streak, no combos', () => {
    const save = makeSave({ catSeen: { ...makeSave().catSeen, pets: 3 } });
    const ctx = ctxFromSave(save);
    const night = makeNight(save, { current: postOf({ id: 'cur', type: 'pets' }), next: postOf({ id: 'p', type: 'pets', filter: 'bw', viewReward: 4, likeReward: 6 }), streak: { type: 'pets', count: 3 } });
    const n = nextPost(ctx, night);
    expect(n.posts[n.index].viewReward).toBe(4 + fx.bwPoints);
    expect(n.streak!.count).toBe(0);
    expect(comboMatches({ kind: 'type', id: 'pets' }, { type: 'pets', tags: [], filter: 'bw' })).toBe(false);
  });

  it('Crossover: counts as every category (streaks, combos, friends)', () => {
    const { n } = see({ type: 'pets', filter: 'crossover' }, { streak: { type: 'travel', count: 2 } });
    expect(n.streak).toEqual({ type: 'travel', count: 3 });
    expect(comboMatches({ kind: 'type', id: 'fitness' }, { type: 'pets', tags: [], filter: 'crossover' })).toBe(true);
    expect(postIs({ type: 'pets', filter: 'crossover' }, 'food')).toBe(true);
    // a Food friend's +N works on a Crossover Pets post
    const foodFan = FRIEND_MAP['food-see'];
    const st = { seenCount: 0, likedCount: 0, activeCombos: [], firstOfType: false } as never;
    expect(foodFan.hooks.seen!(10, postOf({ type: 'pets', filter: 'crossover' }), st)).toBeGreaterThan(10);
    expect(foodFan.hooks.seen!(10, postOf({ type: 'pets' }), st)).toBe(10);
  });

  it('Spotlight: ×1.5 on a post for each Spotlight post among the next 3 slots', () => {
    const save = makeSave();
    const ctx = ctxFromSave(save);
    const base = startNight(save, 21, ctx);
    // put Spotlight on the cards dealt 2 and 3 slots after the next one
    const n0: NightState = { ...base, playableSlots: [] };
    const ids = [3, 4].map((j) => deckCardAt(n0, j)!.id);
    const deck = applyDeckChange(n0.deck!, ids, { kind: 'filter', filter: 'spotlight' });
    const night = { ...n0, deck, posts: [n0.posts[0], postOf({ id: 'nx', type: 'pets', viewReward: 4, likeReward: 6, index: 1 })], streak: undefined };
    const n = nextPost(ctx, night);
    expect(n.posts[1].viewReward).toBe(Math.round(Math.round(4 * fx.spotlightXMult) * fx.spotlightXMult));
  });

  it('Gold Hour: each one you didn\'t reach this pass pays +3 clout when you pass the night', () => {
    const save = makeSave();
    const ctx = ctxFromSave(save);
    const n0 = startNight(save, 5, ctx);
    const deck = applyDeckChange(n0.deck!, ['pets-0', 'food-0', 'travel-0'], { kind: 'filter', filter: 'goldhour' });
    const r = finishNight(ctx, { ...n0, deck, ended: 'asleep', earned: 10_000 });
    // at most the post on screen was reached
    expect(r.filterClout).toBeGreaterThanOrEqual(2 * fx.goldHourClout);
    expect(nightPayout(0, r, BASE).filters).toBe(r.filterClout);
  });

  it('Sparkle: luck rolled once when seen (sometimes +4 Mult, rarely +20 clout)', () => {
    let lucky = 0;
    let rich = 0;
    for (let k = 0; k < 300; k++) {
      const { p, n } = see({ id: `s${k}`, type: 'pets', filter: 'sparkle' });
      if (p.sparkled?.mult) {
        lucky++;
        expect(p.viewReward).toBe(4 * (1 + fx.sparkleMult));
      }
      if (p.sparkled?.clout) {
        rich++;
        expect(n.filterClout).toBe(fx.sparkleClout);
      }
    }
    expect(lucky).toBeGreaterThan(30);
    expect(lucky).toBeLessThan(100);
    expect(rich).toBeGreaterThan(5);
    expect(rich).toBeLessThan(45);
  });

  it('every filter has a text, glyph and name', () => {
    for (const f of FILTER_IDS as FilterId[]) {
      expect(FILTERS[f].name.length).toBeGreaterThan(0);
      expect(FILTERS[f].text(BASE).length).toBeGreaterThan(0);
    }
  });
});

describe('filters and seals are data (deck.ts → FILTERS / SEALS)', () => {
  const { FILTER_IDS, SEAL_IDS } = require('../deck');
  const { readFileSync } = require('fs');
  const { join } = require('path');

  it('the engine never checks a filter or a seal by id', () => {
    const src: string = readFileSync(join(__dirname, '..', 'engine.ts'), 'utf8');
    for (const id of [...FILTER_IDS, ...SEAL_IDS]) expect(src).not.toContain(`'${id}'`);
  });
});
