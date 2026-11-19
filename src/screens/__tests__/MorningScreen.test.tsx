/** Wake-up animation → shop, and the friend rarity badge. */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { makeSave } from '../../../test/fixtures';
import { FriendRow } from '../../components/Friends';
import { ensureShop } from '../../game/shop';
import { useRunStore } from '../../state/runStore';
import { MorningScreen } from '../MorningScreen';

jest.useFakeTimers();

beforeEach(() => {
  useRunStore.setState({ save: ensureShop(makeSave({ day: 2, history: ['played'] })), screen: { name: 'home', morning: true } });
});

describe('morning', () => {
  it('plays the wake-up intro, tap skips straight into the shop', async () => {
    const onAwake = jest.fn();
    await render(<MorningScreen save={useRunStore.getState().save!} onStart={() => {}} onAwake={onAwake} />);
    expect(screen.getByTestId('morning-intro')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('stage-skip'));
    expect(onAwake).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('morning-intro')).toBeNull();
    expect(screen.queryByTestId('stage-skip')).toBeNull();
    const offer = useRunStore.getState().save!.shop!.offers[0];
    expect(screen.getByTestId(`offer-${offer.id}`)).toBeTruthy();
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

describe('friend rarity badge', () => {
  it('shows a letter badge instead of rarity text', async () => {
    await render(<FriendRow id="marta" />);
    expect(screen.getByTestId('rarity-common')).toBeTruthy();
    expect(screen.getByText('C')).toBeTruthy();
    expect(screen.queryByText('COMMON')).toBeNull();
  });
});
