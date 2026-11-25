/**
 * Share bonuses and like extras: 🧠, less sleepiness, "the next [X] post", a free item, a free pack.
 * Free packs open with the pack flow, one after another, and never during a location event.
 */
import { combo, makeNight, makeNightStore, makeSave, postOf } from '../../../test/fixtures';
import { BASE } from '../../game/balance';
import { ctxFromSave, generatePost, likeCurrent, makePost, nextPost, useItem } from '../../game/engine';
import { allItemKeys, itemInfo, itemPost, itemStacks } from '../../game/items';
import { giftPack } from '../../game/shop';

const save = makeSave({ friends: ['mum', 'food-see'] });

describe('"the next [X] post"', () => {
  it('waits however long it takes, lands once, then it is gone', () => {
    const ctx = ctxFromSave(save);
    let n = makeNight(save, { activeCombos: [combo({ kind: 'type', id: 'food' }, 1, { untilHit: true, mult: 3 })], battery: 100, sleepiness: 0 });
    let landed = false;
    for (let i = 0; i < 80 && !landed; i++) {
      n = nextPost(ctx, { ...n, battery: 100, sleepiness: 0 });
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
    for (const id of ['items', 'feed', 'phone', 'friends', 'friends-viral', 'items-trending']) {
      const open = giftPack(save, id, `t-${id}`)!;
      expect(open.choices.length).toBeGreaterThan(0);
      expect(open.choices.every((c) => c.kind === open.pack.kind)).toBe(true);
    }
  });
});

describe('the bag', () => {
  it('has no limit and stacks the same item', () => {
    expect(BASE.items.slots).toBeGreaterThanOrEqual(99);
    const st = itemStacks(['espresso', 'powerbank', 'espresso']);
    expect(st.find((x) => x.key === 'espresso')).toEqual({ key: 'espresso', count: 2, index: 0 });
    expect(st[0].key).toBe('powerbank'); // battery family first
  });
});
