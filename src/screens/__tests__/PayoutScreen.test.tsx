/** What a batch paid: line by line, what your friends did, Collect. */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { makeNightStore, makeSave } from '../../../test/fixtures';
import { SaveData } from '../../game/types';
import { PayoutScreen } from '../PayoutScreen';

const result = { ...makeNightStore(makeSave(), { earned: 9999 }).getState().finish(), boss: null };
const show = async (lastPayout: SaveData['lastPayout'], onNext = jest.fn()) => {
  await render(<PayoutScreen save={makeSave({ day: 2, clout: 20, lastPayout })} result={{ ...result, likesLeft: 12 }} onNext={onNext} />);
  return onNext;
};

it('a line for each thing that paid, and the total; your clout is what you had until you collect', async () => {
  const onNext = await show({ night: 3, likes: 2, interest: 0, friends: 1, total: 6 });
  const lines = screen.getByTestId('payout-lines');
  expect(lines).toHaveTextContent(/Target\+3.*12\s*Likes\s*left\s*\(1\s*per\s*5\)\+2.*Friends\+1.*Total\+6/);
  expect(lines).not.toHaveTextContent(/Interest|Filters|#motivation/);
  expect(screen.getByTestId('balance')).toHaveTextContent('14');
  expect(onNext).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByTestId('collect'));
  await fireEvent.press(screen.getByTestId('collect'));
  expect(screen.getByTestId('balance')).toHaveTextContent('20');
  expect(onNext).toHaveBeenCalledTimes(1);
});

it('what your friends did is a card each; one there was no room for paid clout, collected too', async () => {
  await show({ night: 5, likes: 0, interest: 0, total: 5, found: { friend: 'pets.seen.4', clout: 4 }, news: [{ friend: 'rule.pay.3', level: 'triple' }, { friend: 'travel.seen.4', left: true }] });
  expect(screen.getByTestId('payout-found')).toHaveTextContent(/no room/);
  expect(screen.getByTestId('payout-news-0')).toHaveTextContent(/gained a level/);
  expect(screen.getByTestId('payout-news-1')).toHaveTextContent(/Unfollowed you/);
  expect(screen.getByTestId('collect')).toHaveTextContent(/\+9/);
  expect(screen.getByTestId('balance')).toHaveTextContent('11');
});
