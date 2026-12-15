/** Wake-up animation → shop, and the game over screen. */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { makeSave } from '../../../test/fixtures';
import { ensureShop } from '../../game/shop';
import { useRunStore } from '../../state/runStore';
import { MorningScreen } from '../MorningScreen';

jest.useFakeTimers();

beforeEach(() => {
  useRunStore.setState({ save: ensureShop(makeSave({ day: 2, history: ['played'] })), screen: { name: 'home', morning: true } });
});

describe('morning', () => {
  it('plays the wake-up intro, tap skips straight into the shop (its Friends stage first)', async () => {
    const onAwake = jest.fn();
    await render(<MorningScreen save={useRunStore.getState().save!} onStart={() => {}} onAwake={onAwake} />);
    expect(screen.getByTestId('morning-intro')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('stage-skip'));
    expect(onAwake).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('morning-intro')).toBeNull();
    expect(screen.queryByTestId('stage-skip')).toBeNull();
    const offer = useRunStore.getState().save!.shop!.friends![0];
    expect(screen.getByTestId(`friend-offer-${offer.friend}`)).toBeTruthy();
  });

  it('the intro also ends on its own', async () => {
    const onAwake = jest.fn();
    await render(<MorningScreen save={useRunStore.getState().save!} onStart={() => {}} onAwake={onAwake} />);
    await act(async () => {
      jest.advanceTimersByTime(8000);
    });
    expect(onAwake).toHaveBeenCalledTimes(1);
  });
});

describe('game over screen', () => {
  it('only shows the verdict and two buttons', async () => {
    const { SummaryScreen } = require('../SummaryScreen');
    const onNewRun = jest.fn();
    const onMenu = jest.fn();
    const result = { day: 4, reason: 'asleep', passed: false, total: 3, earned: 3, bonus: 0, target: 80, reportWeights: {}, followedChannels: [], followed: 0 };
    await render(<SummaryScreen result={result} save={useRunStore.getState().save!} isFirstNight={false} onContinue={() => {}} onNewRun={onNewRun} onMenu={onMenu} />);
    expect(screen.getByText('Game over')).toBeTruthy();
    expect(screen.getByText('Night 4 · you fell asleep')).toBeTruthy();
    expect(screen.queryByText(/earned tonight/)).toBeNull();
    await fireEvent.press(screen.getByTestId('new-run'));
    await fireEvent.press(screen.getByTestId('summary-menu'));
    expect(onNewRun).toHaveBeenCalled();
    expect(onMenu).toHaveBeenCalled();
  });
});
