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

describe('likes with an extra', () => {
  it('a like with an item extra puts the item in the bag', () => {
    const ctx = ctxFromSave(save);
    const post = postOf({ type: 'pets', likeBonus: { kind: 'item', amount: 0, item: 'espresso' } });
    const n = likeCurrent(makeNight(save, { current: post, items: [] }), ctx);
    expect(n.items).toEqual(['espresso']);
  });
  it('a like with a pack extra queues the pack, and the store opens it with the pack flow', () => {
    const st = makeNightStore(save, { current: postOf({ type: 'pets', likeBonus: { kind: 'pack', amount: 0, pack: 'items' } }) });
    st.getState().like();
    expect(st.getState().overlay).toBe('prize');
    expect(st.getState().prize?.pack.kind).toBe('items');
    expect(st.getState().prize?.pack.name).toBe('Free Item Pack');
    expect(st.getState().night.pendingPacks ?? []).toHaveLength(0);
  });
});

describe('two free packs', () => {
  it('stack: pick from the first, then the second opens', () => {
    const post = postOf({ type: 'pets', likeBonus: { kind: 'pack', amount: 0, pack: 'items', also: { kind: 'pack', amount: 0, pack: 'feed' } } });
    const st = makeNightStore(save, { current: post });
    st.getState().like();
    expect(st.getState().prize?.pack.kind).toBe('items');
    expect(st.getState().prize?.queued).toBe(1);
    const first = st.getState().prize!.choices[0];
    st.getState().pickPrize(first.key);
    expect(st.getState().night.items).toContain(first.key);
    expect(st.getState().overlay).toBe('prize');
    expect(st.getState().prize?.pack.kind).toBe('feed');
    expect(st.getState().prize?.queued).toBe(0);
    st.getState().closePrize();
    expect(st.getState().overlay).toBeNull();
  });

  it('never open during a location event: they wait until it is over', () => {
    jest.useFakeTimers();
    const st = makeNightStore(makeSave({ location: 'bathroom' }), { locEvent: { id: 'bathroom.knock', at: 0 }, current: postOf({ type: 'pets', likeBonus: { kind: 'pack', amount: 0, pack: 'items' } }) });
    st.getState().maybeStartEvent();
    expect(st.getState().event).not.toBeNull();
    st.getState().like();
    expect(st.getState().overlay).toBeNull();
    expect(st.getState().night.pendingPacks).toHaveLength(1);
    // the event times out → the pack opens
    jest.advanceTimersByTime(BASE.locationEvents.events['bathroom.knock'].seconds * 1000 + 10);
    st.getState().eventCheck();
    expect(st.getState().overlay).toBe('prize');
    jest.useRealTimers();
  });

  it('a location event waits while a pack (or a playable ad, a sheet…) is open', () => {
    const st = makeNightStore(makeSave({ location: 'bathroom' }), { locEvent: { id: 'bathroom.knock', at: 0 }, current: postOf({ type: 'pets', likeBonus: { kind: 'pack', amount: 0, pack: 'items' } }) });
    st.getState().like();
    expect(st.getState().overlay).toBe('prize');
    st.getState().maybeStartEvent();
    expect(st.getState().event).toBeNull();
    st.getState().closePrize();
    expect(st.getState().event?.id).toBe('bathroom.knock');
  });
});

describe('free packs', () => {
  it('a Free Item Pack won at night (like, share, event, pack card) is opened, not put in the bag', () => {
    const st = makeNightStore(save, { current: postOf({ type: 'pets', likeBonus: { kind: 'item', amount: 0, item: 'itempack' } }), items: [] });
    st.getState().like();
    expect(st.getState().night.items).toEqual([]);
    expect(st.getState().overlay).toBe('prize');
    expect(st.getState().prize?.pack.kind).toBe('items');
  });

  it('have the same kind of cards as the shop pack', () => {
    for (const id of ['items', 'feed', 'phone', 'friends', 'friends-viral', 'items-trending']) {
      const open = giftPack(save, id, `t-${id}`)!;
      expect(open.choices.length).toBeGreaterThan(0);
      expect(open.choices.every((c) => c.kind === open.pack.kind)).toBe(true);
    }
  });
});

describe('post maker items', () => {
  it('one regular, rare and viral maker per good category', () => {
    const makers = allItemKeys().filter((k) => itemPost(k));
    expect(makers.filter((k) => itemPost(k)!.rarity === 'viral')).toHaveLength(8);
    expect(makers).toHaveLength(24);
  });
  it('puts a post of that category and rarity on screen now and pushes the current one down', () => {
    const ctx = ctxFromSave(save);
    const n0 = makeNight(save, { items: ['viralpost:pets'] });
    const was = n0.posts[n0.index];
    const n = useItem(ctx, n0, 0);
    const p = n.posts[n.index];
    expect(p.type).toBe('pets');
    expect(p.rarity).toBe('viral');
    expect(p.seen).toBe(true);
    expect(n.posts[n.index + 1].id).toBe(was.id);
    expect(n.earned).toBe(n0.earned + p.viewReward);
    expect(n.battery).toBe(n0.battery);
    expect(n.items).toEqual([]);
    expect(n.eventLog.at(-1)?.source).toContain(itemInfo('viralpost:pets').name);
    // two makers in a row make two different posts
    const twice = makePost(ctx, n, 'food', 'common');
    expect(twice.posts[twice.index].id).not.toBe(p.id);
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

describe('two rewards', () => {
  it('a like or a share never gives the same thing twice', () => {
    const ctx = ctxFromSave(save);
    const n = makeNight(save);
    let doubles = 0;
    for (let i = 0; i < 600; i++) {
      const p = generatePost(ctx, n, 5000 + i, { type: 'pets', rarity: 'viral' });
      for (const e of [p.share, p.likeBonus]) {
        if (!e?.also) continue;
        doubles++;
        const a = e, b = e.also;
        const same = a.kind === b.kind && (a.kind === 'dopamine' || a.kind === 'sleep' || (a.kind === 'next' && a.next?.type === b.next?.type) || (a.kind === 'item' && a.item === b.item) || (a.kind === 'pack' && a.pack === b.pack));
        expect(same).toBe(false);
      }
    }
    expect(doubles).toBeGreaterThan(50);
  });
});
