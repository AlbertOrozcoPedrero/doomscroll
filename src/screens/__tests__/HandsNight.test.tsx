/**
 * Hands at night: the hand strip (5 places, what the hand is worth), your saves, the skips left, and the scoring
 * moment (the anime cut-in) (queued; its 🧠 shows in the HUD once it lands; the last hand's plays before the summary).
 */
import { plain } from '../../game/sim/snapshot';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { makeNightStore, makeSave, postOf } from '../../../test/fixtures';
import { EMPTY_GRAY } from '../../components/ScrollsLeft';
import { BASE } from '../../game/balance';
import { BAD_POSTS } from '../../game/deck';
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
const like = (store: NightStore) => act(async () => store.getState().like());
/** see and like these, one after another */
async function likeAll(store: NightStore, types: TypeId[]) {
  for (const t of types) {
    await see(store, t);
    await like(store);
  }
}
const textOf = (id: string) => {
  const el = screen.getByTestId(id);
  const flat = (c: unknown): string => (typeof c === 'string' || typeof c === 'number' ? String(c) : Array.isArray(c) ? c.map(flat).join('') : c && typeof c === 'object' && 'props' in (c as any) ? flat((c as any).props.children) : '');
  return flat(el.props.children);
};

/** a night with an empty hand and a target out of reach */
const fresh = (save: SaveData) => {
  const store = makeNightStore(save, { current: postOf({ id: 'cur', type: 'ads' }) });
  store.setState({ night: { ...store.getState().night, pot: undefined, earned: 0, target: 1e6 } });
  return store;
};

describe('the hand strip', () => {
  const cards = () => screen.queryAllByTestId(/^hand-card-p/).map((v) => v.props.testID);

  it('5 places, filled in the order liked; the kind and what it is worth as it is now (with the flag on)', async () => {
    const save = makeSave();
    const store = fresh(save);
    const { ctx } = store.getState();
    store.setState({ ctx: { ...ctx, b: { ...ctx.b, hand: { ...ctx.b.hand, showValue: true } } } });
    await show(save, store);
    expect(screen.getAllByTestId('hand-place')).toHaveLength(5);
    expect(screen.queryByTestId('hand-value')).toBeNull();
    await likeAll(store, ['pets', 'food', 'pets']);
    expect(cards()).toEqual(['hand-card-p1', 'hand-card-p2', 'hand-card-p3']);
    expect(screen.queryByTestId('hand-name')).toBeNull();
    expect(screen.getByTestId('hand-total')).toHaveTextContent('5');
    await likeAll(store, ['food']);
    expect(screen.getByTestId('hand-name')).toHaveTextContent('Double-Double');
    expect(screen.getByTestId('hand-total')).toHaveTextContent('26 × 2 = 52');
  });

  it('only the cards: what it is worth is switched off for now (balance.hand.showValue)', async () => {
    const save = makeSave();
    const store = fresh(save);
    await show(save, store);
    await likeAll(store, ['pets']);
    expect(cards()).toHaveLength(1);
    expect(screen.queryByTestId('hand-value')).toBeNull();
  });

  it('an Ad goes in; Your ex takes a liked post out, marked before it goes', async () => {
    const save = makeSave();
    const store = fresh(save);
    await show(save, store);
    await likeAll(store, ['pets', 'food']);
    await see(store, 'ads', { bad: 'ad' });
    expect(cards()).toEqual(['hand-card-p1', 'hand-card-p2', 'hand-card-p3']);
    await see(store, 'ads', { bad: 'ex' });
    expect(cards()).toHaveLength(2);
    expect(cards()).toContain('hand-card-p3');
    expect(screen.getByTestId('hand-card-stolen')).toBeTruthy();
    expect(screen.queryByTestId('hand-card-falling')).toBeNull();
  });
});

describe('saves and skips on screen', () => {
  const save = () => fireEvent.press(screen.getAllByTestId('save-button').at(-1)!);
  const hold = async () => {
    await fireEvent(screen.getAllByTestId('save-button').at(-1)!, 'longPress', { nativeEvent: { pageX: 360, pageY: 700, locationX: 10, locationY: 10 } });
    await act(async () => void jest.advanceTimersByTime(100));
  };
  const onScreen = (store: NightStore) => store.getState().night.posts[store.getState().night.index].id;

  it('tap saves: the post flies into the button, the next one is on screen, and it costs no skip', async () => {
    const save_ = makeSave();
    const store = fresh(save_);
    await show(save_, store);
    await see(store, 'pets');
    await tick(100);
    const at = store.getState().night.index;
    const skips = store.getState().night.skipped ?? 0;
    await save();
    expect(screen.getByTestId('post-saving')).toBeTruthy();
    expect(store.getState().night.index).toBe(at + 1);
    expect(store.getState().night.saved!.map((p) => p.id)).toEqual(['p1']);
    expect(store.getState().night.skipped ?? 0).toBe(skips);
    await tick(600);
    expect(screen.queryByTestId('post-saving')).toBeNull();
  });

  it('hold shows your saved posts; pick one: it grows out of the button, and the post on screen comes right after it', async () => {
    const save_ = makeSave();
    const store = fresh(save_);
    await show(save_, store);
    await see(store, 'pets');
    await tick(100);
    await save();
    await tick(600);
    expect(screen.queryByTestId('saved-0')).toBeNull();
    await see(store, 'food', { id: 'on' });
    await tick(100);
    await hold();
    expect(store.getState().overlay).toBe('saved');
    await fireEvent.press(screen.getByTestId('saved-0'));
    // (the drawer goes first)
    expect(screen.queryByTestId('post-returning')).toBeNull();
    await tick(50);
    expect(screen.getByTestId('post-returning')).toBeTruthy();
    expect(screen.queryByTestId('saved-0')).toBeNull();
    await tick(800);
    expect(screen.queryByTestId('post-returning')).toBeNull();
    const n = store.getState().night;
    expect(onScreen(store)).toBe('p1');
    expect(n.posts[n.index + 1].id).toBe('on');
    expect(n.saved).toHaveLength(0);
  });

  it('no more saves (or a post you can\'t save): the button looks off only when there is nothing to bring back', async () => {
    const save_ = makeSave();
    const store = fresh(save_);
    await show(save_, store);
    const off = () => StyleSheet.flatten(screen.getAllByTestId('save-button-icon').at(-1)!.props.style)?.opacity !== undefined;
    await see(store, 'ads', { bad: 'ad' });
    await tick(100);
    expect(off()).toBe(true);
    for (let i = 0; i < BASE.start.saves; i++) {
      await see(store, 'pets');
      await tick(100);
      await save();
      await tick(600);
    }
    await see(store, 'food', { id: 'on' });
    await tick(100);
    expect(off()).toBe(false);
    await save(); // (a tap saves nothing more)
    expect(store.getState().night.saved).toHaveLength(BASE.start.saves);
    await hold();
    expect(screen.getByTestId('saved-0')).toBeTruthy();
  });

  it('at 0 the scrolls, likes and saves go gray; save only with nothing in it, and its badge counts what\'s in it', async () => {
    const save_ = makeSave();
    const store = fresh(save_);
    await show(save_, store);
    const gray = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never as { color?: string })?.color === EMPTY_GRAY;
    const count = (id: string, n: number) => within(screen.getAllByTestId(id).at(-1)!).getByText(String(n));
    await see(store, 'pets');
    await tick(100);
    expect(gray(screen.getByTestId('hud-skips'))).toBe(false);
    expect(screen.queryByTestId('save-button-badge')).toBeNull();
    await save();
    await tick(600);
    expect(screen.getAllByTestId('save-button-badge').at(-1)!).toHaveTextContent('1');
    await see(store, 'food', { id: 'on' });
    // no saves left, one inside: not gray
    await act(async () => store.setState({ night: { ...store.getState().night, savesUsed: BASE.start.saves, sleepiness: 100 } }));
    expect(gray(screen.getByTestId('hud-skips'))).toBe(true);
    expect(gray(count('save-button', 0))).toBe(false);
    await act(async () => store.setState({ night: { ...store.getState().night, saved: [], likesLeft: 0 } }));
    expect(gray(count('save-button', 0))).toBe(true);
    expect(gray(count('like-button', 0))).toBe(true);
    expect(screen.queryByTestId('save-button-badge')).toBeNull();
  });

  it('a post you had already liked comes after the one you bring back too', async () => {
    const save_ = makeSave();
    const store = fresh(save_);
    await show(save_, store);
    await see(store, 'pets');
    await tick(100);
    await save();
    await tick(600);
    await see(store, 'food', { id: 'on' });
    await tick(100);
    await like(store);
    await hold();
    await fireEvent.press(screen.getByTestId('saved-0'));
    await tick(800);
    const n = store.getState().night;
    expect(onScreen(store)).toBe('p1');
    expect(n.posts[n.index + 1].id).toBe('on');
  });

  it('under the heart: the likes left tonight, one less with each like', async () => {
    const save_ = makeSave();
    const store = fresh(save_);
    await show(save_, store);
    const all = store.getState().night.likesLeft;
    const left = () => screen.getAllByTestId('like-button').at(-1)!;
    await see(store, 'pets');
    expect(left()).toHaveTextContent(String(all));
    await like(store);
    expect(left()).toHaveTextContent(String(all - 1));
    await likeAll(store, ['food', 'pets', 'food', 'pets']);
    await tick(400);
    expect(left()).toHaveTextContent(String(all - 5));
  });

  it('the skips left go down; Rage bait locks the like button, and shows for how many posts', async () => {
    const save = makeSave();
    const store = fresh(save);
    await show(save, store);
    const skips = BASE.sleep.skips;
    const heart = () => screen.getAllByTestId('like-button').at(-1)!;
    expect(screen.getByTestId('hud-skips')).toHaveTextContent(String(skips));
    await see(store, 'pets');
    await see(store, 'pets');
    expect(screen.getByTestId('hud-skips')).toHaveTextContent(String(skips - 1));
    await like(store);
    await see(store, 'ads', { bad: 'ragebait' });
    // (the lock and its number together, from the bad post itself)
    expect(screen.getByTestId('like-lock')).toBeTruthy();
    expect(screen.getByTestId('like-rage')).toHaveTextContent('3');
    for (const n of [3, 2, 1]) {
      await see(store, 'pets');
      expect(screen.getByTestId('like-rage')).toHaveTextContent(String(n));
      expect(screen.getByTestId('like-lock')).toBeTruthy();
      await fireEvent.press(heart());
      expect(store.getState().night.pot!.posts).toHaveLength(1);
    }
    await see(store, 'pets');
    expect(screen.queryByTestId('like-rage')).toBeNull();
    // (the lock breaks, then it's gone)
    expect(screen.getByTestId('like-lock')).toBeTruthy();
    await tick(1000);
    expect(screen.queryByTestId('like-lock')).toBeNull();
    await fireEvent.press(heart());
    expect(store.getState().night.pot!.posts).toHaveLength(2);
  });
});

describe('the next post', () => {
  const next = (store: NightStore) => screen.queryByTestId(`post-${store.getState().night.index + 1}`, { includeHiddenElements: true });
  const hidden = () => screen.queryByTestId('next-hidden', { includeHiddenElements: true });

  it('is drawn before you get to it, and landing on it draws nothing again', async () => {
    const save = makeSave();
    const store = fresh(save);
    await show(save, store);
    await see(store, 'pets');
    const waiting = next(store);
    expect(waiting).toBeTruthy();
    expect(hidden()).toBeNull();
    const { index } = store.getState().night;
    await act(async () => void store.getState().swipe());
    expect(screen.getByTestId(`post-${index + 1}`)).toBe(waiting);
  });

  it('no foresee: hidden until you decide to scroll on', async () => {
    const save = makeSave({ upgrades: { ...makeSave().upgrades, foresee: -BASE.start.foresee } });
    const store = fresh(save);
    await show(save, store);
    await see(store, 'pets');
    // (drawn, under its cover)
    expect(next(store)).toBeTruthy();
    expect(hidden()).toBeTruthy();
    const { index } = store.getState().night;
    await act(async () => void fireEvent.press(screen.getAllByTestId('like-button').slice(-1)[0]));
    expect(hidden()).toBeTruthy();
    let shown = false;
    for (let t = 0; t < 600 && store.getState().night.index === index; t += 20) {
      await act(async () => void jest.advanceTimersByTime(20));
      if (store.getState().night.index === index && !hidden()) shown = true;
    }
    expect(shown).toBe(true);
    // and the one after it is hidden again
    expect(store.getState().night.index).toBe(index + 1);
    expect(hidden()).toBeTruthy();
  });
});

describe('a like scrolls on by itself', () => {
  const tapLike = () => act(async () => void fireEvent.press(screen.getAllByTestId('like-button').slice(-1)[0]));

  it('after a moment, once', async () => {
    const save = makeSave();
    const store = fresh(save);
    await show(save, store);
    await see(store, 'pets');
    const { index } = store.getState().night;
    await tick(2000);
    expect(store.getState().night.index).toBe(index);
    await tapLike();
    expect(store.getState().night.index).toBe(index);
    await tick(2500);
    expect(store.getState().night.index).toBe(index + 1);
  });

  it('the like that fills the hand: only once it has scored', async () => {
    const save = makeSave();
    const store = fresh(save);
    await show(save, store);
    await likeAll(store, ['pets', 'pets', 'pets', 'food']);
    await see(store, 'food');
    const { index } = store.getState().night;
    await tapLike();
    await tick(1000);
    expect(screen.getByTestId('hand-score-layer')).toBeTruthy();
    expect(store.getState().night.index).toBe(index);
    for (let t = 0; t < 60 && screen.queryByTestId('hand-score-layer'); t++) await tick(400);
    expect(screen.queryByTestId('hand-score-layer')).toBeNull();
    await tick(1500);
    expect(store.getState().night.index).toBe(index + 1);
  });

  it('the hand that beats the target: it scores, your character says well done and stays, and an arrow asks you to scroll on', async () => {
    const save = makeSave();
    const store = fresh(save);
    const onFinish = jest.fn();
    useRunStore.setState({ save, screen: { name: 'night', key: 1 } });
    await render(<NightScreen save={save} store={store} onFinish={onFinish} onExit={jest.fn()} />);
    await tick(100);
    await act(async () => store.setState({ night: { ...store.getState().night, target: 50 } }));
    await likeAll(store, ['pets', 'pets', 'pets', 'food']);
    await see(store, 'food');
    const { index } = store.getState().night;
    await tapLike();
    await tick(1000);
    expect(store.getState().phase).toBe('beaten');
    expect(screen.queryByTestId('well-done')).toBeNull();
    for (let t = 0; t < 400 && screen.queryByTestId('hand-score-layer'); t++) await tick(40);
    expect(screen.getByTestId('well-done')).toHaveTextContent('Well done!');
    expect(onFinish).not.toHaveBeenCalled();
    expect(screen.queryByTestId('scroll-on')).toBeNull();
    // the arrow comes, and both stay
    await tick(6000);
    expect(screen.getByTestId('scroll-on')).toBeTruthy();
    expect(screen.getByTestId('well-done')).toBeTruthy();
    // (handed on: the scroll itself is FeedScreen's)
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(onFinish.mock.calls[0][0].passed).toBe(true);
    expect(store.getState().night.index).toBe(index);
  });
});

describe('the scoring moment', () => {
  const FULL: TypeId[] = ['pets', 'pets', 'pets', 'food', 'food'];

  it('plays when the 5th like fills the hand; the HUD counts its 🧠 only once it lands', async () => {
    const save = makeSave();
    const store = fresh(save);
    await show(save, store);
    await likeAll(store, FULL);
    const h = store.getState().night.hands![0];
    expect(h).toMatchObject({ id: 'full', points: 40, mult: 5, total: 200 });
    // (a beat, then the strips are on)
    await act(async () => void jest.advanceTimersByTime(120));
    expect(screen.getByTestId('hand-score-name-full')).toBeTruthy();
    expect(textOf('hud-earned')).toBe('0');
    let early = false;
    for (let t = 0; t < 30000 && screen.queryByTestId('hand-score-layer'); t += 40) {
      if (textOf('hud-earned') !== '0') early = true;
      await act(async () => void jest.advanceTimersByTime(40));
    }
    expect(early).toBe(false);
    expect(screen.queryByTestId('hand-score-layer')).toBeNull();
    expect(textOf('hud-earned')).toBe('200');
  });

  it('the last hand ends the night: its moment plays before the summary', async () => {
    const save = makeSave();
    const store = fresh(save);
    await show(save, store);
    await act(async () => store.setState({ night: { ...store.getState().night, likesLeft: 5 } }));
    await likeAll(store, FULL);
    expect(store.getState().night.ended).toBe('hands');
    expect(store.getState().phase).toBe('outro-asleep');
    // (a beat, then the strips are on)
    await act(async () => void jest.advanceTimersByTime(120));
    expect(screen.getByTestId('hand-score-name-full')).toBeTruthy();
    let sawEndWhilePlaying = false;
    for (let t = 0; t < 16000; t += 40) {
      await act(async () => void jest.advanceTimersByTime(40));
      if (store.getState().phase === 'end' && screen.queryByTestId('hand-score-layer')) sawEndWhilePlaying = true;
    }
    expect(sawEndWhilePlaying).toBe(false);
    expect(store.getState().phase).toBe('end');
    expect(store.getState().finish().hands).toHaveLength(1);
  });
});

describe('bad posts on screen', () => {
  it('each shows its own name and a banner saying what it does', async () => {
    const save = makeSave();
    const store = fresh(save);
    await show(save, store);
    for (const [bad, name] of [['ad', 'Ad'], ['ex', 'Your ex'], ['clickbait', 'Clickbait'], ['ragebait', 'Rage bait']] as const) {
      await see(store, 'ads', { bad, viewReward: 0, baseView: 0 });
      const n = store.getState().night;
      expect(n.posts[n.index].bad).toBe(bad);
      expect(screen.getAllByText(name).length).toBeGreaterThan(0);
      expect(screen.getByTestId('bad-banner')).toHaveTextContent(new RegExp(plain(BAD_POSTS[bad].text(BASE)).replace(/ /g, '\\s*'), 'i'));
    }
  });
});
