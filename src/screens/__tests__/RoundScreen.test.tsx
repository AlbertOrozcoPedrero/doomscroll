/** After the shop: the round's three targets, the boss last, and Skip. */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { makeSave } from '../../../test/fixtures';
import { nightTarget } from '../../game/engine';
import { BOSS_MAP, bossFor, skipRewardFor } from '../../game/run';
import { useRunStore } from '../../state/runStore';
import { RoundScreen } from '../RoundScreen';

jest.useFakeTimers();

const run = () => useRunStore.getState();
function App() {
  const save = useRunStore((s) => s.save)!;
  return <RoundScreen save={save} onPlay={() => run().playNight(false)} onSkip={() => run().skipNight()} />;
}
const at = (day: number, history: ('played' | 'skipped')[] = [], more = {}) => useRunStore.setState({ save: makeSave({ day, history, ...more }), screen: { name: 'round' } });

it('shows the three targets of the round, and the boss with what it does', async () => {
  at(5, ['played', 'played', 'played', 'played']);
  await render(<App />);
  for (const d of [4, 5, 6]) expect(screen.getByTestId(`round-target-${d}`)).toHaveTextContent(nightTarget(run().save!, d).toLocaleString('en-US'));
  expect(screen.queryByTestId('round-target-3')).toBeNull();
  expect(screen.queryByTestId('round-target-7')).toBeNull();
  expect(screen.getByText(BOSS_MAP[bossFor(run().save!, 6)!].name)).toBeTruthy();
  expect(screen.getByTestId('round-stamp-4')).toHaveTextContent('DONE');
});

it('Skip says what it pays, gives it and moves on to the next one; the boss has no Skip', async () => {
  // (a run whose two skips pay clout)
  const seed = Array.from({ length: 400 }, (_, i) => i + 1).find((x) => [4, 5].every((d) => skipRewardFor(makeSave({ seed: x, day: d })).kind === 'clout'))!;
  at(4, ['played', 'played', 'played'], { seed, clout: 10 });
  await render(<App />);
  const r = skipRewardFor(run().save!);
  const pays = r.kind === 'clout' ? r.amount : 0;
  expect(screen.getByTestId('skip-pay')).toHaveTextContent(`+${pays}`);
  expect(screen.getByTestId('skip-later-5')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('skip-night'));
  expect(run().save).toMatchObject({ day: 5, clout: 10 + pays });
  expect(run().screen.name).toBe('round');
  expect(screen.getByTestId('round-stamp-4')).toHaveTextContent('SKIP');
  await fireEvent.press(screen.getByTestId('skip-night'));
  expect(run().save!.day).toBe(6);
  expect(screen.queryByTestId('skip-night')).toBeNull();
  // skipped, then the app closed: back here, there's no shop
  run().hydrate(run().save!);
  run().resume();
  expect(run().screen.name).toBe('round');
});

it('what a skip gives the next posts shows on top', async () => {
  at(2, ['skipped'], { nextNightBuffs: [{ source: 'skip', likes: 1 }] });
  await render(<App />);
  expect(screen.getByTestId('round-buffs')).toHaveTextContent(/\+5 ?likes/);
});

it('your feed opens from here', async () => {
  at(2, ['played']);
  await render(<App />);
  expect(screen.queryByTestId('round-deck-view')).toBeNull();
  await fireEvent.press(screen.getByTestId('round-feed'));
  expect(screen.getByTestId('round-deck-view')).toBeTruthy();
});
