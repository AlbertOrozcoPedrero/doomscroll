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

describe('saved posts', () => {
  it('tonight\'s saved posts go to the save (they may come back tomorrow)', () => {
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
    st.getState().open('items');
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

