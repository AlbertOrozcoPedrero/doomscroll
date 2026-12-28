/**
 * The foresee column's arrow as a phone draws it. In a file of its own: it listens to everything the game tells the phone's
 * animations, from the first one on.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { makeNightStore, makeSave, postOf } from '../../../test/fixtures';
import { NightState, Post, SaveData, TypeId } from '../../game/types';
import { NightStore } from '../../state/nightStore';
import { useRunStore } from '../../state/runStore';
import { NightScreen } from '../NightScreen';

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
    store.setState({ night: { ...n, posts } });
    store.getState().swipe();
  });
}

/** a night with an empty hand and a target out of reach */
const fresh = (save: SaveData) => {
  const store = makeNightStore(save, { current: postOf({ id: 'cur', type: 'ads' }) });
  store.setState({ night: { ...store.getState().night, pot: undefined, earned: 0, target: 1e6 } });
  return store;
};

/** What a phone draws of the foresee column's arrow: plays what the game tells its animations (an animation lands at once) */
function phoneArrow() {
  const { API } = require('react-native/src/private/animated/NativeAnimatedHelper').default;
  type Node = { type: string; value?: number; input?: number[]; inputRange?: number[]; outputRange?: number[] };
  const nodes = new Map<number, Node>();
  const parent = new Map<number, number>();
  let drawn = NaN;
  let moves = 0;
  const under = (t: number, v: number): boolean => t === v || (nodes.get(t)?.input ?? [parent.get(t)!]).some((x) => x !== undefined && nodes.has(x) && under(x, v));
  const value = (t: number): number => {
    const n = nodes.get(t)!;
    const [x, y] = (n.input ?? []).map(value);
    if (n.type === 'multiplication') return x * y;
    if (n.type === 'subtraction') return x - y;
    if (n.type === 'addition') return x + y;
    if (n.type === 'interpolation') return Math.max(0, Math.min(1, value(parent.get(t)!))) * n.outputRange![1];
    return n.value ?? 0;
  };
  const isArrow = (n: Node) => n.type === 'interpolation' && String(n.inputRange) === '0,1' && String(n.outputRange) === '0,36';
  const changed = (tag: number, v: number) => {
    if (!nodes.has(tag)) return;
    nodes.get(tag)!.value = v;
    // (two at once, an old one and the one it's swapped for: a phone may show either, so the wrong one counts)
    const ys = [...nodes].filter(([t, n]) => isArrow(n) && under(t, tag)).map(([t]) => value(t));
    if (ys.length) (drawn = Math.max(...ys)), moves++;
  };
  const spies = [
    jest.spyOn(API, 'createAnimatedNode').mockImplementation(((tag: number, c: Node) => void nodes.set(tag, { ...c })) as never),
    jest.spyOn(API, 'connectAnimatedNodes').mockImplementation(((from: number, to: number) => void parent.set(to, from)) as never),
    jest.spyOn(API, 'dropAnimatedNode').mockImplementation(((tag: number) => void nodes.delete(tag)) as never),
    jest.spyOn(API, 'setAnimatedNodeValue').mockImplementation(((tag: number, v: number) => changed(tag, v)) as never),
    jest.spyOn(API, 'startAnimatingNode').mockImplementation(((_id: number, tag: number, c: { toValue: number }, end: (r: object) => void) => {
      setTimeout(() => (changed(tag, c.toValue), end({ finished: true, value: c.toValue })), 0);
    }) as never),
  ];
  return { y: () => drawn, moves: () => moves, done: () => spies.forEach((x) => x.mockRestore()) };
}

const save = () => fireEvent.press(screen.getAllByTestId('save-button').at(-1)!);
const hold = async () => {
  await fireEvent(screen.getAllByTestId('save-button').at(-1)!, 'longPress', { nativeEvent: { pageX: 360, pageY: 700, locationX: 10, locationY: 10 } });
  // (the button is measured first; jest can't measure)
  await act(async () => void jest.advanceTimersByTime(100));
};
const onScreen = (store: NightStore) => store.getState().night.posts[store.getState().night.index].id;

it('a post put back: the foresee arrow is on it, as a phone draws it', async () => {
  // a phone redraws the arrow only when a value it hangs on changes, never when it's swapped for a new one
  const phone = phoneArrow();
  const save_ = makeSave();
  const store = fresh(save_);
  await show(save_, store);
  await see(store, 'pets');
  await tick(600);
  await save();
  await tick(600);
  await see(store, 'food', { id: 'on' });
  await tick(600);
  await hold();
  await fireEvent.press(screen.getByTestId('saved-0'));
  await tick(800);
  expect(onScreen(store)).toBe('p1');
  expect(phone.moves()).toBeGreaterThan(0);
  expect(phone.y()).toBeCloseTo(0);
  phone.done();
});
