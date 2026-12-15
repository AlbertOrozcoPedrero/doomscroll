/**
 * Share bonuses and like extras: 🧠, less sleepiness, "the next [X] post", a free pack.
 * Free packs open with the pack flow, one after another, and never during a location event.
 */
import { combo, makeNight, makeSave } from '../../../test/fixtures';
import { ctxFromSave, nextPost } from '../../game/engine';
import { giftPack } from '../../game/shop';

const save = makeSave();

describe('"the next [X] post"', () => {
  it('waits however long it takes, lands once, then it is gone', () => {
    const ctx = ctxFromSave(save);
    let n = makeNight(save, { activeCombos: [combo({ kind: 'type', id: 'food' }, 1, { untilHit: true, mult: 3 })], sleepiness: 0 });
    let landed = false;
    for (let i = 0; i < 80 && !landed; i++) {
      n = nextPost(ctx, { ...n, sleepiness: 0 });
      const p = n.posts[n.index];
      if (p.type === 'food') {
        expect(p.hitCombos?.length).toBe(1);
        expect(n.activeCombos.some((c) => c.untilHit)).toBe(false);
        landed = true;
      } else expect(n.activeCombos.filter((c) => c.untilHit)).toHaveLength(1);
    }
    expect(landed).toBe(true);
  });
});

describe('free packs', () => {
  it('have the same kind of cards as the shop pack', () => {
    for (const id of ['category', 'category-trending', 'category-viral']) {
      const open = giftPack(save, id, `t-${id}`)!;
      expect(open.choices.length).toBeGreaterThan(0);
      expect(open.choices.every((c) => c.kind === open.pack.kind)).toBe(true);
    }
  });
});

