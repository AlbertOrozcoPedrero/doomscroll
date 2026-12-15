/** The night's friends bar: your friends (emoji stand-ins, labelled @alias), then the empty slots. */
import { render, screen } from '@testing-library/react-native';
import { FriendsBar, MAX_FRIENDS } from '../FriendsBar';

it('shows your friends in bar order, then dashed empty slots up to 6', async () => {
  await render(<FriendsBar friends={['viral.seen.x2', 'pets.seen.4', 'gone.seen.1']} />);
  expect(MAX_FRIENDS).toBe(6);
  expect(screen.getByTestId('friend-viral.seen.x2')).toHaveTextContent('🌋');
  expect(screen.getByLabelText('@pets.seen.4')).toBeTruthy();
  expect(screen.queryByTestId('friend-gone.seen.1')).toBeNull();
  expect(screen.getAllByTestId(/^friend-slot-\d$/)).toHaveLength(4);
});

it('with no friends: 6 empty slots', async () => {
  await render(<FriendsBar />);
  expect(screen.getAllByTestId(/^friend-slot-\d$/)).toHaveLength(6);
});
