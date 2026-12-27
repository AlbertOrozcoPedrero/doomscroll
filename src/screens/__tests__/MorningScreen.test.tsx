/** Wake-up animation → shop (not in a run for now: the feed goes straight on, FeedScreen), and the game over screen. */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { makeSave } from '../../../test/fixtures';
import { ensureShop } from '../../game/shop';
import { useRunStore } from '../../state/runStore';
import { MorningScreen } from '../MorningScreen';

jest.useFakeTimers();

beforeEach(() => {
  useRunStore.setState({ save: ensureShop(makeSave({ day: 2, history: ['played'] })), screen: { name: 'home' } });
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
    expect(screen.getAllByTestId(/^(friend|object)-offer-/)).toHaveLength(2);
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

describe('lock screen', () => {
  it('after a night: what it paid, as notifications; unlock it for the shop', async () => {
    const save = { ...useRunStore.getState().save!, character: 'finn', lastPayout: { night: 4, likes: 2, interest: 1, seals: 0, total: 7 } };
    const result = { day: 1, reason: 'asleep', passed: true, total: 1200, target: 800, hands: [{ id: 'triple', total: 640 }, { id: 'none', total: 90 }] };
    await render(<MorningScreen save={save} result={result as never} onStart={() => {}} />);
    await fireEvent.press(screen.getByTestId('stage-skip'));
    expect(screen.getByTestId('lock-total')).toHaveTextContent(/1.2k.*Target 800 reached/);
    expect(screen.getByTestId('lock-night')).toHaveTextContent(/\+4.*Night/);
    expect(screen.getByTestId('lock-left')).toHaveTextContent(/\+2.*Hands left/);
    expect(screen.getByTestId('lock-interest')).toHaveTextContent(/\+1.*Interest/);
    // nothing about the hands, and no new message
    expect(screen.queryByText(/Best:|New message/)).toBeNull();
    expect(screen.getByTestId('chibi-finn-win')).toBeTruthy();
    expect(screen.queryByTestId('friend-shop')).toBeNull();
    await fireEvent.press(screen.getByTestId('unlock'));
    expect(screen.getByTestId('friend-shop')).toBeTruthy();
  });
});

describe('its notifications', () => {
  const result = { day: 7, reason: 'target', passed: true, total: 1200, target: 800, hands: [{ id: 'triple', total: 640 }] };
  const open = async (lastPayout: object) => {
    const save = { ...useRunStore.getState().save!, character: 'priya', lastPayout: { night: 4, likes: 2, interest: 1, seals: 0, total: 7, ...lastPayout } };
    await render(<MorningScreen save={save} result={result as never} onStart={() => {}} />);
    await fireEvent.press(screen.getByTestId('stage-skip'));
  };

  it('wait until the phone is up', async () => {
    const felt = jest.spyOn(Haptics, 'impactAsync').mockResolvedValue();
    const save = { ...useRunStore.getState().save!, character: 'priya', lastPayout: { night: 4, likes: 2, interest: 1, seals: 0, total: 7 } };
    await render(<MorningScreen save={save} result={result as never} onStart={() => {}} />);
    felt.mockClear();
    await act(async () => { jest.advanceTimersByTime(1200); });
    expect(screen.getByTestId('morning-intro')).toBeTruthy();
    expect(felt).not.toHaveBeenCalled();
  });

  it('come in one after another, each with a tap you feel', async () => {
    const felt = jest.spyOn(Haptics, 'impactAsync').mockResolvedValue();
    await open({});
    felt.mockClear();
    const came: number[] = [];
    for (const ms of [500, 150, 950, 950, 950]) {
      await act(async () => { jest.advanceTimersByTime(ms); });
      came.push(felt.mock.calls.length);
    }
    // the target, then the night's pay, the hands left and the interest
    expect(came).toEqual([0, 1, 2, 3, 4]);
    // the first on top, each next one under it
    expect(screen.getAllByTestId(/^lock-(total|night|left|interest)$/).map((n) => n.props.testID)).toEqual(['lock-total', 'lock-night', 'lock-left', 'lock-interest']);
  });

  it('always add up to what you got: what else paid goes with the night', async () => {
    await open({ night: 4, likes: 0, interest: 1, seals: 2, friends: 3, total: 10 });
    expect(screen.getByTestId('lock-night')).toHaveTextContent(/\+9.*Night · #motivation \+2 · Friends \+3/);
    expect(screen.getByTestId('lock-left')).toHaveTextContent(/\+0/);
  });

  it('say which friend a boss brought (or what it sold for)', async () => {
    await open({ found: { friend: 'five.like.x3', clout: 0 } });
    expect(screen.getByTestId('lock-found')).toHaveTextContent(/now in your bar/);
    await screen.unmount();
    await open({ found: { friend: 'five.like.x3', clout: 4 } });
    expect(screen.getByTestId('lock-found')).toHaveTextContent(/no room: \+4/);
  });

  it('say what your friends did after the night', async () => {
    await open({ news: [{ friend: 'risk.like.3', left: true }, { friend: 'rule.object', object: 'copy.last' }, { friend: 'rule.levelup', level: 'full' }] });
    expect(screen.getByTestId('lock-news-0')).toHaveTextContent(/risk\.like\.3.*Unfollowed you/);
    expect(screen.getByTestId('lock-news-1')).toHaveTextContent(/Brought you.*copy\.last/);
    expect(screen.getByTestId('lock-news-2')).toHaveTextContent(/Full gained a level/);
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
