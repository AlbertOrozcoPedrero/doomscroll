/**
 * Seen hands at night: the chain tracker (the photo strip: cards by run, the hand now and what it would pay)
 * and the scoring moment (the anime cut-in) (queued, never blocking; its 🧠 shows in the HUD once it lands; night-end hands play
 * before the summary).
 */
import { act, render, screen } from '@testing-library/react-native';
import { makeNightStore, makeSave, postOf } from '../../../test/fixtures';
import { NightState, Post, SaveData, TypeId } from '../../game/types';
import { NightStore } from '../../state/nightStore';
import { useRunStore } from '../../state/runStore';
import { NightScreen } from '../NightScreen';
import { handDuration } from '../../components/HandScoreLayer';

jest.useFakeTimers();

async function show(save: SaveData, store: NightStore) {
  useRunStore.setState({ save, screen: { name: 'night', key: 1 } });
  await render(<NightScreen save={save} store={store} onFinish={jest.fn()} onExit={jest.fn()} />);
  await act(async () => {
    jest.advanceTimersByTime(100);
  });
}
/** time passes in small steps (the moment's stages chain promises between timers) */
async function tick(ms: number) {
  for (let t = 0; t < ms; t += 40) await act(async () => void jest.advanceTimersByTime(40));
}

/** the next post becomes one of `type` (4 Seen), then swipe to it */
async function see(store: NightStore, type: TypeId) {
  await act(async () => {
    const n: NightState = store.getState().night;
    const posts = n.posts.slice();
    posts[n.index + 1] = postOf({ id: `p${n.index + 1}`, type, index: n.index + 1, viewReward: 4, likeReward: 6 } as Partial<Post> & { type: TypeId });
    store.setState({ night: { ...n, posts, sleepiness: 0 } });
    store.getState().swipe();
  });
}
const earnedShown = () => screen.getByTestId('hud-earned');
const textOf = (id: string) => {
  const el = screen.getByTestId(id);
  const flat = (c: unknown): string => (typeof c === 'string' || typeof c === 'number' ? String(c) : Array.isArray(c) ? c.map(flat).join('') : c && typeof c === 'object' && 'props' in (c as any) ? flat((c as any).props.children) : '');
  return flat(el.props.children);
};

describe('the chain tracker', () => {
  it('the photo strip: the hand now, its cards in order (a heart on liked ones) and what it would pay; nothing named before a hand', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { current: postOf({ id: 'cur', type: 'ads' }) });
    await show(save, store);
    expect(screen.getByTestId('hand-tracker')).toBeTruthy();
    expect(screen.queryByTestId('hand-now')).toBeNull();
    await see(store, 'pets');
    expect(screen.getByTestId('hand-chip-p1')).toBeTruthy();
    expect(screen.queryByTestId('hand-now')).toBeNull();
    await see(store, 'pets');
    expect(textOf('hand-now')).toBe('DOUBLE');
    expect(screen.queryByTestId('hand-could')).toBeNull();
    // no likes: its fixed 🧠 + its posts' Seen (10 + 4 + 4), no multiplier shown
    expect(textOf('hand-preview-total')).toBe('+18');
    expect(screen.queryByTestId('hand-preview-mult')).toBeNull();
    // like the 2nd pets post: a heart on its card, and ×(1 + 1)
    await act(async () => store.getState().like());
    expect(screen.getAllByTestId('hand-like-badge')).toHaveLength(1);
    expect(textOf('hand-preview-mult')).toBe('×2');
    expect(textOf('hand-preview-total')).toBe(`+${(10 + 4 + 4 + 6) * 2}`);
    await see(store, 'food');
    await see(store, 'food');
    expect(textOf('hand-now')).toBe('TWO DOUBLES');
    expect(textOf('hand-preview-total')).toBe(`+${(30 + 16 + 6) * 2}`);
  });
});

describe('the scoring moment', () => {
  it('plays when a hand scores; the HUD counts its 🧠 only once it lands; scrolling goes on meanwhile', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { current: postOf({ id: 'cur', type: 'ads' }) });
    await show(save, store);
    await see(store, 'pets');
    await see(store, 'pets');
    await see(store, 'ads');
    const n = store.getState().night;
    const h = n.hands![0];
    expect(h.id).toBe('double');
    expect(screen.getByTestId('hand-score-name-double')).toBeTruthy();
    expect(earnedShown()).toBeTruthy();
    const shown = () => textOf('hud-earned');
    expect(shown()).toBe(String(n.earned - h.extra));
    // not blocking: the chain keeps building underneath
    await see(store, 'food');
    expect(screen.getByTestId('hand-chip-p4')).toBeTruthy();
    await tick(handDuration(h) + 400);
    expect(screen.queryByTestId('hand-score-layer')).toBeNull();
    expect(shown()).toBe(String(store.getState().night.earned));
  });

  it('likes: each like\'s +1 flies into the multiplier (the line reads "X × 2 = R"); the hand\'s total flies in', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { current: postOf({ id: 'cur', type: 'ads' }) });
    await show(save, store);
    await see(store, 'pets');
    await act(async () => store.getState().like());
    await see(store, 'pets');
    await see(store, 'ads');
    const h = store.getState().night.hands![0];
    expect(h).toMatchObject({ liked: [true, false], mult: 2 });
    let flew = '';
    let mult = '';
    for (let t = 0; t < handDuration(h) + 400; t += 40) {
      await act(async () => void jest.advanceTimersByTime(40));
      const f = screen.queryByTestId('hand-score-flying');
      if (f && textOf('hand-score-flying') === '+1') flew = '+1';
      if (screen.queryByTestId('hand-score-mult')) mult = textOf('hand-score-mult');
    }
    expect(flew).toBe('+1');
    expect(mult).toBe('2');
    expect(textOf('hud-earned')).toBe(String(store.getState().night.earned));
  });

  it('hands queue: a hand that scores while another is playing waits its turn', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { current: postOf({ id: 'cur', type: 'ads' }) });
    await show(save, store);
    // a Full scores on its 5th post (no 6th slot) …
    for (const t of ['food', 'food', 'pets', 'pets', 'pets'] as TypeId[]) await see(store, t);
    const full = store.getState().night.hands!;
    expect(full.map((x) => x.id)).toEqual(['full']);
    expect(store.getState().night.chain).toEqual({});
    expect(screen.getByTestId('hand-score-name-full')).toBeTruthy();
    // … and while it plays, a Double breaks on an ad
    for (const t of ['travel', 'travel', 'ads'] as TypeId[]) await see(store, t);
    const dbl = store.getState().night.hands!.slice(1);
    expect(store.getState().night.hands!.map((x) => x.id)).toEqual(['full', 'double']);
    expect(screen.getByTestId('hand-score-name-full')).toBeTruthy();
    // (the test clock steps 50 ms at a time: wait for the next moment rather than an exact time)
    for (let t = 0; t < handDuration(full[0]) + 1500 && !screen.queryByTestId('hand-score-name-double'); t += 50) await tick(50);
    expect(screen.getByTestId('hand-score-name-double')).toBeTruthy();
    await tick(handDuration(dbl[0]) + 400);
    expect(screen.queryByTestId('hand-score-layer')).toBeNull();
  });

  it('the night ends: the waiting hand scores and plays before the summary', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { current: postOf({ id: 'cur', type: 'ads' }) });
    await show(save, store);
    await see(store, 'pets');
    await see(store, 'pets');
    // fall asleep on the next post
    await act(async () => {
      const n = store.getState().night;
      const posts = n.posts.slice();
      posts[n.index + 1] = postOf({ id: 'last', type: 'food', index: n.index + 1, viewReward: 4, likeReward: 6 });
      store.setState({ night: { ...n, posts, sleepiness: 99.9 } });
      store.getState().swipe();
    });
    expect(store.getState().phase).toBe('outro-asleep');
    expect(store.getState().night.hands?.map((h) => [h.id, h.atEnd])).toEqual([['double', true]]);
    expect(screen.getByTestId('hand-score-name-double')).toBeTruthy();
    // the outro may finish first: the summary still waits for the hand
    let sawEndWhilePlaying = false;
    for (let t = 0; t < 12000; t += 40) {
      await act(async () => void jest.advanceTimersByTime(40));
      if (store.getState().phase === 'end' && screen.queryByTestId('hand-score-layer')) sawEndWhilePlaying = true;
    }
    expect(sawEndWhilePlaying).toBe(false);
    expect(store.getState().phase).toBe('end');
    expect(store.getState().finish().hands?.[0].atEnd).toBe(true);
  });
});
