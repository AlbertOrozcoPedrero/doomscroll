/**
 * Filters (Balatro's Enhancements): one per post, working on the hand it scores in (hands.test.ts has the maths).
 *   Black & White wild (any category) · Gold Hour ×1.5 Mult, 1 in 4 wears off · Sparkle 1 in 3 +4 Mult, 1 in 15 +10 clout
 */
import { BASE } from '../balance';
import { FILTER_IDS, FILTERS, startingDeck } from '../deck';
import { comboMatches, ctxFromSave, finishNight, likeCurrent, nextPost } from '../engine';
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

describe('filters', () => {
  it('the filters', () => {
    expect(FILTER_IDS).toEqual(['bw', 'goldhour', 'sparkle']);
  });

  it('saves keep a post\'s filter', () => {
    const deck = startingDeck(1).map((c) => (c.id === 'pets-0' ? { ...c, filter: 'sparkle' as const } : c));
    const s = { ...newSave(1), deck };
    expect(migrateSave(s).deck.find((c) => c.id === 'pets-0')!.filter).toBe('sparkle');
  });
});

describe('filter effects', () => {
  it('numbers', () => {
    expect(fx).toEqual({ goldHourXMult: 1.5, goldHourFadeChance: 0.25, sparkleMultChance: 1 / 3, sparkleMult: 4, sparkleCloutChance: 1 / 15, sparkleClout: 10 });
  });

  it('a filter leaves the post\'s own Seen and Like alone (it works in its hand)', () => {
    for (const filter of FILTER_IDS as FilterId[]) expect(see({ id: `p-${filter}`, type: 'pets', filter }).p).toMatchObject({ viewReward: 4, likeReward: 6 });
  });

  it('Black & White: wild, it goes into the hand as any category (and counts as any category for combos)', () => {
    const { n, ctx } = see({ type: 'travel', filter: 'bw' });
    expect(likeCurrent(n, ctx).pot?.posts.at(-1)).toMatchObject({ id: 'p', wild: true });
    expect(comboMatches({ kind: 'type', id: 'pets' }, { type: 'travel', tags: [], filter: 'bw' })).toBe(true);
  });

  it('Gold Hour: each time its hand scores, 1 in 4 it wears off; its deck card loses it after the night', () => {
    let faded = 0;
    for (let k = 0; k < 200; k++) {
      const save = makeSave();
      const ctx = ctxFromSave(save);
      const card = { id: `pets-g${k}`, type: 'pets' as const, rarity: 'common' as const, filter: 'goldhour' as const };
      let n = makeNight(save, { current: postOf({ id: 'cur', type: 'ads' }), deck: [card, { id: 'x', type: 'pets', rarity: 'common' }] });
      for (const [j, o] of ([{ card: card.id, filter: 'goldhour' }, {}, {}, {}, {}] as Partial<Post>[]).entries()) {
        const posts = n.posts.slice();
        posts[n.index + 1] = postOf({ id: `g${k}-${j}`, index: n.index + 1, type: 'pets', ...o });
        n = likeCurrent(nextPost(ctx, { ...n, posts }), ctx);
      }
      expect(n.hands).toHaveLength(1);
      const r = finishNight(ctx, { ...n, ended: 'asleep' });
      const after = r.deck!.find((c) => c.id === card.id)!;
      if (n.faded?.includes(card.id)) {
        faded++;
        expect(after.filter).toBeUndefined();
      } else expect(after.filter).toBe('goldhour');
    }
    expect(faded).toBeGreaterThan(30);
    expect(faded).toBeLessThan(75);
  });

  it('Sparkle: luck rolled once when seen (sometimes +4 Rush in its hand, rarely +10 clout)', () => {
    let lucky = 0;
    let rich = 0;
    for (let k = 0; k < 300; k++) {
      const { p, n, ctx } = see({ id: `s${k}`, type: 'pets', filter: 'sparkle' });
      expect(p.viewReward).toBe(4);
      const inHand = likeCurrent(n, ctx).pot?.posts.at(-1);
      expect(inHand?.sparkle).toBe(p.sparkled?.mult ? true : undefined);
      if (p.sparkled?.mult) lucky++;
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
