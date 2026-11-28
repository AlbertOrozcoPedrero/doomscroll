/** The friends / items bar: every drag is told to the screen, whose drop zones take it. */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { FriendsItemsBar } from '../FriendsItemsBar';

// FriendsBar's gestures can't be driven in jest: capture its props and call its callbacks like it would
let barProps: { onDrag: (id: string | null, x: number, y: number, pageX?: number, pageY?: number) => void; onDrop: (id: string, x: number, y: number) => boolean };
jest.mock('../FriendsBar', () => ({
  FriendsBar: (p: typeof barProps) => {
    barProps = p;
    return null;
  },
}));

describe('the screen places the drop zones (state/drag.ts)', () => {
  const { useDrag } = jest.requireActual('../../state/drag');
  beforeEach(() => useDrag.setState({ drag: null, at: null, hover: null, zones: {} }));

  it('tells the screen what you drag and where; its zone gets the drop; no zones under the bar', async () => {
    const onDrop = jest.fn();
    useDrag.getState().register('shop-sell', { shows: () => true, why: () => null, onDrop });
    useDrag.getState().setRect('shop-sell', { x: 0, y: 0, w: 300, h: 60 });

    useDrag.getState().move(-999, -999); // (the finger comes from outside the zone: it's armed)
    await render(
      <FriendsItemsBar friends={['plug']} slots={6} items={[]} itemSlots={3} onReorder={jest.fn()} />,
    );
    await act(async () => barProps.onDrag('plug', 80, 2, 120, 200)); // (picked up in the bar)
    await act(async () => barProps.onDrag('plug', 80, -90, 120, 30));
    expect(useDrag.getState().drag).toEqual({ kind: 'friend', id: 'plug' });
    expect(useDrag.getState().hover).toBe('shop-sell');
    expect(screen.queryByTestId('drop-zones')).toBeNull();
    await act(async () => {
      barProps.onDrop('plug', 80, -90);
      barProps.onDrag(null, 0, 0);
    });
    expect(onDrop).toHaveBeenCalledWith({ kind: 'friend', id: 'plug' });
    expect(useDrag.getState().drag).toBeNull();
  });

  it('dropped back in the bar: the drag ends, nothing dropped', async () => {
    await render(
      <FriendsItemsBar friends={['plug']} slots={6} items={[]} itemSlots={3} onReorder={jest.fn()} />,
    );
    await act(async () => barProps.onDrag('plug', 80, 2, 120, 200));
    await act(async () => barProps.onDrag(null, 0, 0));
    expect(useDrag.getState().drag).toBeNull();
  });
});
