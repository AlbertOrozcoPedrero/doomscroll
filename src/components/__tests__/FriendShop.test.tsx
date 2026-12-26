/** What you buy is hidden in your bar before it's there: shown first, it would flash before it flies in (seen on a phone). */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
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

describe('pulling the shop down', () => {
  /** a finger on the shop: down at 0, then to each of these heights */
  const finger = (pageY: number, before: number, t: number) => ({
    nativeEvent: { touches: [{}], pageX: 0, pageY },
    touchHistory: {
      numberActiveTouches: 1, indexOfSingleActiveTouch: 0, mostRecentTimeStamp: t,
      touchBank: [{ touchActive: true, startPageX: 0, startPageY: 0, startTimeStamp: 1, currentPageX: 0, currentPageY: pageY, currentTimeStamp: t, previousPageX: 0, previousPageY: before, previousTimeStamp: t - 1 }],
    },
  });
  const pull = async (ys: number[]) => {
    // (its handlers by hand: fireEvent only sends touches to what takes them from the start, and a pull takes them on its way)
    const send = (what: string, e: object) => act(async () => screen.getByTestId('shop-pull').props[what](e));
    await send('onResponderGrant', finger(0, 0, 1));
    let before = 0;
    let t = 2;
    for (const y of ys) {
      await send('onResponderMove', finger(y, before, t++));
      before = y;
    }
    await send('onResponderRelease', finger(before, before, t));
  };
  const setup = async (clout: number) => {
    const felt = jest.spyOn(Haptics, 'impactAsync').mockResolvedValue();
    const onNewSet = jest.fn();
    await render(<FriendShop save={{ ...save(), clout }} onAdd={none} onSell={none} onNewSet={onNewSet} onBuyObject={none} onNext={none} />);
    felt.mockClear();
    return { felt, onNewSet };
  };

  it('vibrates once as the button turns red, and again when you let go', async () => {
    const { felt, onNewSet } = await setup(99);
    await pull([40, 200, 220]);
    expect(felt.mock.calls).toEqual([['medium'], ['medium']]);
    expect(onNewSet).toHaveBeenCalledTimes(1);
  });

  it('vibrates again when you go back up, and not when you let go there', async () => {
    const { felt, onNewSet } = await setup(99);
    await pull([200, 40, 20]);
    expect(felt.mock.calls).toEqual([['medium'], ['light']]);
    expect(onNewSet).not.toHaveBeenCalled();
  });

  it("doesn't vibrate when you can't pay for it: the button never turns red", async () => {
    const { felt, onNewSet } = await setup(0);
    await pull([200, 40]);
    expect(felt).not.toHaveBeenCalled();
    expect(onNewSet).not.toHaveBeenCalled();
  });
});
