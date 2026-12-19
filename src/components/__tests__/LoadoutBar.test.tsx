/** Your bar (shop and night): friends then objects in one line; tap for what it does, drag to sort, drag down to sell. */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { dragTarget, isSellDrop, LoadoutBar, MAX_FRIENDS, moved } from '../LoadoutBar';
import { useFriendPulse } from '../../state/friendPulse';
import { dragBy as drag } from '../../../test/gestures';

jest.useFakeTimers();
/** a tooltip opens once its item is measured */
const measured = () => act(async () => void jest.advanceTimersByTime(100));

it('friends, then objects, in one line: then each group\'s dashed empty slots', async () => {
  await render(<LoadoutBar friends={['viral.seen.x2', 'pets.seen.4', 'gone.seen.1']} objects={['make.viral', 'make.gone']} />);
  expect(MAX_FRIENDS).toBe(6);
  expect(screen.getByTestId('friend-viral.seen.x2')).toHaveTextContent('🌋');
  expect(screen.getByLabelText('@pets.seen.4')).toBeTruthy();
  expect(screen.queryByTestId('friend-gone.seen.1')).toBeNull();
  expect(screen.getAllByTestId(/^friend-slot-\d$/)).toHaveLength(4);
  expect(screen.getByTestId('object-0')).toHaveTextContent('💥');
  expect(screen.getAllByTestId(/^object-slot-\d$/)).toHaveLength(1);
});

it('tap one: its name and what it does (no rarity); tap again, or wait, to close', async () => {
  await render(<LoadoutBar friends={['pets.seen.4', 'viral.seen.x2']} objects={['make.viral']} />);
  await fireEvent(screen.getByTestId('friend-pets.seen.4'), 'accessibilityTap');
  await measured();
  expect(screen.getByTestId('friend-info-pets.seen.4')).toHaveTextContent(/@pets\.seen\.4/);
  expect(screen.getByTestId('friend-info-pets.seen.4')).toHaveTextContent(/\+4/);
  expect(screen.getByTestId('friend-info-pets.seen.4')).not.toHaveTextContent(/Common|Uncommon|Rare|Unfollow/);
  // another one: its tooltip instead (an object too)
  await fireEvent(screen.getByTestId('object-0'), 'accessibilityTap');
  await measured();
  expect(screen.queryByTestId('friend-info-pets.seen.4')).toBeNull();
  expect(screen.getByTestId('object-info-make.viral')).toHaveTextContent(/Viral/);
  // in the shop, no Use
  expect(screen.queryByTestId('use-object-0')).toBeNull();
  await fireEvent(screen.getByTestId('object-0'), 'accessibilityTap');
  await measured();
  expect(screen.queryByTestId('object-info-make.viral')).toBeNull();
  await fireEvent(screen.getByTestId('friend-viral.seen.x2'), 'accessibilityTap');
  await measured();
  await act(async () => void jest.advanceTimersByTime(6100));
  expect(screen.queryByTestId('friend-info-viral.seen.x2')).toBeNull();
});

it('at night an object\'s tooltip has Use (it hands its index back), or why it can\'t be used', async () => {
  const onUse = jest.fn();
  await render(<LoadoutBar objects={['make.duet', 'make.viral']} objectWhy={(id) => (id === 'make.duet' ? 'Not on this post' : null)} onUseObject={onUse} />);
  await fireEvent(screen.getByTestId('object-1'), 'accessibilityTap');
  await measured();
  await fireEvent.press(screen.getByTestId('use-object-1'));
  expect(onUse).toHaveBeenCalledWith(1);
  expect(screen.queryByTestId('object-info-make.viral')).toBeNull();
  await fireEvent(screen.getByTestId('object-0'), 'accessibilityTap');
  await measured();
  expect(screen.getByTestId('object-why')).toHaveTextContent('Not on this post');
  expect(screen.queryByTestId('use-object-0')).toBeNull();
});

it('dragging: one slot per item, clamped to its group; down past the bar is a sell', () => {
  expect(dragTarget(0, 0, 4)).toBe(0);
  expect(dragTarget(0, 30, 4)).toBe(1); // past half a slot
  expect(dragTarget(0, 20, 4)).toBe(0);
  expect(dragTarget(1, 200, 4)).toBe(3);
  expect(dragTarget(2, -500, 4)).toBe(0);
  expect(moved(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
  expect(isSellDrop(60)).toBe(true);
  expect(isSellDrop(10)).toBe(false);
});

it('drag one sideways: the new order; drag it down: sold (only where selling is allowed)', async () => {
  const onMoveFriend = jest.fn();
  const onMoveObject = jest.fn();
  const onSellObject = jest.fn();
  await render(<LoadoutBar friends={['pets.seen.4', 'viral.seen.x2']} objects={['make.viral', 'make.duet']} onMoveFriend={onMoveFriend} onMoveObject={onMoveObject} onSellObject={onSellObject} />);
  await drag(screen.getByTestId('friend-pets.seen.4'), 60, 0);
  expect(onMoveFriend).toHaveBeenCalledWith(0, 1);
  await drag(screen.getByTestId('object-1'), -60, 0);
  expect(onMoveObject).toHaveBeenCalledWith(1, 0);
  await drag(screen.getByTestId('object-0'), 0, 80);
  expect(onSellObject).toHaveBeenCalledWith(0);
  // friends can't be sold here: dragging one down does nothing
  onMoveFriend.mockClear();
  await drag(screen.getByTestId('friend-pets.seen.4'), 0, 80);
  expect(onMoveFriend).not.toHaveBeenCalled();
});

it('a friend firing bumps its pulse (the avatar bounces and glows)', async () => {
  await render(<LoadoutBar friends={['pets.seen.4']} />);
  const before = useFriendPulse.getState().count['pets.seen.4'] ?? 0;
  await act(async () => useFriendPulse.getState().fire('pets.seen.4'));
  expect(useFriendPulse.getState().count['pets.seen.4']).toBe(before + 1);
  expect(screen.getByTestId('friend-glow-0')).toBeTruthy();
});
