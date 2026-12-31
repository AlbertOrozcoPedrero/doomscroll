/** The game over screen. */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { makeSave } from '../../../test/fixtures';
import { SummaryScreen } from '../SummaryScreen';

describe('game over screen', () => {
  it('only shows the verdict and two buttons', async () => {
    const onNewRun = jest.fn();
    const onMenu = jest.fn();
    const result = { day: 4, reason: 'asleep', passed: false, total: 3, earned: 3, bonus: 0, target: 80, reportWeights: {}, followedChannels: [], followed: 0 };
    await render(<SummaryScreen result={result as never} save={makeSave({ day: 5 })} isFirstNight={false} onContinue={() => {}} onNewRun={onNewRun} onMenu={onMenu} />);
    expect(screen.getByText('Game over')).toBeTruthy();
    expect(screen.getByText('Target 4 · You fell asleep')).toBeTruthy();
    expect(screen.queryByText(/earned/)).toBeNull();
    await fireEvent.press(screen.getByTestId('new-run'));
    await fireEvent.press(screen.getByTestId('summary-menu'));
    expect(onNewRun).toHaveBeenCalled();
    expect(onMenu).toHaveBeenCalled();
  });
});

it('a run won for the first time on a difficulty says the next one is open; won again, or on the last, it does not', async () => {
  const result = { day: 24, reason: 'target', passed: true, total: 3, earned: 3, bonus: 0, target: 1 };
  const show = (o: object) => render(<SummaryScreen result={result as never} save={makeSave({ day: 25, runWon: true, character: 'haru', ...o })} isFirstNight={false} onContinue={() => {}} onNewRun={() => {}} onMenu={() => {}} />);
  await show({ difficulty: 2, firstWin: true });
  expect(screen.getByTestId('summary-opened')).toHaveTextContent(/Difficulty 3 is open for Haru.*5\s*seconds\s*per\s*post/);
  await screen.unmount();
  await show({ difficulty: 2 });
  expect(screen.queryByTestId('summary-opened')).toBeNull();
  await screen.unmount();
  await show({ difficulty: 4, firstWin: true });
  expect(screen.queryByTestId('summary-opened')).toBeNull();
});
