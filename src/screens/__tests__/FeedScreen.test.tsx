/** A run as one feed: a batch of posts, what it paid as the next post, the shop, the next batch. */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { makeNightStore, makeSave } from '../../../test/fixtures';
import { useRunStore } from '../../state/runStore';
import { FeedScreen } from '../FeedScreen';

jest.useFakeTimers();

const run = () => useRunStore.getState();
function App() {
  const at = useRunStore((s) => s.screen);
  const save = useRunStore((s) => s.save)!;
  return at.name === 'night' || at.name === 'payout' || at.name === 'home' || at.name === 'round' ? <FeedScreen at={at} save={save} /> : null;
}
/** a batch, beaten */
async function beaten() {
  const save = makeSave({ day: 1 });
  useRunStore.setState({ save, screen: { name: 'night', key: 1 } });
  await render(<App />);
  await act(async () => run().bankNight(makeNightStore(save, { earned: 9999 }).getState().finish()));
}

/** a finger moves up (-) or down (+) the feed; `then`: still held, before it lets go */
async function swipe(dy: number, then = () => {}) {
  const p = screen.getByTestId('feed-pages').props as Record<string, (e: unknown) => unknown>;
  const at = (y: number, was: number, t: number) => {
    const touch = { touchActive: true, startPageX: 200, startPageY: 500, startTimeStamp: 1, currentPageX: 200, currentPageY: y, currentTimeStamp: t, previousPageX: 200, previousPageY: was, previousTimeStamp: t - 400 };
    return { nativeEvent: { touches: [{}], pageX: 200, pageY: y }, touchHistory: { touchBank: [touch], numberActiveTouches: 1, indexOfSingleActiveTouch: 0, mostRecentTimeStamp: t }, persist: () => {} };
  };
  await act(async () => {
    p.onStartShouldSetResponderCapture(at(500, 500, 1));
    if (!p.onMoveShouldSetResponderCapture(at(500 + dy / 2, 500, 500))) return;
    p.onResponderGrant(at(500 + dy / 2, 500, 500));
    p.onResponderMove(at(500 + dy, 500 + dy / 2, 1000));
  });
  then();
  await act(async () => void p.onResponderRelease(at(500 + dy, 500 + dy, 1001)));
}

it('beaten: what it paid waits under the posts, and comes when you scroll and let go', async () => {
  await beaten();
  const waiting = () => {
    expect(screen.getByTestId('page-leaving')).toBeTruthy();
    expect(screen.getByTestId('feed')).toBeTruthy();
  };
  await act(async () => void jest.advanceTimersByTime(5000));
  waiting();
  // (paid already)
  expect(run().screen.name).toBe('payout');
  await swipe(-60, waiting); // not far enough
  waiting();
  await swipe(300, waiting); // the other way
  waiting();
  await swipe(-600, waiting); // far, but still held
  expect(screen.queryByTestId('page-leaving')).toBeNull();
  expect(screen.queryByTestId('feed')).toBeNull();
  expect(screen.queryByTestId('clout-still')).toBeNull();
  expect(screen.getByTestId('payout')).toBeTruthy();
});

it('what the batch paid, then Collect: it\'s yours and the shop comes; only Continue goes on, to the three targets, then their button to the next posts', async () => {
  await beaten();
  await swipe(-600);
  const { clout, lastPayout } = run().save!;
  expect(screen.getByTestId('payout-total')).toHaveTextContent(new RegExp(`\\+${lastPayout!.total}`));
  expect(screen.getByTestId('balance')).toHaveTextContent(String(clout - lastPayout!.total));
  await fireEvent.press(screen.getByTestId('collect'));
  await act(async () => void jest.advanceTimersByTime(500));
  expect(screen.queryByTestId('payout')).toBeNull();
  expect(screen.getByTestId('friend-shop')).toBeTruthy();
  expect(screen.getByTestId('balance')).toHaveTextContent(String(clout));
  await fireEvent.press(screen.getByTestId('to-shop'));
  await act(async () => void jest.advanceTimersByTime(500));
  expect(screen.queryByTestId('friend-shop')).toBeNull();
  expect(screen.getByTestId('round-screen')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('play-night'));
  await act(async () => void jest.advanceTimersByTime(500));
  expect(screen.queryByTestId('round-screen')).toBeNull();
  // no phone to pick up: the feed is there
  expect(screen.queryByTestId('stage-skip')).toBeNull();
  expect(screen.getByTestId('feed')).toBeTruthy();
  expect(run().save!.day).toBe(2);
});
