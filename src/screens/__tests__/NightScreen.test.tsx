/**
 * Screen interaction tests: render the real NightScreen on a pre-seeded night store, then tap,
 * long-press and confirm through the UI (by testID) and check both the store and what's shown.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { usePrefs } from '../../state/prefs';
import { makeNightStore, makeSave, postOf } from '../../../test/fixtures';
import { SaveData } from '../../game/types';
import { NightStore } from '../../state/nightStore';
import { useRunStore } from '../../state/runStore';
import { NightScreen } from '../NightScreen';
import { LOCATION_MAP } from '../../game/locations';
import { getBalance } from '../../game/balance';
import { handOfPosts, scoreHand } from '../../game/hands';
import { labPosts } from '../AnimationLabScreen';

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
  afterEach(() => usePrefs.setState({ effectsLayout: 'bento' }));
  it('active banner: tonight\'s buffs in a dropdown; the week\'s boss is not listed on a normal night', async () => {
    usePrefs.setState({ effectsLayout: 'box' }); // the banner (the bento has a tile instead)
    const save = makeSave();
    const store = makeNightStore(save, { buffs: [{ source: '☕ Test buff', type: 'pets', seenAdd: 7 }], boss: undefined });
    await show(save, store);
    await fireEvent.press(screen.getByTestId('active-banner'));
    expect(store.getState().overlay).toBe('active');
    expect(screen.getByTestId('active-tonight-0')).toBeTruthy();
    expect(screen.getByText(/Test buff/)).toBeTruthy();
    expect(screen.queryByTestId('active-tonight-1')).toBeNull(); // no boss tonight
    await fireEvent.press(screen.getByTestId('active-banner'));
    expect(store.getState().overlay).toBe(null);
  });

  it('bento: what\'s on tonight is a round button under Seen with a count; tap it for the list', async () => {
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

  it('bento: a boss night has its own round button, with the boss in its tooltip', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { buffs: [], boss: 'burnout' });
    await show(save, store);
    expect(screen.queryByTestId('active-tile')).toBeNull(); // nothing else on
    await fireEvent.press(rail('boss-tile'));
    await settle();
    expect(screen.getByTestId('boss-effects')).toHaveTextContent(/Sunday Burnout/);
  });

  it('active banner: hidden when nothing is active', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { buffs: [], boss: undefined });
    await show(save, store);
    expect(screen.queryByTestId('active-banner')).toBeNull();
  });

  it('ads: no like button, and no "can\'t be liked" line', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { current: postOf({ id: 'ad', type: 'ads', tags: [], combo: undefined }) });
    await show(save, store);
    for (const id of ['like-button']) expect(screen.queryAllByTestId(id)).toHaveLength(0);
    expect(screen.queryByText(/can't be liked/)).toBeNull();
  });

  it('like from the rail', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { current: postOf({ type: 'pets', likeReward: 8 }), earned: 0 });
    await show(save, store);
    await fireEvent.press(rail('like-button'));
    const n = store.getState().night;
    expect(n.posts[n.index].liked).toBe(true);
    expect(n.earned).toBe(0); // (its Like pays only inside a hand)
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

  it('falling asleep with a hand scoring right then: the outro waits for the score to land', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { earned: 9999 });
    await show(save, store);
    const hand = scoreHand(getBalance(), handOfPosts(labPosts('triple', 'plain', 0, 1))!, 0);
    // the last post scores a hand and the sleep bar fills, in the same moment
    await act(async () => {
      const n = store.getState().night;
      store.setState({ night: { ...n, ended: 'asleep', hands: [...(n.hands ?? []), hand] }, phase: 'outro-asleep' });
    });
    expect(screen.getByTestId('hand-score')).toBeTruthy();
    expect(screen.queryByTestId('outro-block')).toBeNull(); // still the night, not the outro
    // once it has landed, she falls asleep
    for (let i = 0; i < 20 && screen.queryByTestId('hand-score'); i++) await settle();
    expect(screen.queryByTestId('hand-score')).toBeNull();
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
    expect(screen.getByTestId('scene-bus')).toBeTruthy(); // falling asleep happens where you are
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
    const store = makeNightStore(save, { earned: 0, sleepiness: 99.99 });
    const { onFinish } = await show(save, store);
    // the next swipe kills the phone below the target
    await act(async () => {
      store.getState().swipe();
    });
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
    const pa = postOf({ id: 'pa', type: 'ads', playable: { game: 'likeRush', play: { kind: 'sleep', amount: -6 }, lose: { kind: 'dopamine', amount: -10 } } });
    const store = makeNightStore(save, { current: pa, earned: 50 });
    await show(save, store);
    await fireEvent.press(rail('play-ad'));
    expect(store.getState().overlay).toBe('game');
    await fireEvent.press(screen.getByTestId('game-start'));
    // nobody taps: posts get away (3 strikes)
    for (let i = 0; i < 120; i++)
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
    const pa = postOf({ id: 'pa', type: 'ads', playable: { game: 'likeRush', play: { kind: 'sleep', amount: -6 }, lose: { kind: 'dopamine', amount: -10 } } });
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
