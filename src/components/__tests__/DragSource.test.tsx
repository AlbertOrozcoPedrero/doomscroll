/** Picking something up from a scrolling grid: a tap is a tap, a quick swipe scrolls, a hold picks it up. */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { DragSource, HOLD_MS } from '../DragSource';
import { useDrag } from '../../state/drag';

jest.useFakeTimers();
const ev = (x: number, y: number) => ({ nativeEvent: { pageX: x, pageY: y } });
beforeEach(() => useDrag.setState({ drag: null, at: null, hover: null, zones: {} }));

async function setup() {
  const onTap = jest.fn();
  const onHeld = jest.fn();
  await render(
    <DragSource payload={() => ({ kind: 'pack', id: 'p1' })} onTap={onTap} onHeld={onHeld} testID="src">
      <Text>pack</Text>
    </DragSource>,
  );
  return { el: screen.getByTestId('src'), onTap, onHeld };
}

it('a tap (no hold, no move) is a tap', async () => {
  const { el, onTap } = await setup();
  await fireEvent(el, 'responderGrant', ev(50, 50));
  await fireEvent(el, 'responderRelease', ev(50, 50));
  await act(async () => jest.advanceTimersByTime(100)); // (it measures where it is, for a popover)
  expect(onTap).toHaveBeenCalled();
  expect(useDrag.getState().drag).toBeNull();
});

it('moving right away is a scroll: no tap, nothing picked up', async () => {
  const { el, onTap } = await setup();
  await fireEvent(el, 'responderGrant', ev(50, 50));
  await fireEvent(el, 'responderMove', ev(50, 20));
  await act(async () => jest.advanceTimersByTime(HOLD_MS + 50));
  await fireEvent(el, 'responderRelease', ev(50, 20));
  expect(onTap).not.toHaveBeenCalled();
  expect(useDrag.getState().drag).toBeNull();
});

it('a hold picks it up: the drag follows the finger; letting go drops it (the grid can scroll again)', async () => {
  const { el, onTap, onHeld } = await setup();
  const onDrop = jest.fn();
  useDrag.getState().register('buy', { shows: () => true, why: () => null, onDrop });
  useDrag.getState().setRect('buy', { x: 0, y: 0, w: 100, h: 40 });

  useDrag.getState().move(-999, -999); // (the finger comes from outside the zone: it's armed)
  await fireEvent(el, 'responderGrant', ev(50, 300));
  await act(async () => jest.advanceTimersByTime(HOLD_MS + 10));
  expect(useDrag.getState().drag).toEqual({ kind: 'pack', id: 'p1' });
  expect(onHeld).toHaveBeenLastCalledWith(true);
  await fireEvent(el, 'responderMove', ev(50, 20));
  expect(useDrag.getState().hover).toBe('buy');
  await fireEvent(el, 'responderRelease', ev(50, 20));
  expect(onDrop).toHaveBeenCalledWith({ kind: 'pack', id: 'p1' });
  expect(onHeld).toHaveBeenLastCalledWith(false);
  expect(onTap).not.toHaveBeenCalled();
});
