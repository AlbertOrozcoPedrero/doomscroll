/**
 * Night interactions, driven through the night store exactly like the screen does
 * (open a sheet → tap a row, tap the rail, swipe…), starting from hand-built situations.
 */
import { makeNightStore, makeSave, postOf } from '../../../test/fixtures';


describe('like', () => {
  it('collects the like and uses a like; it cashes the pot out (its moment, no float)', () => {
    const st = makeNightStore(makeSave(), { current: postOf({ id: 'p', type: 'pets', likeReward: 9 }), earned: 0 });
    st.getState().like();
    const n = st.getState().night;
    expect(n.earned).toBe(n.hands![0].total);
    expect(n.posts[n.index].liked).toBe(true);
    expect(st.fx.some((f) => f.type === 'float')).toBe(false);
    const left = n.likesLeft;
    st.getState().like(); // can't like twice
    expect(st.getState().night.likesLeft).toBe(left);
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
});

describe('voices', () => {
  it('the night ends with the pot unbanked: the girl with the most posts in it says her bust line', () => {
    const cur = postOf({ id: 'p', type: 'pets', girl: 'hana' });
    const pot = { posts: [{ id: 'p0', type: 'pets' as const, seen: 5 }, { id: 'p', type: 'pets' as const, seen: 5 }] };
    const st = makeNightStore(makeSave(), { sleepiness: 99.99, earned: 0, current: cur, pot });
    // (the earlier post in the pot is hana's too)
    st.setState({ night: { ...st.getState().night, posts: [...st.getState().night.posts, postOf({ id: 'p0', type: 'pets', girl: 'hana' })] } });
    st.getState().swipe();
    expect(st.getState().phase).toBe('outro-asleep');
    expect(st.fx.filter((f) => f.type === 'voice')).toEqual([{ type: 'voice', cue: { girl: 'hana', slot: 'bust', always: true } }]);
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
    st.getState().open('options');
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

