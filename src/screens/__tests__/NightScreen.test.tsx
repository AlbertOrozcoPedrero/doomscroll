/**
 * Screen interaction tests: render the real NightScreen on a pre-seeded night store, then tap,
 * long-press and confirm through the UI (by testID) and check both the store and what's shown.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { makeNightStore, makeSave, postOf } from '../../../test/fixtures';
import { SaveData } from '../../game/types';
import { NightStore } from '../../state/nightStore';
import { useRunStore } from '../../state/runStore';
import { NightScreen } from '../NightScreen';
import { getBalance } from '../../game/balance';
import { scorePot } from '../../game/hands';

jest.useFakeTimers();


async function show(save: SaveData, store: NightStore) {
  useRunStore.setState({ save, screen: { name: 'night', key: 1 } });
  const onFinish = jest.fn();
  const onExit = jest.fn();
  await render(<NightScreen save={save} store={store} onFinish={onFinish} onExit={onExit} />);
  await act(async () => {
    jest.advanceTimersByTime(100);
  });
  return { onFinish, onExit };
}
/** the rail button of the post on screen */
const rail = (id: string) => screen.getAllByTestId(id)[screen.getAllByTestId(id).length - 1];
const settle = () =>
  act(async () => {
    jest.advanceTimersByTime(600);
  });

describe('NightScreen interactions', () => {
  it('what\'s on tonight is a button right of your hand with a count; tap it for the list', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { buffs: [{ source: '🎁 Test gift', type: 'pets', seenAdd: 7 }], boss: undefined });
    await show(save, store);
    expect(screen.queryByTestId('active-banner')).toBeNull();
    const btn = rail('active-tile');
    expect(btn).toHaveTextContent('1');
    await fireEvent.press(btn);
    await settle();
    // just what it does, not who it's from
    expect(screen.getByTestId('active-effects')).toHaveTextContent(/\+7/);
    expect(screen.getByTestId('active-effects')).not.toHaveTextContent(/Test gift/);
    expect(screen.queryByTestId('boss-tile')).toBeNull();
  });

  it('a boss night has its own button left of your hand, with the boss in its tooltip', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { buffs: [], boss: 'repost' });
    await show(save, store);
    expect(screen.queryByTestId('active-tile')).toBeNull(); // nothing else on
    await fireEvent.press(rail('boss-tile'));
    await settle();
    expect(screen.getByTestId('boss-effects')).toHaveTextContent(/Repost Police/);
  });

  it('ads: the like button is there but off, and no "can\'t be liked" line', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { current: postOf({ id: 'ad', type: 'ads', tags: [] }) });
    await show(save, store);
    await fireEvent.press(rail('like-button'));
    expect(rail('like-button')).toBeDisabled();
    expect(store.getState().night.posts[store.getState().night.index].liked).toBeFalsy();
    expect(screen.queryByText(/can't be liked/)).toBeNull();
  });

  it('after its dopamine: how many times you\'ve scrolled it away and liked it this run', async () => {
    const save = makeSave();
    const deck = save.deck.map((c) => (c.id === 'pets-0' ? { ...c, scrolls: 3, likes: 1 } : c));
    const store = makeNightStore(save, { deck, current: postOf({ type: 'pets', viewReward: 5, card: 'pets-0' }) });
    await show(save, store);
    expect(screen.getByTestId('post-stats')).toHaveTextContent('531');
    await act(async () => store.getState().like());
    expect(screen.getByTestId('chip-liked')).toHaveTextContent('2');
    expect(screen.getByTestId('chip-scrolled')).toHaveTextContent('3');
  });

  it('the post shows a small Seen chip (the icon and what it gives in a hand: category levels and glow-ups in it), no Like chip, no boxes, no maths', async () => {
    const save = makeSave();
    // (a post of 5, with +8 from its category's levels)
    const store = makeNightStore(save, { current: postOf({ type: 'pets', rarity: 'rare', baseView: 5, baseLike: 10, viewReward: 13, likeReward: 18 }) });
    await show(save, store);
    const chip = (id: string) => screen.getAllByTestId(id)[screen.getAllByTestId(id).length - 1];
    expect(chip('chip-seen')).toHaveTextContent('13');
    expect(screen.queryByTestId('chip-like')).toBeNull();
  });

  it('like from the rail', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { current: postOf({ type: 'pets', likeReward: 8 }), earned: 0 });
    await show(save, store);
    await fireEvent.press(rail('like-button'));
    const n = store.getState().night;
    expect(n.posts[n.index].liked).toBe(true);
    // (it goes into the hand: nothing pays yet)
    expect(n.pot?.posts).toHaveLength(1);
    expect(n.earned).toBe(0);
  });

  it('end card: Wake up hands the result to the run', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { earned: 9999 });
    const { onFinish } = await show(save, store);
    await act(async () => {
      store.setState({ night: { ...store.getState().night, ended: 'asleep' }, phase: 'outro-asleep' });
    });
    await act(async () => {
      store.getState().outroDone();
    });
    await fireEvent.press(screen.getByTestId('wake-button'));
    expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({ reason: 'asleep' }));
  });

  it('the night ending with a pot cashing out right then: the outro waits for the score to land', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { earned: 9999 });
    await show(save, store);
    const hand = scorePot(getBalance(), { posts: [3, 4, 5].map((seen, k) => ({ id: `t-${k}`, type: 'pets' as const, seen })) }, 0);
    // the last like cashes a pot out and the night ends, in the same moment
    await act(async () => {
      const n = store.getState().night;
      store.setState({ night: { ...n, ended: 'asleep', hands: [...(n.hands ?? []), hand] }, phase: 'outro-asleep' });
    });
    expect(screen.getByTestId('hand-score-layer')).toBeTruthy();
    expect(screen.queryByTestId('outro-block')).toBeNull(); // still the night, not the outro
    // once it has landed, she falls asleep
    for (let i = 0; i < 60 && screen.queryByTestId('hand-score-layer'); i++) await settle();
    expect(screen.queryByTestId('hand-score-layer')).toBeNull();
    expect(screen.getByTestId('outro-block')).toBeTruthy();
  });

  it('falling asleep happens in your bedroom, with a line about it', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { earned: 9999, sleepiness: 100 });
    await show(save, store);
    // the sleep bar filled up: the night ends asleep (not on purpose)
    await act(async () => {
      store.setState({ night: { ...store.getState().night, ended: 'asleep' }, phase: 'outro-asleep' });
    });
    await act(async () => {
      store.getState().outroDone();
    });
    expect(screen.getByText('You fell asleep')).toBeTruthy();
    expect(screen.getAllByTestId('room-freya').length).toBeGreaterThan(0);
    expect(screen.getByText(/Worth it|algorithm|Sleep won/)).toBeTruthy();
  });

  it('Main menu while looking around: the phone stays down; Cancel goes back to looking', async () => {
    const save = makeSave();
    const store = makeNightStore(save);
    await show(save, store);
    await act(async () => {
      store.getState().look('right');
    });
    await fireEvent.press(screen.getByTestId('look-menu'));
    expect(store.getState().overlay).toBe('exitAsk');
    expect(screen.getByTestId('look-continue')).toBeTruthy(); // still lowered (its screen says Tap to continue)
    await fireEvent.press(screen.getByTestId('confirm-cancel'));
    expect(store.getState().overlay).toBe('look');
    expect(store.getState().lookDir).toBe('right');
  });

  it('missed the target: no Wake up card, straight to game over', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { earned: 0, sleepiness: 100, handsLeft: 1, current: postOf({ id: 'p', type: 'pets' }), pot: { posts: [0, 1, 2, 3].map((k) => ({ id: `h${k}`, type: 'food' as const, seen: 0 })) } });
    const { onFinish } = await show(save, store);
    // the last like: the last hand scores below the target
    await act(async () => {
      store.getState().like();
    });
    for (let i = 0; i < 60 && screen.queryByTestId('hand-score-layer'); i++) await settle();
    await act(async () => {
      store.getState().outroDone();
    });
    expect(screen.queryByTestId('wake-button')).toBeNull();
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({ passed: false }));
  });
});

describe('playable ads', () => {
  it('PLAY opens the game; a loss takes the penalty and the ad is spent', async () => {
    const save = makeSave();
    const pa = postOf({ id: 'pa', type: 'ads', playable: { game: 'bath', play: { kind: 'sleep', amount: -6 }, lose: { kind: 'dopamine', amount: -10 } } });
    const store = makeNightStore(save, { current: pa, earned: 50 });
    await show(save, store);
    await fireEvent.press(rail('play-ad'));
    expect(store.getState().overlay).toBe('game');
    await fireEvent.press(screen.getByTestId('game-start'));
    // its ad, then nobody washes the dogs: the time runs out
    for (let i = 0; i < 480; i++)
      await act(async () => {
        jest.advanceTimersByTime(100);
      });
    await fireEvent.press(screen.getByTestId('game-done'));
    await settle();
    expect(store.getState().overlay).toBe(null);
    expect(store.getState().night.earned).toBe(40);
    expect(store.getState().night.posts[store.getState().night.index].playable?.result).toBe('lost');
  });

  it('a win opens the free offers like a pack', async () => {
    const save = makeSave();
    const pa = postOf({ id: 'pa', type: 'ads', playable: { game: 'bath', play: { kind: 'sleep', amount: -6 }, lose: { kind: 'dopamine', amount: -10 } } });
    const store = makeNightStore(save, { current: pa }, { overlay: 'game' });
    await show(save, store);
    await act(async () => store.getState().endGame(true));
    await settle();
    expect(store.getState().overlay).toBe('prize');
    expect(screen.getByTestId('pack-modal')).toBeTruthy();
  });
});
