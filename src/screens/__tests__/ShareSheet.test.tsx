/** Share with…: one share per friend per night. Shared → grey "Shared"; can't take this post → blue but disabled. */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ShareSheet } from '../../components/ShareSheet';
import { makeSave, postOf } from '../../../test/fixtures';
import { useRunStore } from '../../state/runStore';

beforeEach(() => useRunStore.setState({ save: makeSave({ friends: ['mum', 'food-see', 'outdoorsy-see'] }) }));

it('shows Shared (grey, not pressable) for a friend already shared with tonight, and only targets can be pressed', async () => {
  const onPick = jest.fn();
  await render(<ShareSheet visible post={postOf({ id: 'p', type: 'food' })} friends={['mum', 'food-see', 'outdoorsy-see']} sharedTo={['mum']} targets={['food-see']} onPick={onPick} onClose={() => {}} />);
  expect(screen.getByTestId('shared-mum')).toBeTruthy();
  expect(screen.getByText('Shared')).toBeTruthy();
  expect(screen.queryByTestId('share-to-mum')).toBeNull();
  await fireEvent.press(screen.getByTestId('share-to-outdoorsy-see')); // not a target: disabled
  expect(onPick).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByTestId('share-to-food-see'));
  expect(onPick).toHaveBeenCalledWith('food-see');
});
