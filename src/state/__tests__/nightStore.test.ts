/**
 * Night interactions, driven through the night store exactly like the screen does
 * (open a sheet → tap a row, tap the rail, swipe…), starting from hand-built situations.
 */
import { combo, makeNightStore, makeSave, postOf } from '../../../test/fixtures';
import { applyResult } from '../../game/engine';

const share = { kind: 'dopamine' as const, amount: 10 };

describe('like', () => {
  it('collects the like, uses a like, floats the reward', () => {
    const st = makeNightStore(makeSave(), { current: postOf({ id: 'p', type: 'pets', likeReward: 9 }), earned: 0 });
    st.getState().like();
    const n = st.getState().night;
    expect(n.earned).toBe(9);
    expect(n.posts[n.index].liked).toBe(true);
    expect(st.fx).toContainEqual({ type: 'float', amount: 9, label: 'heart' });
    st.getState().like(); // can't like twice
    expect(st.getState().night.earned).toBe(9);
  });
});

describe('save for later', () => {
  it('tap saves, tap again unsaves and gives the save back', () => {
    const st = makeNightStore(makeSave(), { current: postOf({ id: 'p', type: 'pets' }), savesLeft: 1 });
    st.getState().toggleSave();
    expect(st.getState().night.saved.map((p) => p.id)).toEqual(['p']);
    expect(st.getState().night.savesLeft).toBe(0);
    st.getState().toggleSave();
    expect(st.getState().night.saved).toEqual([]);
    expect(st.getState().night.savesLeft).toBe(1);
  });

  it('no saves left: tapping does nothing', () => {
    const st = makeNightStore(makeSave(), { current: postOf({ id: 'p', type: 'pets' }), savesLeft: 0 });
    st.getState().toggleSave();
    expect(st.getState().night.saved).toEqual([]);
  });
});

describe('show a saved post', () => {
  const setup = (o = {}) => {
    const s1 = postOf({ id: 's1', type: 'pets', viewReward: 6, saved: true, seen: true });
    const s2 = postOf({ id: 's2', type: 'food', saved: true, seen: true });
    const cur = postOf({ id: 'cur', type: 'drama' });
    const st = makeNightStore(makeSave(), { current: cur, saved: [s1, s2], battery: 50, earned: 0, ...o });
    return { st, cur };
  };

  it('needs the saved list open (a tap on a closing sheet is ignored)', () => {
    const { st } = setup();
    expect(st.getState().showSaved('s1')).toBe(false);
    expect(st.getState().night.saved).toHaveLength(2);
  });

  it('takes the screen, pushes the current post down, is seen fresh, costs no battery', () => {
    const { st, cur } = setup();
    st.getState().open('saved');
    expect(st.getState().showSaved('s1')).toBe(true);
    const n = st.getState().night;
    expect(st.getState().overlay).toBe(null);
    expect(n.posts[n.index].id).toMatch(/^s1-again/);
    expect(n.posts[n.index + 1].id).toBe(cur.id);
    expect(n.saved.map((p) => p.id)).toEqual(['s2']);
    expect(n.battery).toBe(50);
    expect(n.earned).toBeGreaterThan(0); // its Seen reward
    n.posts.forEach((p, i) => expect(p.index).toBe(i));
  });

  it('a quick double tap only uses one saved post', () => {
    const { st } = setup();
    st.getState().open('saved');
    st.getState().showSaved('s1');
    expect(st.getState().showSaved('s2')).toBe(false);
    expect(st.getState().night.saved.map((p) => p.id)).toEqual(['s2']);
  });

  it('active combos can land on the shown post', () => {
    const { st } = setup({ activeCombos: [combo({ kind: 'type', id: 'pets' }, 3)] });
    st.getState().open('saved');
    st.getState().showSaved('s1');
    const n = st.getState().night;
    expect(n.posts[n.index].hitCombos?.length).toBe(1);
    expect(n.activeCombos.find((c) => c.key === 'fx-combo')?.remaining).toBe(2);
  });

  it('scrolling back onto the pushed-down post: no rewards twice, costs battery, combos count down', () => {
    const { st, cur } = setup({ activeCombos: [combo({ kind: 'type', id: 'food' }, 3)] });
    st.getState().open('saved');
    st.getState().showSaved('s1');
    const before = st.getState().night;
    expect(st.getState().swipe()).toBe(true);
    const n = st.getState().night;
    expect(n.posts[n.index].id).toBe(cur.id);
    expect(n.earned).toBe(before.earned);
    expect(n.battery).toBeLessThan(before.battery);
    expect(n.activeCombos.find((c) => c.key === 'fx-combo')?.remaining).toBe(before.activeCombos[0].remaining - 1);
    // and the feed goes on after it
    expect(st.getState().swipe()).toBe(true);
    expect(st.getState().night.posts[st.getState().night.index].seen).toBe(true);
  });

  it('the post already on screen can not be shown (and its save is kept)', () => {
    const p = postOf({ id: 'p', type: 'pets', saved: true });
    const st = makeNightStore(makeSave(), { current: p, saved: [p] });
    st.getState().open('saved');
    expect(st.getState().showSaved('p')).toBe(false);
    expect(st.getState().night.saved).toHaveLength(1);
  });

  it('saved posts carry over to the next night', () => {
    const save = makeSave();
    const st = makeNightStore(save, { current: postOf({ id: 'keep', type: 'pets' }), savesLeft: 1, earned: 9999 });
    st.getState().toggleSave();
    st.getState().open('sleepAsk');
    st.getState().confirmSleep();
    const next = applyResult(save, st.getState().finish());
    expect(next.saved.map((p) => p.id)).toEqual(['keep']);
  });
});

describe('share', () => {
  it('needs the share sheet open and a friend of the same category', () => {
    const save = makeSave({ friends: ['food-see'] }); // 'food-see' = food
    const pets = makeNightStore(save, { current: postOf({ type: 'pets', share }), earned: 0 });
    pets.getState().open('share');
    pets.getState().shareTo('food-see');
    expect(pets.getState().night.earned).toBe(0);

    const food = makeNightStore(save, { current: postOf({ type: 'food', share }), earned: 0 });
    food.getState().shareTo('food-see'); // sheet not open: ignored
    expect(food.getState().night.earned).toBe(0);
    food.getState().open('share');
    food.getState().shareTo('food-see');
    const n = food.getState().night;
    expect(n.earned).toBe(10);
    expect(n.sharedTo).toEqual(['food-see']);
    expect(n.posts[n.index].shared).toBe(true);
    expect(food.getState().overlay).toBe(null);
  });
});

describe('follow', () => {
  it('follow (1) → Following, tap again unfollows and gives the follow back', () => {
    const st = makeNightStore(makeSave(), { current: postOf({ id: 'acc', type: 'travel', tags: ['wanderlust'] }), followsLeft: 1 });
    st.getState().follow();
    expect(st.getState().night.followed).toHaveLength(1);
    expect(st.getState().night.followsLeft).toBe(0);
    st.getState().unfollow();
    expect(st.getState().night.followed).toHaveLength(0);
    expect(st.getState().night.followsLeft).toBe(1);
  });
});

describe('items', () => {
  it('Friend Request / Upgrade Token change your save right away and say who you got', () => {
    const st = makeNightStore(makeSave({ friends: ['mum'] }), { items: ['friendrequest', 'upgradetoken'] });
    st.getState().open('items');
    st.getState().useItem(0);
    expect(st.getState().save.friends.length).toBe(2);
    st.getState().open('items');
    st.getState().useItem(0);
    expect(Object.values(st.getState().save.upgrades).reduce((a, x) => a + x, 0)).toBe(Object.values(makeSave().upgrades).reduce((a, x) => a + x, 0) + 1);
    expect(st.getState().night.items).toEqual([]);
    expect(st.getState().night.eventLog.some((l) => l.source === 'Friend Request')).toBe(true);
  });

  it('needs the bag open; one tap uses exactly one item', () => {
    const st = makeNightStore(makeSave(), { items: ['likecoupon', 'espresso'], likesLeft: 5 });
    st.getState().useItem(0);
    expect(st.getState().night.items).toHaveLength(2);
    st.getState().open('items');
    st.getState().useItem(0);
    st.getState().useItem(0); // second tap while the bag closes
    expect(st.getState().night.items).toEqual(['espresso']);
    expect(st.getState().night.likesLeft).toBe(6);
  });
});

describe('pausing', () => {
  it('an open sheet or tab freezes swiping and drowsiness', () => {
    const st = makeNightStore(makeSave(), { sleepiness: 10 });
    st.getState().open('options');
    expect(st.getState().swipe()).toBe(false);
    st.getState().tick(5);
    expect(st.getState().night.sleepiness).toBe(10);
    st.getState().close();
    expect(st.getState().swipe()).toBe(true);
  });

  it('empty tabs can not be opened, and a tab that empties closes itself', () => {
    const st = makeNightStore(makeSave({ friends: [] }));
    st.getState().setTab('friends');
    expect(st.getState().tab).toBe('foryou');
    const withFriend = makeSave({ friends: ['food-see'] });
    st.getState().setSave(withFriend);
    st.getState().setTab('friends');
    expect(st.getState().tab).toBe('friends');
    st.getState().setSave({ ...withFriend, friends: [] });
    expect(st.getState().tab).toBe('foryou');
  });
});

describe('end of the night', () => {
  it("going to sleep needs tonight's target", () => {
    const st = makeNightStore(makeSave(), { earned: 0 });
    st.getState().open('sleepAsk');
    expect(st.getState().overlay).toBe(null);
  });

  it('Go sleep: confirm → outro straight away (no ad offer), then the end card', () => {
    const st = makeNightStore(makeSave(), { earned: 9999 }, { adReady: true });
    st.getState().open('sleepAsk');
    st.getState().confirmSleep();
    expect(st.getState().phase).toBe('outro-asleep');
    expect(st.getState().night.wentToSleep).toBe(true);
    st.getState().outroDone();
    expect(st.getState().phase).toBe('end');
    expect(st.getState().finish()).toMatchObject({ reason: 'asleep', wentToSleep: true });
  });

  it('no stay-awake ad: running out of battery / sleep below the target goes straight to the outro', () => {
    const st = makeNightStore(makeSave(), { battery: 1, earned: 0 }, { adReady: true });
    st.getState().swipe();
    expect(st.getState().phase).toBe('outro-battery');
    expect(st.getState().prompt).toBe(null);
  });

  it('(revive kept in code, off by default) with a revive left: stay-awake offer → watch the ad → keep playing', () => {
    const st = makeNightStore(makeSave(), { battery: 1, earned: 0, revivesLeft: 1 }, { adReady: true });
    st.getState().swipe();
    expect(st.getState().phase).toBe('prompt');
    expect(st.getState().prompt).toBe('battery');
    expect(st.getState().swipe()).toBe(false);
    st.getState().stayAwake(true);
    expect(st.getState().phase).toBe('playing');
    expect(st.getState().night.ended).toBe(null);
    expect(st.getState().night.battery).toBeGreaterThan(0);
  });

  it('battery dies, no ad: phone-died outro → next night 100% battery and −50 sleepiness', () => {
    const save = makeSave();
    const st = makeNightStore(save, { battery: 1, earned: 9999, sleepiness: 70 });
    st.getState().swipe();
    expect(st.getState().phase).toBe('outro-battery');
    st.getState().outroDone();
    const next = applyResult(save, st.getState().finish());
    expect(next.batteryPct).toBe(100);
    expect(next.sleepPct).toBeLessThanOrEqual(30) // 70 + the last post's sleepiness − 50;
  });

  it('nothing can be done once the night is over', () => {
    const st = makeNightStore(makeSave(), { current: postOf({ type: 'pets' }), battery: 1, earned: 9999 });
    st.getState().swipe();
    st.getState().like();
    st.getState().open('saved');
    expect(st.getState().overlay).toBe(null);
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

