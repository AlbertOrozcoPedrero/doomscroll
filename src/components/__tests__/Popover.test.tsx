/** Popovers in a layer: no blocking backdrop; any touch outside closes the open one and still reaches its target. */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Anchor, Popover, PopoverLayer } from '../Popover';
import { useDrag } from '../../state/drag';

jest.useFakeTimers();
const A: Anchor = { x: 10, y: 10, w: 50, h: 50 };
const B: Anchor = { x: 200, y: 10, w: 50, h: 50 };
const touch = (x: number, y: number) => ({ nativeEvent: { pageX: x, pageY: y } });

function Two() {
  const [open, setOpen] = useState<'a' | 'b' | null>(null);
  return (
    <PopoverLayer>
      <View testID="layer-child">
        <Pressable testID="item-a" onPress={() => setOpen((o) => (o === 'a' ? null : 'a'))} />
        <Pressable testID="item-b" onPress={() => setOpen('b')} />
      </View>
      <Popover anchor={open === 'a' ? A : null} onClose={() => setOpen(null)} testID="pop-a">
        <Text>A</Text>
      </Popover>
      <Popover anchor={open === 'b' ? B : null} onClose={() => setOpen(null)} testID="pop-b">
        <Text>B</Text>
      </Popover>
    </PopoverLayer>
  );
}

/** the layer sees every touch first (and never takes it) */
async function touchAt(x: number, y: number) {
  const layer = screen.getByTestId('layer-child').parent!;
  let took: unknown;
  await act(async () => {
    took = layer.props.onStartShouldSetResponderCapture(touch(x, y));
  });
  expect(took).toBe(false);
}

beforeEach(() => useDrag.setState({ drag: null, at: null, hover: null, zones: {} }));

it('draws in the layer, with no backdrop to tap through', async () => {
  await render(<Two />);
  await fireEvent.press(screen.getByTestId('item-a'));
  expect(screen.getByTestId('pop-a')).toBeTruthy();
  expect(screen.queryByTestId('pop-a-close')).toBeNull();
});

it('a touch on another item closes the open one, and that item opens its own in the same tap', async () => {
  await render(<Two />);
  await fireEvent.press(screen.getByTestId('item-a'));
  await touchAt(B.x + 5, B.y + 5);
  expect(screen.queryByTestId('pop-a')).toBeNull();
  await fireEvent.press(screen.getByTestId('item-b'));
  expect(screen.getByTestId('pop-b')).toBeTruthy();
});

it('a touch on what it points at is left to that thing (tap again closes it); a touch inside it keeps it', async () => {
  await render(<Two />);
  await fireEvent.press(screen.getByTestId('item-a'));
  await touchAt(A.x + 5, A.y + 5);
  expect(screen.getByTestId('pop-a')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('item-a'));
  expect(screen.queryByTestId('pop-a')).toBeNull();
});

it('picking something up closes it', async () => {
  await render(<Two />);
  await fireEvent.press(screen.getByTestId('item-a'));
  await act(async () => useDrag.getState().start({ kind: 'pack', id: 'p1' }, 300, 300));
  expect(screen.queryByTestId('pop-a')).toBeNull();
});

it('with no layer (a component on its own) it falls back to a Modal you tap to close', async () => {
  const onClose = jest.fn();
  await render(
    <Popover anchor={A} onClose={onClose} testID="solo">
      <Text>solo</Text>
    </Popover>,
  );
  await fireEvent.press(screen.getByTestId('solo-close'));
  expect(onClose).toHaveBeenCalled();
});

it('one at a time: opening one from another place closes the one that was open (its onClose runs)', async () => {
  const closeA = jest.fn();
  function Apart() {
    const [a, setA] = useState(false);
    const [b, setB] = useState(false);
    return (
      <PopoverLayer>
        <View testID="layer-child">
          <Pressable testID="item-a" onPress={() => setA(true)} />
          <Pressable testID="item-b" onPress={() => setB(true)} />
        </View>
        <Popover anchor={a ? A : null} onClose={() => (closeA(), setA(false))} testID="pop-a">
          <Text>A</Text>
        </Popover>
        <Popover anchor={b ? B : null} onClose={() => setB(false)} testID="pop-b">
          <Text>B</Text>
        </Popover>
      </PopoverLayer>
    );
  }
  await render(<Apart />);
  await fireEvent.press(screen.getByTestId('item-a'));
  // (no touch through the layer: opened some other way)
  await fireEvent.press(screen.getByTestId('item-b'));
  expect(closeA).toHaveBeenCalled();
  expect(screen.queryByTestId('pop-a')).toBeNull();
  expect(screen.getByTestId('pop-b')).toBeTruthy();
});
