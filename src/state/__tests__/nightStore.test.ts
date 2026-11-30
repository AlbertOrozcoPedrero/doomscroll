/**
 * Night interactions, driven through the night store exactly like the screen does
 * (open a sheet → tap a row, tap the rail, swipe…), starting from hand-built situations.
 */
import { combo, makeNightStore, makeSave, postOf } from '../../../test/fixtures';
import { applyResult } from '../../game/engine';
import { getBalance } from '../../game/balance';
import { AMOUNTS } from '../../game/testing/sampleItems';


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

describe('items', () => {
  it('Friend Request / Upgrade Token change your save right away and say who you got', () => {
    const st = makeNightStore(makeSave({ friends: [] }), { items: ['friendrequest', 'upgradetoken'] });
    st.getState().open('items');
    st.getState().useItem(0);
    expect(st.getState().save.friends.length).toBe(AMOUNTS.friendsUncommon);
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
  it('no stay-awake ad: falling asleep below the target goes straight to the outro', () => {
    const st = makeNightStore(makeSave(), { sleepiness: 99.99, earned: 0 }, { adReady: true });
    st.getState().swipe();
    expect(st.getState().phase).toBe('outro-asleep');
    expect(st.getState().prompt).toBe(null);
  });

  it('(revive kept in code, off by default) with a revive left: stay-awake offer → watch the ad → keep playing', () => {
    const st = makeNightStore(makeSave(), { sleepiness: 99.99, earned: 0, revivesLeft: 1 }, { adReady: true });
    st.getState().swipe();
    expect(st.getState().phase).toBe('prompt');
    expect(st.getState().prompt).toBe('asleep');
    expect(st.getState().swipe()).toBe(false);
    st.getState().stayAwake(true);
    expect(st.getState().phase).toBe('playing');
    expect(st.getState().night.ended).toBe(null);
    expect(st.getState().night.sleepiness).toBeLessThan(100);
  });

  it('nothing can be done once the night is over', () => {
    const st = makeNightStore(makeSave(), { current: postOf({ type: 'pets' }), sleepiness: 99.99, earned: 9999 });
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

