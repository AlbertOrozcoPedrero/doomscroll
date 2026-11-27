/** Drag and drop (state/drag.ts + DropZone): zones show only for what they take, and only take it when they can. */
import { act, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { DragPayload, useDrag } from '../drag';
import { DropZone } from '../../components/DropZone';

const friend: DragPayload = { kind: 'friend', id: 'plug' };
const item: DragPayload = { kind: 'item', index: 0, key: 'espresso' };
beforeEach(() => useDrag.setState({ drag: null, at: null, hover: null, zones: {} }));

describe('the drag store', () => {
  const zone = (o: Partial<Parameters<ReturnType<typeof useDrag.getState>['register']>[1]> = {}) => {
    const onDrop = jest.fn();
    useDrag.getState().register('sell', { shows: () => true, why: () => null, onDrop, ...o });
    useDrag.getState().setRect('sell', { x: 0, y: 0, w: 100, h: 50 });

    useDrag.getState().move(-999, -999); // (the finger comes from outside the zone: it's armed)
    return onDrop;
  };

  it('hovers the zone under the finger; dropping there gives it the thing', () => {
    const onDrop = zone();
    useDrag.getState().start(friend, 200, 200);
    expect(useDrag.getState().hover).toBeNull();
    useDrag.getState().move(50, 20);
    expect(useDrag.getState().hover).toBe('sell');
    expect(useDrag.getState().end()).toBe(true);
    expect(onDrop).toHaveBeenCalledWith(friend);
    expect(useDrag.getState().drag).toBeNull();
  });

  it('a zone right where you picked the thing up doesn\'t take it until the finger has left it once', () => {
    const onDrop = zone();
    useDrag.getState().start(friend, 50, 20);
    expect(useDrag.getState().hover).toBeNull();
    useDrag.getState().move(60, 25);
    expect(useDrag.getState().end()).toBe(false);
    useDrag.getState().start(friend, 50, 20);
    useDrag.getState().move(300, 300);
    useDrag.getState().move(50, 20);
    expect(useDrag.getState().hover).toBe('sell');
    expect(useDrag.getState().end()).toBe(true);
    expect(onDrop).toHaveBeenCalledTimes(1);
  });

  it('let go anywhere else, or on a zone that can\'t take it: nothing happens', () => {
    const onDrop = zone({ why: () => 'Full' });
    useDrag.getState().start(friend, 50, 20);
    expect(useDrag.getState().end()).toBe(false);
    useDrag.getState().start(friend, 300, 300);
    expect(useDrag.getState().end()).toBe(false);
    expect(onDrop).not.toHaveBeenCalled();
  });

  it('a zone that doesn\'t show for this drag is not there', () => {
    const onDrop = zone({ shows: (d) => d.kind === 'item' });
    useDrag.getState().start(friend, 50, 20);
    expect(useDrag.getState().hover).toBeNull();
    expect(useDrag.getState().end()).toBe(false);
    useDrag.getState().start(item, 300, 300);
    useDrag.getState().move(50, 20);
    expect(useDrag.getState().end()).toBe(true);
    expect(onDrop).toHaveBeenCalledWith(item);
  });
});

describe('<DropZone>', () => {
  it('shows only while you hold something it takes, with why it can\'t take it', async () => {
    await render(
      <DropZone id="buy" shows={(d) => d.kind === 'item'} why={() => 'Not enough clout'} onDrop={jest.fn()}>
        {({ why }) => <Text>{why ?? 'BUY'}</Text>}
      </DropZone>,
    );
    expect(screen.queryByTestId('zone-buy')).toBeNull();
    await act(async () => useDrag.getState().start(friend, 0, 0));
    expect(screen.queryByTestId('zone-buy')).toBeNull();
    await act(async () => useDrag.getState().start(item, 0, 0));
    expect(screen.getByText('Not enough clout')).toBeTruthy();
    await act(async () => useDrag.getState().cancel());
    expect(screen.queryByTestId('zone-buy')).toBeNull();
  });
});
