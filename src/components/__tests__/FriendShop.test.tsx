/** What you buy is hidden in your bar before it's there: shown first, it would flash before it flies in (seen on a phone). */
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { makeSave } from '../../../test/fixtures';
import { ensureShop } from '../../game/shop';
import { useFx } from '../../state/fx';
import { FriendShop } from '../FriendShop';

const none = () => {};
const save = () => {
  const s = ensureShop(makeSave({ day: 2, clout: 99, friends: [], objects: [] }));
  return { ...s, shop: { ...s.shop!, friends: [{ id: 'f', friend: 'viral.like.12', sold: false }], objects: [{ id: 'o', object: 'make.viral', sold: false }] } };
};

afterEach(() => useFx.setState({ on: false, list: [], away: {} }));

it.each([['add-viral.like.12', 'friend-0'], ['buy-make.viral', 'object-0']])('%s: its place is hidden before it is bought', async (button, place) => {
  useFx.setState({ on: true });
  const hidden: boolean[] = [];
  const bought = () => void hidden.push(!!useFx.getState().away[place]);
  await render(<FriendShop save={save()} onAdd={bought} onBuyObject={bought} onSell={none} onNewSet={none} onNext={none} />);
  await fireEvent.press(screen.getByTestId(button));
  await waitFor(() => expect(hidden).toEqual([true]));
});
