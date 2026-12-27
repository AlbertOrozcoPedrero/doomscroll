/** A run as one feed: a batch of posts, the shop as the next post, the next batch. */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { makeNightStore, makeSave } from '../../../test/fixtures';
import { dragBy } from '../../../test/gestures';
import { useRunStore } from '../../state/runStore';
import { FeedScreen } from '../FeedScreen';

jest.useFakeTimers();

const run = () => useRunStore.getState();
function App() {
  const at = useRunStore((s) => s.screen);
  const save = useRunStore((s) => s.save)!;
  return at.name === 'night' || at.name === 'home' || at.name === 'round' ? <FeedScreen at={at} save={save} /> : null;
}
/** a batch, beaten */
async function beaten() {
  const save = makeSave({ day: 1 });
  useRunStore.setState({ save, screen: { name: 'night', key: 1 } });
  await render(<App />);
  await act(async () => run().bankNight(makeNightStore(save, { earned: 9999 }).getState().finish()));
}

it('beaten: the shop is the next post, and you scroll to it', async () => {
  await beaten();
  expect(screen.getByTestId('page-leaving')).toBeTruthy();
  expect(screen.getByTestId('friend-shop')).toBeTruthy();
  // (not the other way)
  await dragBy(screen.getByTestId('to-the-shop'), 0, 300);
  expect(screen.getByTestId('page-leaving')).toBeTruthy();
  await dragBy(screen.getByTestId('to-the-shop'), 0, -400);
  expect(screen.queryByTestId('page-leaving')).toBeNull();
  expect(screen.queryByTestId('feed')).toBeNull();
  expect(screen.getByTestId('friend-shop')).toBeTruthy();
});

it('the shop: what the batch paid; only Continue goes on, to the three targets, then their button to the next posts', async () => {
  await beaten();
  await dragBy(screen.getByTestId('to-the-shop'), 0, -400);
  expect(screen.getByTestId('note-pay')).toHaveTextContent(new RegExp(`\\+${run().save!.lastPayout!.total}`));
  expect(screen.queryByTestId('to-the-shop')).toBeNull();
  await fireEvent.press(screen.getByTestId('to-shop'));
  await act(async () => void jest.advanceTimersByTime(500));
  expect(screen.queryByTestId('friend-shop')).toBeNull();
  expect(screen.getByTestId('round-screen')).toBeTruthy();
  expect(screen.queryByTestId('to-the-shop')).toBeNull();
  await fireEvent.press(screen.getByTestId('play-night'));
  await act(async () => void jest.advanceTimersByTime(500));
  expect(screen.queryByTestId('round-screen')).toBeNull();
  // no phone to pick up: the feed is there
  expect(screen.queryByTestId('stage-skip')).toBeNull();
  expect(screen.getByTestId('feed')).toBeTruthy();
  expect(run().save!.day).toBe(2);
});
