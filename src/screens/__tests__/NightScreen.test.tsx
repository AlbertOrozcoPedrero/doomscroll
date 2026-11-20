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
    expect(screen.getByText('☕ Test buff')).toBeTruthy();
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
    const save = makeSave({ friends: ['laia', 'nuria'] }); // food, memes
    const store = makeNightStore(save, { current: postOf({ type: 'food', share }), earned: 0 });
    await show(save, store);
    await fireEvent.press(rail('share-button'));
    expect(store.getState().overlay).toBe('share');
    await fireEvent.press(screen.getByTestId('share-to-nuria')); // disabled: wrong category
    expect(store.getState().night.sharedTo).toEqual([]);
    await fireEvent.press(screen.getByTestId('share-to-laia'));
    expect(store.getState().night.sharedTo).toEqual(['laia']);
    expect(store.getState().night.earned).toBe(10);
  });

  it('share button is disabled with no friend of that category', async () => {
    const save = makeSave({ friends: ['nuria'] });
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
