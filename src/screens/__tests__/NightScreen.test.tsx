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
import { LOCATION_MAP } from '../../game/locations';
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
    const store = makeNightStore(save, { current: postOf({ id: 'ad', type: 'ads', tags: [], combo: undefined }) });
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
    expect(screen.queryByTestId('box-seen')).toBeNull();
    expect(screen.queryByTestId('box-like')).toBeNull();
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

  it('falling asleep on the bus shows a bus line', async () => {
    const save = makeSave({ location: 'bus' });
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
    expect(screen.getAllByTestId('scene-bus').length).toBeGreaterThan(0); // falling asleep happens where you are
    expect(LOCATION_MAP.bus.quips.asleep.some((q) => screen.queryByText(q))).toBe(true);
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

describe('location events', () => {
  it('a world cue on the feed; look up, the spot shows; tap it → handled', async () => {
    const save = makeSave({ location: 'bathroom', day: 6 });
    const store = makeNightStore(save, { locEvent: { id: 'bathroom.knock', at: 0 } });
    await show(save, store);
    await act(async () => store.getState().maybeStartEvent());
    expect(screen.getByTestId('event-cue-world')).toBeTruthy();
    expect(screen.getByText('KNOCK KNOCK!')).toBeTruthy();
    await act(async () => store.getState().look('right'));
    expect(screen.queryByTestId('event-cue-world')).toBeNull();
    expect(screen.getByTestId('event-card')).toBeTruthy();
    await fireEvent(screen.getByTestId('event-spot-button'), 'responderGrant');
    expect(screen.getByTestId('event-won')).toBeTruthy();
    expect(store.getState().night.locEvent?.result).toBe('won');
    expect(screen.queryByTestId('practice-done')).toBeNull(); // a real run just goes on
  });

  it('ignored: the timer runs out → lost', async () => {
    const save = makeSave({ location: 'bathroom', day: 6 });
    const store = makeNightStore(save, { locEvent: { id: 'bathroom.knock', at: 0 } });
    await show(save, store);
    await act(async () => store.getState().maybeStartEvent());
    for (let i = 0; i < 80; i++)
      await act(async () => {
        jest.advanceTimersByTime(100);
      });
    expect(store.getState().night.locEvent?.result).toBe('lost');
  });
});

describe('practice events', () => {
  it('the event is forced right after the first post shows, even if tonight had none scheduled', async () => {
    const save = makeSave({ location: 'bathroom', practiceEvent: 'bathroom.legs' });
    const store = makeNightStore(save, { locEvent: undefined });
    expect(store.getState().night.locEvent).toBeUndefined();
    await show(save, store);
    await act(async () => {
      jest.advanceTimersByTime(800);
    });
    expect(store.getState().event?.id).toBe('bathroom.legs');
    expect(screen.getByTestId('event-cue-world')).toBeTruthy();
    expect(screen.getByText('PINS & NEEDLES!')).toBeTruthy();
  });
});

describe('practice: when the event is over', () => {
  it('an overlay offers Play again / Back to events / Main menu', async () => {
    const save = makeSave({ location: 'bathroom', practiceEvent: 'bathroom.knock' });
    const store = makeNightStore(save, {});
    const again = jest.fn();
    const events = jest.fn();
    const onExit = jest.fn();
    useRunStore.setState({ save, screen: { name: 'night', key: 1 } });
    await render(<NightScreen save={save} store={store} onFinish={jest.fn()} onExit={onExit} onPracticeAgain={again} onBackToEvents={events} />);
    await act(async () => {
      jest.advanceTimersByTime(800);
    });
    await act(async () => store.getState().look('right'));
    await fireEvent(screen.getByTestId('event-spot-button'), 'responderGrant');
    expect(screen.getByTestId('practice-done')).toBeTruthy();
    expect(screen.getByText('Handled it!')).toBeTruthy();
    // the buttons wake up a moment later (the touch that ended the event can't press them)
    await act(async () => {
      jest.advanceTimersByTime(500);
    });
    await fireEvent.press(screen.getByTestId('practice-again'));
    expect(again).toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('practice-events'));
    expect(events).toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('practice-menu'));
    expect(onExit).toHaveBeenCalled();
  });
});
