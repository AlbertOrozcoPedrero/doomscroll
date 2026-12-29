/** After the shop: the round's three targets, the boss last. */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { makeSave } from '../../../test/fixtures';
import { nightTarget } from '../../game/engine';
import { BOSS_MAP, bossFor } from '../../game/run';
import { useRunStore } from '../../state/runStore';
import { RoundScreen } from '../RoundScreen';

jest.useFakeTimers();

const run = () => useRunStore.getState();
function App() {
  const save = useRunStore((s) => s.save)!;
  return <RoundScreen save={save} onPlay={() => run().playNight(false)} />;
}
const at = (day: number) => useRunStore.setState({ save: makeSave({ day }), screen: { name: 'round' } });

it('shows the three targets of the round, and the boss with what it does', async () => {
  at(5);
  await render(<App />);
  for (const d of [4, 5, 6]) expect(screen.getByTestId(`round-target-${d}`)).toHaveTextContent(nightTarget(run().save!, d).toLocaleString('en-US'));
  expect(screen.queryByTestId('round-target-3')).toBeNull();
  expect(screen.queryByTestId('round-target-7')).toBeNull();
  expect(screen.getByText(BOSS_MAP[bossFor(run().save!, 6)!].name)).toBeTruthy();
  expect(screen.getByTestId('round-stamp-4')).toHaveTextContent('DONE');
  expect(screen.queryByTestId('round-stamp-5')).toBeNull();
});

it('your feed opens from here', async () => {
  at(2);
  await render(<App />);
  expect(screen.queryByTestId('round-deck-view')).toBeNull();
  await fireEvent.press(screen.getByTestId('round-feed'));
  expect(screen.getByTestId('round-deck-view')).toBeTruthy();
});
