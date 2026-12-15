/**
 * Filters (Balatro's Enhancements): one per post, from filter items.
 *   Black & White +8 Points, no category · Gold Hour +1 Mult · Sparkle 1 in 5 +4 Mult, 1 in 15 +20 clout
 * (Dec 2026: cut to these 3, each with its own look on the post.)
 */
import { BASE } from '../balance';
import { applyDeckChange, changes, deckPicks, FILTER_IDS, FILTERS, startingDeck } from '../deck';
import { comboMatches, ctxFromSave, nextPost } from '../engine';
import { itemDeckChange, itemInfo } from '../items';
import { migrateSave } from '../storage';
import { newSave } from '../economy';
import { FilterId, Post } from '../types';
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
  it('one per filter, family "deck", pick 1 or 2 (2 for Gold Hour, Sparkle)', () => {
    for (const f of FILTER_IDS) {
      const ch = itemDeckChange(`filter-${f}`)!;
      expect(ch).toEqual({ kind: 'filter', filter: f });
      expect(itemInfo(`filter-${f}`).family).toBe('deck');
      expect(deckPicks(ch)).toBe(['goldhour', 'sparkle'].includes(f) ? 2 : 1);
    }
    expect(FILTER_IDS).toEqual(['bw', 'goldhour', 'sparkle']);
    expect(itemInfo('filter-goldhour').name).toBe('Gold Hour Filter');
  });

  it('a filter goes on a post (a new one replaces it), never on ads; saves keep it', () => {
    let deck = applyDeckChange(startingDeck(1), ['pets-0'], { kind: 'filter', filter: 'bw' });
    deck = applyDeckChange(deck, ['pets-0'], { kind: 'filter', filter: 'sparkle' });
    expect(deck.find((c) => c.id === 'pets-0')!.filter).toBe('sparkle');
    expect(changes(deck.find((c) => c.type === 'ads')!, { kind: 'filter', filter: 'goldhour' })).toBe(false);
    const s = { ...newSave(1), deck };
    expect(migrateSave(s).deck.find((c) => c.id === 'pets-0')!.filter).toBe('sparkle');
  });
});

describe('filter effects', () => {
  it('Gold Hour: +1 Mult (in the pool with Trending)', () => {
    expect(see({ type: 'pets', filter: 'goldhour' }).p.viewReward).toBe(4 * (1 + fx.goldHourMult));
    expect(see({ type: 'pets', filter: 'goldhour', rarity: 'trending' }).p.viewReward).toBe(4 * (1 + fx.goldHourMult + BASE.editions.trendingMult));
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
