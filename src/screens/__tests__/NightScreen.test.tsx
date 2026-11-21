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
import { LOCATION_MAP, WENT_TO_SLEEP_QUIPS } from '../../game/locations';

jest.useFakeTimers();

const share = { kind: 'dopamine' as const, amount: 10 };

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
  it('active banner: tonight\'s buffs in a dropdown; the week\'s boss is not listed on a normal night', async () => {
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

  it('reporting a post adds "Reported <category>" to tonight\'s active effects', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { current: postOf({ id: 'r', type: 'drama' }), buffs: [], boss: undefined, reportsLeft: 1 });
    await show(save, store);
    expect(screen.queryByTestId('active-banner')).toBeNull();
    await fireEvent.press(rail('report-button'));
    await fireEvent.press(screen.getByTestId('active-banner'));
    expect(screen.getByTestId('active-tonight-0')).toBeTruthy();
    expect(screen.getByText('Reported')).toBeTruthy();
  });

  it('share button says "Mum" when only your mum can take the share', async () => {
    const save = makeSave({ friends: ['mum', 'food-see'] });
    const store = makeNightStore(save, { current: postOf({ id: 'm', type: 'pets', share }), buffs: [], boss: undefined, shareCharges: 1 });
    await show(save, store);
    expect(screen.queryAllByTestId('share-button-tag').length).toBeGreaterThan(0);
    // a food post: The Foodie can take it too → no tag
    const store2 = makeNightStore(save, { current: postOf({ id: 'f', type: 'food', share }), buffs: [], boss: undefined, shareCharges: 1 });
    await show(save, store2);
    expect(screen.queryAllByTestId('share-button-tag')).toHaveLength(0);
  });

  it('active banner: hidden when nothing is active', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { buffs: [], boss: undefined });
    await show(save, store);
    expect(screen.queryByTestId('active-banner')).toBeNull();
  });

  it('ads: no like, share, report or save buttons, and no "can\'t be liked" line', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { current: postOf({ id: 'ad', type: 'ads', tags: [], combo: undefined, share: undefined }), savesLeft: 1 });
    await show(save, store);
    for (const id of ['like-button', 'share-button', 'report-button', 'save-button']) expect(screen.queryAllByTestId(id)).toHaveLength(0);
    expect(screen.queryByText(/can't be liked/)).toBeNull();
  });

  it('bookmark: tap saves, long-press opens the list, tapping a saved post shows it and pushes the current one down', async () => {
    const save = makeSave();
    const older = postOf({ id: 'older', type: 'pets', saved: true, seen: true, caption: 'an older saved pet' });
    const store = makeNightStore(save, { current: postOf({ id: 'cur', type: 'drama', caption: 'current drama' }), saved: [older], savesLeft: 1 });
    await show(save, store);

    await fireEvent.press(rail('save-button'));
    expect(store.getState().night.saved.map((p) => p.id)).toEqual(['older', 'cur']);

    await fireEvent(rail('save-button'), 'longPress');
    expect(store.getState().overlay).toBe('saved');
    expect(screen.getByTestId('saved-tray')).toBeTruthy();
    // the post on screen is listed last and can't be shown
    expect(screen.getByText('On screen now')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('saved-item-older'));
    await settle();
    const n = store.getState().night;
    expect(n.posts[n.index].id).toMatch(/^older-again/);
    expect(n.posts[n.index + 1].id).toBe('cur');
    expect(screen.getByText('an older saved pet')).toBeTruthy();
    expect(store.getState().overlay).toBe(null);
  });

  it('long-press works even with nothing saved yet (opens the empty list)', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { current: postOf({ type: 'pets' }), savesLeft: 1, saved: [] });
    await show(save, store);
    await fireEvent(rail('save-button'), 'longPress');
    expect(store.getState().overlay).toBe('saved');
    expect(screen.getByText(/Nothing saved yet/)).toBeTruthy();
  });

  it('share: the button opens the friend list, only same-category friends can be picked', async () => {
    const save = makeSave({ friends: ['food-see', 'memes-see'] }); // food, memes
    const store = makeNightStore(save, { current: postOf({ type: 'food', share }), earned: 0 });
    await show(save, store);
    await fireEvent.press(rail('share-button'));
    expect(store.getState().overlay).toBe('share');
    await fireEvent.press(screen.getByTestId('share-to-memes-see')); // disabled: wrong category
    expect(store.getState().night.sharedTo).toEqual([]);
    await fireEvent.press(screen.getByTestId('share-to-food-see'));
    expect(store.getState().night.sharedTo).toEqual(['food-see']);
    expect(store.getState().night.earned).toBe(10);
  });

  it('share button is disabled with no friend of that category', async () => {
    const save = makeSave({ friends: ['memes-see'] });
    const store = makeNightStore(save, { current: postOf({ type: 'food', share }) });
    await show(save, store);
    await fireEvent.press(rail('share-button'));
    expect(store.getState().overlay).toBe(null);
  });

  it('Go sleep → confirm → falls asleep (outro)', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { earned: 9999 });
    await show(save, store);
    await fireEvent.press(screen.getByTestId('go-to-sleep'));
    expect(store.getState().overlay).toBe('sleepAsk');
    expect(screen.getByText('Stay')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('confirm-ok'));
    expect(store.getState().phase).toBe('outro-asleep');
  });

  it('Go sleep → Stay keeps playing', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { earned: 9999 });
    await show(save, store);
    await fireEvent.press(screen.getByTestId('go-to-sleep'));
    await fireEvent.press(screen.getByTestId('confirm-cancel'));
    expect(store.getState().overlay).toBe(null);
    expect(store.getState().phase).toBe('playing');
  });

  it('items: open the bag and use one', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { items: ['likecoupon'], likesLeft: 5 });
    await show(save, store);
    await fireEvent.press(rail('open-items'));
    await fireEvent.press(screen.getByTestId('use-item-0'));
    expect(store.getState().night.items).toEqual([]);
    expect(store.getState().night.likesLeft).toBe(7);
  });

  it('follow (1) → Following → tap again unfollows', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { current: postOf({ type: 'travel', tags: ['wanderlust'] }), followsLeft: 1 });
    await show(save, store);
    expect(screen.getByText('Follow (1)')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('follow-button'));
    expect(screen.getByTestId('unfollow-button')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('unfollow-button'));
    expect(store.getState().night.followed).toHaveLength(0);
    expect(screen.getByText('Follow (1)')).toBeTruthy();
  });

  it('like from the rail', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { current: postOf({ type: 'pets', likeReward: 8 }), earned: 0 });
    await show(save, store);
    await fireEvent.press(rail('like-button'));
    expect(store.getState().night.earned).toBe(8);
  });

  it('empty tabs do nothing', async () => {
    const save = makeSave({ friends: [], apps: [] });
    const store = makeNightStore(save);
    await show(save, store);
    await fireEvent.press(screen.getByTestId('tab-friends'));
    await fireEvent.press(screen.getByTestId('tab-apps'));
    expect(store.getState().tab).toBe('foryou');
  });

  it('end card: Wake up hands the result to the run', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { earned: 9999 });
    const { onFinish } = await show(save, store);
    await fireEvent.press(screen.getByTestId('go-to-sleep'));
    await fireEvent.press(screen.getByTestId('confirm-ok'));
    await act(async () => {
      store.getState().outroDone();
    });
    await fireEvent.press(screen.getByTestId('wake-button'));
    expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({ reason: 'asleep', wentToSleep: true }));
  });

  it('end card lines: going to sleep on purpose = "You went to sleep"; falling asleep on the bus = the bus lines', async () => {
    const save = makeSave({ location: 'bus' });
    const store = makeNightStore(save, { earned: 9999 });
    await show(save, store);
    expect(screen.getByTestId('scene-bus')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('go-to-sleep'));
    await fireEvent.press(screen.getByTestId('confirm-ok'));
    // the outro (eyes closing) already plays in bed, not on the bus
    expect(store.getState().phase).toBe('outro-asleep');
    expect(screen.getByTestId('scene-bed')).toBeTruthy();
    expect(screen.queryByTestId('scene-bus')).toBeNull();
    await act(async () => {
      store.getState().outroDone();
    });
    expect(screen.getByText('You went to sleep')).toBeTruthy();
    expect(WENT_TO_SLEEP_QUIPS.some((q) => screen.queryByText(q))).toBe(true);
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

  it("can't go to sleep before the target is met", async () => {
    const save = makeSave();
    const store = makeNightStore(save, { earned: 0 });
    await show(save, store);
    await fireEvent.press(screen.getByTestId('go-to-sleep'));
    expect(store.getState().overlay).toBe(null);
    expect(store.getState().phase).toBe('playing');
  });

  it('missed the target: no Wake up card, straight to game over', async () => {
    const save = makeSave();
    const store = makeNightStore(save, { earned: 0, battery: 1 });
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
