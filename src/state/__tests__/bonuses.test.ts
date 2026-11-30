/**
 * Share bonuses and like extras: 🧠, less sleepiness, "the next [X] post", a free item, a free pack.
 * Free packs open with the pack flow, one after another, and never during a location event.
 */
import { combo, makeNight, makeNightStore, makeSave, postOf } from '../../../test/fixtures';
import { BASE } from '../../game/balance';
import { ctxFromSave, generatePost, likeCurrent, nextPost, useItem } from '../../game/engine';
import { allItemKeys, itemInfo, itemStacks } from '../../game/items';
import { giftPack } from '../../game/shop';

const save = makeSave({ friends: ['food-see'] });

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
    for (const id of ['category', 'edits', 'friends', 'friends-viral', 'tags-trending']) {
      const open = giftPack(save, id, `t-${id}`)!;
      expect(open.choices.length).toBeGreaterThan(0);
      // (Edit / Hashtag cards are items)
      expect(open.choices.every((c) => c.kind === (['edits', 'tags'].includes(open.pack.kind) ? 'items' : open.pack.kind))).toBe(true);
    }
  });
});

describe('the bag', () => {
  it('stacks the same item', () => {
    const st = itemStacks(['espresso', 'likecoupon', 'espresso']);
    expect(st.find((x) => x.key === 'espresso')).toEqual({ key: 'espresso', count: 2, index: 0 });
  });
});
