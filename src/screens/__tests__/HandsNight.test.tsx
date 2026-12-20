/**
 * The pot at night: the pot strip (one stack per streak, its count; no maths, no hints) and the cash-out moment
 * (the anime cut-in) (queued, never blocking; its 🧠 shows in the HUD once it lands; the last like's cash out plays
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
async function see(store: NightStore, type: TypeId, o: Partial<Post> = {}) {
  await act(async () => {
    const n: NightState = store.getState().night;
    const posts = n.posts.slice();
    posts[n.index + 1] = postOf({ id: `p${n.index + 1}`, type, index: n.index + 1, viewReward: 4, likeReward: 1, ...o } as Partial<Post> & { type: TypeId });
    store.setState({ night: { ...n, posts, sleepiness: 0 } });
    store.getState().swipe();
  });
}
const textOf = (id: string) => {
  const el = screen.getByTestId(id);
  const flat = (c: unknown): string => (typeof c === 'string' || typeof c === 'number' ? String(c) : Array.isArray(c) ? c.map(flat).join('') : c && typeof c === 'object' && 'props' in (c as any) ? flat((c as any).props.children) : '');
  return flat(el.props.children);
};

/** a night whose pot starts empty */
const fresh = (save: SaveData) => {
  const store = makeNightStore(save, { current: postOf({ id: 'cur', type: 'ads' }) });
  store.setState({ night: { ...store.getState().night, pot: undefined } });
  return store;
};

describe('the pot strip', () => {
  it('one stack per streak, in order, with its count; no maths and no hints', async () => {
    const save = makeSave();
    const store = fresh(save);
    await show(save, store);
    expect(screen.getByTestId('hand-tracker')).toBeTruthy();
    await see(store, 'pets');
    expect(screen.getByTestId('pot-stack-p1')).toBeTruthy();
    expect(screen.queryByTestId('pot-count-p1')).toBeNull();
    await see(store, 'pets');
    await see(store, 'pets');
    expect(textOf('pot-count-p1')).toBe('3');
    await see(store, 'food');
    expect(screen.getByTestId('pot-stack-p4')).toBeTruthy();
    expect(textOf('pot-count-p1')).toBe('3');
    // only the newest card moves: the stack it went on
    const newest = () => screen.queryAllByTestId(/^pot-stack-p/).filter((v) => v.props.accessibilityHint === 'newest').map((v) => v.props.testID);
    expect(newest()).toEqual(['pot-stack-p4']);
    await see(store, 'pets');
    expect(newest()).toEqual(['pot-stack-p5']);
    // nothing but the stacks: no total, no Rush, no hint
    expect(screen.queryByTestId('hand-preview')).toBeNull();
    expect(screen.queryByTestId('hand-now')).toBeNull();
  });

  it('a long pot keeps one card size: the newest stacks on the right, the oldest fold into "+X" on the left', async () => {
    const save = makeSave();
    const store = fresh(save);
    await show(save, store);
    // 30 posts, every one another category than the last: 30 stacks of 1 (more than any screen fits)
    const cats: TypeId[] = ['pets', 'food', 'travel', 'fitness'];
    for (let i = 0; i < 30; i++) await see(store, cats[i % 4]);
    expect(textOf('pot-folded')).toMatch(/^\+\d+$/);
    const folded = Number(textOf('pot-folded').slice(1));
    expect(folded).toBeGreaterThan(0);
    // the newest is shown, the oldest folded
    expect(screen.getByTestId('pot-stack-p30')).toBeTruthy();
    expect(screen.queryByTestId('pot-stack-p1')).toBeNull();
    expect(screen.queryAllByTestId(/^pot-stack-p/)).toHaveLength(30 - folded);
  });

  it('an Ad breaks the pot: it burns away on the Ad\'s strip, then the strip is empty', async () => {
    const save = makeSave();
    const store = fresh(save);
    await show(save, store);
    await see(store, 'pets');
    await see(store, 'pets');
    await see(store, 'ads', { bad: 'ad' });
    expect(store.getState().night.pot).toBeUndefined();
    expect(screen.queryByTestId('pot-stack-p1')).toBeNull();
    // the lost pot, as it was, burns
    expect(screen.getByTestId('pot-burning')).toBeTruthy();
    for (let t = 0; t < 600 && !screen.queryAllByTestId('card-burning').length; t += 50) await tick(50);
    expect(screen.queryAllByTestId('card-burning').length).toBeGreaterThan(0);
    for (let t = 0; t < 2500 && screen.queryByTestId('pot-burning'); t += 100) await tick(100);
    expect(screen.queryByTestId('pot-burning')).toBeNull();
  });
});

describe('the cash-out moment', () => {
  it('plays when a like cashes the pot out; the HUD counts its 🧠 only once it lands; scrolling goes on meanwhile', async () => {
    const save = makeSave();
    const store = fresh(save);
    await show(save, store);
    await see(store, 'pets');
    await see(store, 'pets');
    await act(async () => store.getState().like());
    const n = store.getState().night;
    const h = n.hands![0];
    expect(h).toMatchObject({ by: 'like', points: 8, mult: 2, total: 16 });
    expect(screen.getByTestId('hand-score-name-like')).toBeTruthy();
    const shown = () => textOf('hud-earned');
    expect(shown()).toBe(String(n.earned - h.extra));
    // not blocking: the next pot starts underneath
    await see(store, 'food');
    expect(screen.getByTestId('pot-stack-p3')).toBeTruthy();
    await tick(handDuration(h) + 400);
    expect(screen.queryByTestId('hand-score-layer')).toBeNull();
    expect(shown()).toBe(String(store.getState().night.earned));
  });

  it('a streak\'s Rush pops out of its stack, then flies into the line (it reads "X × 2"); the total flies in', async () => {
    const save = makeSave();
    const store = fresh(save);
    await show(save, store);
    await see(store, 'pets');
    await see(store, 'pets');
    await act(async () => store.getState().like());
    const h = store.getState().night.hands![0];
    expect(h).toMatchObject({ liked: [false, true], mult: 2 });
    let rose = false;
    let mult = '';
    for (let t = 0; t < handDuration(h) + 400; t += 40) {
      await act(async () => void jest.advanceTimersByTime(40));
      const pop = screen.queryByTestId('hand-score-layer-pop-0');
      if (pop && /Streak ×2\+1\s*Rush/.test(textOf('hand-score-layer-pop-0'))) rose = true;
      if (screen.queryByTestId('hand-score-mult')) mult = textOf('hand-score-mult');
    }
    expect(rose).toBe(true);
    expect(mult).toBe('2');
    expect(textOf('hud-earned')).toBe(String(store.getState().night.earned));
  });

  it('cash outs queue: one that happens while another is playing waits its turn (Clickbait\'s too)', async () => {
    const save = makeSave();
    const store = fresh(save);
    await show(save, store);
    for (const t of ['food', 'food', 'pets'] as TypeId[]) await see(store, t);
    await act(async () => store.getState().like());
    expect(screen.getByTestId('hand-score-name-like')).toBeTruthy();
    // … and while it plays, Clickbait cashes the next pot out
    await see(store, 'travel');
    await see(store, 'travel');
    await see(store, 'pets');
    await see(store, 'ads', { bad: 'clickbait' });
    const hands = store.getState().night.hands!;
    expect(hands.map((x) => x.by)).toEqual(['like', 'clickbait']);
    // its intro first: the banner, the shuffle, the burn …
    for (let t = 0; t < handDuration(hands[0]) + 1500 && !screen.queryByTestId('clickbait-intro'); t += 50) await tick(50);
    expect(screen.getByTestId('clickbait-banner')).toBeTruthy();
    expect(screen.getAllByTestId(/^clickbait-card-/)).toHaveLength(hands[1].clickbait!.before.length);
    // … then its cash out
    for (let t = 0; t < handDuration(hands[1]) && !screen.queryByTestId('hand-score-name-clickbait'); t += 50) await tick(50);
    expect(screen.getByTestId('hand-score-name-clickbait')).toBeTruthy();
    await tick(handDuration(hands[1]) + 400);
    expect(screen.queryByTestId('hand-score-layer')).toBeNull();
  });

  it('the last like cashes out and ends the night: its moment plays before the summary', async () => {
    const save = makeSave();
    const store = fresh(save);
    await show(save, store);
    await act(async () => store.setState({ night: { ...store.getState().night, likesLeft: 1 } }));
    await see(store, 'pets');
    await see(store, 'pets');
    await act(async () => store.getState().like());
    expect(store.getState().night.ended).toBe('likes');
    expect(store.getState().phase).toBe('outro-asleep');
    expect(screen.getByTestId('hand-score-name-like')).toBeTruthy();
    let sawEndWhilePlaying = false;
    for (let t = 0; t < 12000; t += 40) {
      await act(async () => void jest.advanceTimersByTime(40));
      if (store.getState().phase === 'end' && screen.queryByTestId('hand-score-layer')) sawEndWhilePlaying = true;
    }
    expect(sawEndWhilePlaying).toBe(false);
    expect(store.getState().phase).toBe('end');
    expect(store.getState().finish().hands).toHaveLength(1);
  });

  it('falling asleep loses the pot: nothing plays', async () => {
    const save = makeSave();
    const store = fresh(save);
    await show(save, store);
    await see(store, 'pets');
    await act(async () => {
      const n = store.getState().night;
      const posts = n.posts.slice();
      posts[n.index + 1] = postOf({ id: 'last', type: 'pets', index: n.index + 1, viewReward: 4, likeReward: 1 });
      store.setState({ night: { ...n, posts, sleepiness: 99.9 } });
      store.getState().swipe();
    });
    expect(store.getState().phase).toBe('outro-asleep');
    expect(store.getState().night.pot).toBeUndefined();
    expect(store.getState().night.hands).toBeUndefined();
    expect(screen.queryByTestId('hand-score-layer')).toBeNull();
  });
});

describe('bad posts on screen', () => {
  it('each shows its own name', async () => {
    const save = makeSave();
    const store = fresh(save);
    await show(save, store);
    for (const [bad, name] of [['ad', 'Ad'], ['ex', 'Your ex'], ['clickbait', 'Clickbait'], ['ragebait', 'Rage bait']] as const) {
      await see(store, 'ads', { bad, viewReward: 0, baseView: 0 });
      const n = store.getState().night;
      expect(n.posts[n.index].bad).toBe(bad);
      expect(screen.getAllByText(name).length).toBeGreaterThan(0);
    }
  });
});

describe('rage bait on screen', () => {
  it('a rage tape (its icon) across the like button with the posts it still blocks; gone once they pass', async () => {
    const save = makeSave();
    const store = fresh(save);
    await show(save, store);
    await see(store, 'ads', { bad: 'ragebait', viewReward: 0, baseView: 0 });
    await see(store, 'pets');
    const tapes = () => screen.queryAllByTestId('rage-tape');
    expect(tapes().length).toBeGreaterThan(0);
    expect(screen.getAllByText('3').length).toBeGreaterThan(0);
    await see(store, 'pets');
    expect(screen.getAllByText('2').length).toBeGreaterThan(0);
    await see(store, 'pets');
    await see(store, 'pets');
    expect(tapes()).toHaveLength(0);
  });
});

