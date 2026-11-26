/** The friends / items bar: drop zones open while you drag and always close when the drag ends. */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { FriendsItemsBar } from '../FriendsItemsBar';

// FriendsBar's gestures can't be driven in jest: capture its props and call its callbacks like it would
let barProps: { onDrag: (id: string | null, x: number, y: number) => void; onDrop: (id: string, x: number, y: number) => boolean };
jest.mock('../FriendsBar', () => ({
  FriendsBar: (p: typeof barProps) => {
    barProps = p;
    return null;
  },
}));

const setup = async (o: { onSellFriend?: jest.Mock } = {}) => {
  const onSellFriend = o.onSellFriend ?? jest.fn();
  await render(
    <FriendsItemsBar
      friends={['pets-see', 'plug']}
      slots={6}
      items={[]}
      itemSlots={3}
      onReorder={jest.fn()}
      onUseItem={jest.fn()}
      onSellItem={jest.fn()}
      onSellFriend={onSellFriend}
      itemValue={() => 1}
      friendValue={() => 2}
    />,
  );
  // FriendsBar reports where the dragged avatar is (bar coordinates) and when the drag ends
  await fireEvent(screen.getByTestId('friends-items-bar'), 'layout', { nativeEvent: { layout: { width: 360, height: 56 } } });
  // always the latest props (each render passes new callbacks)
  return { bar: { get props() { return barProps; } }, onSellFriend };
};

describe('dragging a friend', () => {
  it('shows SELL while dragging and closes it when the friend is dropped back in the bar', async () => {
    const { bar, onSellFriend } = await setup();
    await act(async () => bar.props.onDrag('plug', 80, 4)); // along the bar (reordering)
    expect(screen.getByTestId('zone-sell')).toBeTruthy();
    // FriendsBar ends every drag with onDrag(null); dropped inside the bar there's no onDrop
    await act(async () => bar.props.onDrag(null, 0, 0));
    expect(screen.queryByTestId('drop-zones')).toBeNull();
    expect(onSellFriend).not.toHaveBeenCalled();
  });

  it('dropped on SELL: sold, and the zones close', async () => {
    const { bar, onSellFriend } = await setup();
    await act(async () => bar.props.onDrag('plug', 80, 120));
    await act(async () => {
      bar.props.onDrag(null, 0, 0);
      bar.props.onDrop('plug', 80, 120);
    });
    expect(onSellFriend).toHaveBeenCalledWith('plug');
    expect(screen.queryByTestId('drop-zones')).toBeNull();
  });
});
