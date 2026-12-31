/** The harder difficulties' clock on the feed: a post left alone is skipped, or liked once there are no skips left. */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { makeNightStore, makeSave, postOf } from '../../../test/fixtures';
import { SaveData } from '../../game/types';
import { useRunStore } from '../../state/runStore';
import { NightScreen } from '../NightScreen';

jest.useFakeTimers();
const wait = (ms: number) => act(async () => void jest.advanceTimersByTime(ms));
const pets = () => ({ current: postOf({ type: 'pets' }), next: postOf({ type: 'food' }) });

async function show(o: Partial<SaveData>, night = {}) {
  const save = makeSave(o);
  const store = makeNightStore(save, { ...pets(), boss: undefined, ...night });
  useRunStore.setState({ save, screen: { name: 'night', key: 1 } });
  await render(<NightScreen save={save} store={store} onFinish={() => {}} onExit={() => {}} />);
  await wait(50);
  return store.getState;
}

it('no clock on the first two', async () => {
  for (const difficulty of [1, 2]) {
    const at = await show({ difficulty });
    expect(screen.queryByTestId('post-timer')).toBeNull();
    await wait(20_000);
    expect(at().night.index).toBe(0);
    await screen.unmount();
  }
});

it('5 seconds on the third, 3 on the fourth: the post is skipped, and it costs a skip', async () => {
  for (const [difficulty, seconds] of [[3, 5], [4, 3]]) {
    const at = await show({ difficulty });
    await wait(seconds * 1000 - 300);
    expect(at().night.index).toBe(0);
    await wait(1000);
    expect(at().night.index).toBe(1);
    expect(at().night.posts[0].skipped).toBe(true);
    expect(at().night.skipped).toBe(1);
    // (and the next one has its own time)
    await wait(seconds * 1000 - 1500);
    expect(at().night.index).toBe(1);
    await wait(2000);
    expect(at().night.index).toBe(2);
    await screen.unmount();
  }
});

it('no skips left: it is liked, and goes on', async () => {
  const at = await show({ difficulty: 4 }, { sleepiness: 100 });
  await wait(3200);
  expect(at().night.posts[0].liked).toBe(true);
  expect(at().night.likedCount).toBe(1);
  await wait(1000);
  expect(at().night.index).toBe(1);
});

it('it stands still with your feed or the options open, and goes on from there', async () => {
  const at = await show({ difficulty: 4 });
  await wait(1500);
  await fireEvent.press(screen.getAllByTestId('options-button').at(-1)!);
  await wait(30_000);
  expect(at().overlay).toBe('options');
  expect(at().night.index).toBe(0);
  await act(async () => at().close());
  await wait(1000);
  expect(at().night.index).toBe(0);
  await wait(1500);
  expect(at().night.index).toBe(1);
});
