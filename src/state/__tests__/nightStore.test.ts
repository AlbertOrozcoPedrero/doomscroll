/**
 * Night interactions, driven through the night store exactly like the screen does
 * (open a sheet → tap a row, tap the rail, swipe…), starting from hand-built situations.
 */
import { makeNightStore, makeSave, postOf } from '../../../test/fixtures';


describe('like', () => {
  it('the post goes into the hand, once; nothing floats', () => {
    const st = makeNightStore(makeSave(), { current: postOf({ id: 'p', type: 'pets', likeReward: 9 }), earned: 0 });
    st.getState().like();
    const n = st.getState().night;
    expect(n.pot?.posts.map((p) => p.id)).toEqual(['p']);
    expect(n.earned).toBe(0);
    expect(n.posts[n.index].liked).toBe(true);
    expect(st.fx.some((f) => f.type === 'float')).toBe(false);
    st.getState().like(); // can't like twice
    expect(st.getState().night).toBe(n);
  });

  it('save and put back; not while something is open', () => {
    const st = makeNightStore(makeSave(), { current: postOf({ id: 'p', type: 'pets' }), next: postOf({ id: 'q', type: 'food' }) });
    st.getState().toggleSave();
    st.getState().swipe();
    expect(st.getState().night.sleepiness).toBe(0);
    st.getState().open('options');
    st.getState().putBack(0);
    expect(st.getState().night.saved).toHaveLength(1);
    st.getState().close();
    st.getState().putBack(0);
    const n = st.getState().night;
    expect([n.posts[n.index].id, n.posts[n.index + 1].id, n.saved]).toEqual(['p', 'q', []]);
  });
});

describe('pausing', () => {
  it('an open sheet or tab freezes swiping', () => {
    const st = makeNightStore(makeSave());
    st.getState().open('options');
    expect(st.getState().swipe()).toBe(false);
    st.getState().close();
    expect(st.getState().swipe()).toBe(true);
  });
});

describe('end of the night', () => {
  /** no scrolls left, one like left and 4 posts in the hand: liking the post on screen ends the night */
  const last = { sleepiness: 100, likesLeft: 1, earned: 0, current: postOf({ id: 'p', type: 'pets' }), pot: { posts: [0, 1, 2, 3].map((k) => ({ id: `h${k}`, type: 'food' as const, seen: 1 })) } };

  it('out of likes below the target: straight to the outro', () => {
    const st = makeNightStore(makeSave(), last);
    // (no scrolling past it)
    expect(st.getState().swipe()).toBe(false);
    expect(st.getState().night.ended).toBe(null);
    st.getState().like();
    expect(st.getState().night.ended).toBe('hands');
    expect(st.getState().phase).toBe('outro-asleep');
  });

  it('the target reached: beaten, no falling asleep', () => {
    const st = makeNightStore(makeSave(), { ...last, likesLeft: 11, target: 10 });
    st.getState().like();
    expect(st.getState().night).toMatchObject({ ended: 'target', likesLeft: 10 });
    expect(st.getState().phase).toBe('beaten');
  });

  it('nothing can be done once the night is over', () => {
    const st = makeNightStore(makeSave(), last);
    st.getState().like();
    st.getState().like();
    st.getState().toggleSave();
    st.getState().open('options');
    expect(st.getState().overlay).toBe(null);
    expect(st.getState().night.saved ?? []).toEqual([]);
  });

  it('swipe sideways to look around: the night pauses, back to the phone resumes; not while something else is open', () => {
    const st = makeNightStore(makeSave(), { current: postOf({ type: 'pets' }) });
    st.getState().look('left');
    expect(st.getState().overlay).toBe('look');
    expect(st.getState().lookDir).toBe('left');
    expect(st.getState().isPaused()).toBe(true);
    st.getState().look('right'); // already looking: ignored
    expect(st.getState().lookDir).toBe('left');
    st.getState().close();
    expect(st.getState().overlay).toBe(null);
    expect(st.getState().isPaused()).toBe(false);
    st.getState().open('options');
    st.getState().look('right');
    expect(st.getState().overlay).toBe('options');
  });
});

it('scrolling past a #duet puts a random object in your bar; a full bar gets nothing', () => {
  for (const [objects, more] of [[[], 1], [['make.viral', 'make.bw'], 0]] as const) {
    const st = makeNightStore(makeSave({ objects: [...objects] }), { current: postOf({ id: 'p', type: 'pets', seal: 'duet' }), next: postOf({ id: 'q', type: 'food' }) });
    st.getState().swipe();
    expect(st.getState().save.objects).toHaveLength(objects.length + more);
  }
});

it('#motivation goes into your clout as its hand scores, not at the end', () => {
  const save = makeSave({ clout: 4 });
  const st = makeNightStore(save, { target: 1e6, likesLeft: 11, current: postOf({ id: 'p', type: 'pets' }), pot: { posts: [0, 1, 2, 3].map((k) => ({ id: `h${k}`, type: 'pets' as const, seen: 1, ...(k ? {} : { seal: 'motivation' as const }) })) } });
  st.getState().like();
  expect(st.getState().night.sealBank).toBe(5);
  expect(st.getState().save.clout).toBe(9);
  // your friends that count your clout see it in the next hand
  expect(st.getState().ctx.run.clout).toBe(9);
});

it('the friend that pays for a Full: into your clout as the Full scores, nothing for another hand', () => {
  const like5 = (types: ('pets' | 'food')[]) => {
    const st = makeNightStore(makeSave({ clout: 4, friends: ['rule.tripledoublepay.3'] }), { target: 1e6, likesLeft: 11, current: postOf({ id: 'p', type: types[4] }), pot: { posts: types.slice(0, 4).map((type, k) => ({ id: `h${k}`, type, seen: 1 })) } });
    st.getState().like();
    return st.getState();
  };
  const full = like5(['pets', 'pets', 'food', 'food', 'pets']);
  expect(full.night.hands![0]).toMatchObject({ id: 'full', clout: 3, pays: [{ clout: 3, friend: 'rule.tripledoublepay.3' }] });
  expect(full.save.clout).toBe(7);
  expect(like5(['pets', 'pets', 'pets', 'pets', 'pets']).save.clout).toBe(4);
});

it('the friend that pays for bad posts: into your clout as each one comes, once', () => {
  const st = makeNightStore(makeSave({ clout: 4, friends: ['rule.badpay.1'] }), { current: postOf({ id: 'p', type: 'pets' }), next: postOf({ id: 'q', type: 'ads', bad: 'ex' }) });
  st.getState().swipe();
  expect(st.getState().save.clout).toBe(5);
  expect(st.fx.filter((e) => e.type === 'friendPay')).toEqual([{ type: 'friendPay', id: 'rule.badpay.1', amount: 1 }]);
  st.getState().swipe();
  expect(st.getState().save.clout).toBe(5 + (st.getState().night.posts[st.getState().night.index].type === 'ads' ? 1 : 0));
});

it('the friend that pays for a 3rd like flies its own clout, not the one that pays for bad posts', () => {
  const save = makeSave({ clout: 4, friends: ['rule.badpay.1', 'rule.thirdlike.2'] });
  const deck = save.deck.map((c) => ({ ...c, likes: 2 }));
  const card = deck.find((c) => c.type === 'pets')!.id;
  const st = makeNightStore({ ...save, deck }, { target: 1e6, likesLeft: 11, deck, current: postOf({ id: 'p', type: 'pets', card }) });
  st.getState().like();
  expect(st.getState().save.clout).toBe(6);
  expect(st.fx.filter((e) => e.type === 'friendPay')).toEqual([{ type: 'friendPay', id: 'rule.thirdlike.2', amount: 2 }]);
});
