/** The night's friends bar: your friends (emoji stand-ins, labelled @alias), tap for what they do, drag to move. */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { dragTarget, FriendsBar, MAX_FRIENDS, moved } from '../FriendsBar';
import { useFriendPulse } from '../../state/friendPulse';

jest.useFakeTimers();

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

it('tap a friend: a popover with its @handle and what it does; tap again (or wait) to close it', async () => {
  await render(<FriendsBar friends={['pets.seen.4', 'viral.seen.x2']} />);
  await fireEvent(screen.getByTestId('friend-pets.seen.4'), 'accessibilityTap');
  expect(screen.getByTestId('friend-info-pets.seen.4')).toHaveTextContent(/@pets\.seen\.4/);
  expect(screen.getByTestId('friend-info-pets.seen.4')).toHaveTextContent(/\+4/);
  // another friend: its popover instead
  await fireEvent(screen.getByTestId('friend-viral.seen.x2'), 'accessibilityTap');
  expect(screen.queryByTestId('friend-info-pets.seen.4')).toBeNull();
  expect(screen.getByTestId('friend-info-viral.seen.x2')).toHaveTextContent(/×2/);
  await fireEvent(screen.getByTestId('friend-viral.seen.x2'), 'accessibilityTap');
  expect(screen.queryByTestId('friend-info-viral.seen.x2')).toBeNull();
  await fireEvent(screen.getByTestId('friend-pets.seen.4'), 'accessibilityTap');
  await act(async () => void jest.advanceTimersByTime(5100));
  expect(screen.queryByTestId('friend-info-pets.seen.4')).toBeNull();
});

it('dragging: one slot per avatar width, clamped to the bar; the others make room', () => {
  expect(dragTarget(0, 0, 4)).toBe(0);
  expect(dragTarget(0, 30, 4)).toBe(1); // past half a slot
  expect(dragTarget(0, 20, 4)).toBe(0);
  expect(dragTarget(1, 200, 4)).toBe(3);
  expect(dragTarget(2, -500, 4)).toBe(0);
  expect(moved(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
  expect(moved(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
});

it('a friend firing bumps its pulse (the avatar bounces and glows)', async () => {
  await render(<FriendsBar friends={['pets.seen.4']} />);
  const before = useFriendPulse.getState().count['pets.seen.4'] ?? 0;
  await act(async () => useFriendPulse.getState().fire('pets.seen.4'));
  expect(useFriendPulse.getState().count['pets.seen.4']).toBe(before + 1);
  expect(screen.getByTestId('friend-glow-0')).toBeTruthy();
});
