/** An open Friend pack on screen. */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { makeSave } from '../../../test/fixtures';
import { applyPack } from '../../game/objectPack';
import { FriendPackScreen } from '../FriendPackScreen';

const save = makeSave({ day: 3, clout: 5, objectPack: { id: 'p1', size: '1of3', kind: 'friends', objects: ['food.seen.4', 'risk.like.3', 'pets.seen.4'], buzz: { 'risk.like.3': 'viral' }, posts: [], used: [], changed: [] } });

it('its friends one at a time, a Viral one looking it; Follow takes one, and then the pack closes', async () => {
  jest.useFakeTimers();
  const onUse = jest.fn();
  const onClose = jest.fn();
  const view = await render(<FriendPackScreen save={save} onUse={onUse} onClose={onClose} />);
  expect(screen.getByTestId('pack-sub')).toHaveTextContent('Follow 1 of these friends');
  expect(screen.queryByTestId('look-foil')).toBeNull();
  await fireEvent.press(screen.getByTestId('story-next'));
  expect(screen.getAllByTestId('look-rarity-viral')).toHaveLength(2); // on screen and in the carousel
  expect(screen.getByTestId('look-foil')).toBeTruthy();
  expect(screen.getByTestId('pack-info')).toHaveTextContent(/Viral/);
  expect(screen.getByTestId('buzz-risk.like.3')).toBeTruthy();
  expect(screen.queryByTestId('buzz-food.seen.4')).toBeNull();
  await fireEvent.press(screen.getByTestId('story-take'));
  expect(onUse).toHaveBeenCalledWith(1, []);
  await view.rerender(<FriendPackScreen save={applyPack(save, 1, [])} onUse={onUse} onClose={onClose} />);
  expect(screen.queryByTestId('pack-card-risk.like.3')).toBeNull();
  expect(screen.getByTestId('pack-sub')).toHaveTextContent('All followed');
  await act(async () => void jest.advanceTimersByTime(1000));
  expect(onClose).toHaveBeenCalledTimes(1);
  jest.useRealTimers();
});

it('a full bar: its button says so; your bar is there to sell a friend, or Skip', async () => {
  const onClose = jest.fn();
  await render(<FriendPackScreen save={{ ...save, friends: ['travel.seen.4', 'fitness.seen.4', 'bw.seen.20', 'bw.like.6', 'hyped.seen.20', 'hyped.like.6'] }} onUse={jest.fn()} onClose={onClose} />);
  expect(screen.getByTestId('story-take')).toBeDisabled();
  expect(screen.getByTestId('story-take')).toHaveTextContent('Full');
  expect(screen.getByTestId('friend-shop-bar')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('pack-skip'));
  expect(onClose).toHaveBeenCalled();
});
