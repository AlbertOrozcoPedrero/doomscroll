/** An open Friend pack on screen. */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { makeSave } from '../../../test/fixtures';
import { applyPack } from '../../game/objectPack';
import { FriendPackScreen } from '../FriendPackScreen';

const save = makeSave({ day: 3, clout: 5, objectPack: { id: 'p1', size: '1of3', kind: 'friends', objects: ['food.seen.4', 'risk.like.3', 'pets.seen.4'], buzz: { 'risk.like.3': 'viral' }, posts: [], used: [], changed: [] } });

it('shows its friends with their tags; Follow picks one, and then it is done', async () => {
  const onUse = jest.fn();
  const onClose = jest.fn();
  const view = await render(<FriendPackScreen save={save} onUse={onUse} onClose={onClose} />);
  expect(screen.getByText('Friend pack')).toBeTruthy();
  expect(screen.getByTestId('pack-sub')).toHaveTextContent('Follow 1 of these friends');
  expect(screen.getByTestId('buzz-risk.like.3')).toBeTruthy();
  expect(screen.queryByTestId('buzz-food.seen.4')).toBeNull();
  await fireEvent.press(screen.getByTestId('add-risk.like.3'));
  expect(onUse).toHaveBeenCalledWith(1, []);
  await view.rerender(<FriendPackScreen save={applyPack(save, 1, [])} onUse={onUse} onClose={onClose} />);
  expect(screen.queryByTestId('add-risk.like.3')).toBeNull();
  expect(screen.getByTestId('add-food.seen.4')).toBeDisabled();
  expect(screen.getByTestId('pack-sub')).toHaveTextContent('All followed');
  await fireEvent.press(screen.getByTestId('pack-done'));
  expect(onClose).toHaveBeenCalled();
});

it('a full bar: every card says so, and Skip still closes it', async () => {
  const onClose = jest.fn();
  await render(<FriendPackScreen save={{ ...save, friends: ['travel.seen.4', 'fitness.seen.4', 'bw.seen.15', 'bw.like.4', 'hyped.seen.20', 'hyped.like.6'] }} onUse={jest.fn()} onClose={onClose} />);
  expect(screen.getAllByText('Full')).toHaveLength(3);
  expect(screen.getByTestId('add-food.seen.4')).toBeDisabled();
  await fireEvent.press(screen.getByTestId('pack-skip'));
  expect(onClose).toHaveBeenCalled();
});
