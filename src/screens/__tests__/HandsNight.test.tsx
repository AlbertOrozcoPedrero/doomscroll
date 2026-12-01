/**
 * Seen hands at night: the chain tracker (chips by run, the hand now and what it could become) and the
 * scoring moment (queued, never blocking; its 🧠 shows in the HUD once it lands; night-end hands play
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
  it('left of the big icon: the hand now, its chips in order (a heart on liked ones) and what it would pay; nothing named before a hand', async () => {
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
    expect(textOf('hand-preview-total')).toBe('18');
    expect(screen.queryByTestId('hand-preview-mult')).toBeNull();
    // like the 2nd pets post: a heart on its chip, and ×(1 + 2)
    await act(async () => store.getState().like());
    expect(screen.getAllByTestId('hand-like-badge')).toHaveLength(1);
    expect(textOf('hand-preview-mult')).toBe('3');
    expect(textOf('hand-preview-total')).toBe(String((10 + 4 + 4 + 6) * 3));
    await see(store, 'food');
    await see(store, 'food');
    expect(textOf('hand-now')).toBe('TWO DOUBLES');
    expect(textOf('hand-preview-total')).toBe(String((30 + 16 + 6) * 3));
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

  it('likes: each liked chip\'s heart turns gold and pops its bonus into the multiplier; what the hand adds flies in', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { current: postOf({ id: 'cur', type: 'ads' }) });
    await show(save, store);
    await see(store, 'pets');
    await act(async () => store.getState().like());
    await see(store, 'pets');
    await see(store, 'ads');
    const h = store.getState().night.hands![0];
    expect(h).toMatchObject({ liked: [true, false], mult: 4 });
    let popped = '';
    for (let t = 0; t < handDuration(h) + 400; t += 40) {
      await act(async () => void jest.advanceTimersByTime(40));
      if (!popped && screen.queryByTestId('hand-score-pop')) popped = textOf('hand-score-pop');
    }
    expect(popped).toBe('+3');
    expect(textOf('hud-earned')).toBe(String(store.getState().night.earned));
  });

  it('hands queue: a Poker right after a pending Double plays both, one after the other', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { current: postOf({ id: 'cur', type: 'ads' }) });
    await show(save, store);
    for (const t of ['food', 'food', 'pets', 'pets', 'pets', 'pets'] as TypeId[]) await see(store, t);
    const hands = store.getState().night.hands!;
    expect(hands.map((x) => x.id)).toEqual(['double', 'poker']);
    expect(screen.getByTestId('hand-score-name-double')).toBeTruthy();
    await tick(handDuration(hands[0]) + 100);
    expect(screen.getByTestId('hand-score-name-poker')).toBeTruthy();
    await tick(handDuration(hands[1]) + 400);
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
