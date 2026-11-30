/** Pack layout 2: floating cards in a ring. Tap selects (up to the picks left), Confirm takes them, Skip leaves. */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { PackFloating, ringSlots } from '../../components/PackFloating';
import { describeChoice, OpenPack, PACK_MAP } from '../../game/shop';
import { makeSave } from '../../../test/fixtures';
import { useRunStore } from '../../state/runStore';

const save = makeSave();
beforeEach(() => {
  jest.useFakeTimers();
  useRunStore.setState({ save });
});
afterEach(() => jest.useRealTimers());

const pack = (keys: string[], picks: number): OpenPack => ({
  id: 'p1',
  // (no item packs in the game now: the night prize packs still show item cards)
  pack: { id: 'test-items', name: 'Item test pack', icon: '🎒', kind: 'items' as const, size: 5, picks: 2, baseCost: 0, weight: 0 },
  choices: keys.map((k) => describeChoice('items', k, save)),
  picksLeft: picks,
  taken: [],
});

it('places 3 / 4 / 5 cards as a triangle, a square and a pentagon around the centre', () => {
  const tri = ringSlots(3, 0, 0, 10);
  expect(Math.round(tri[0].y)).toBe(-10); // point up
  const sq = ringSlots(4, 0, 0, 10);
  expect(new Set(sq.map((p) => Math.round(p.y))).size).toBe(2); // two rows: an upright square
  expect(ringSlots(5, 0, 0, 10)).toHaveLength(5);
});

it('tap selects (the oldest drops out past the limit), Confirm takes the selected cards', async () => {
  const onPick = jest.fn();
  await render(<PackFloating open={pack(['charger', 'espresso', 'powerbank', 'likebundle', 'likecoupon'], 2)} save={save} installed={[]} slots={5} onPick={onPick} onDone={() => {}} />);
  const cards = ['charger', 'espresso', 'powerbank', 'likebundle', 'likecoupon'].map((k) => screen.getByTestId(`float-${k}`));
  expect(cards).toHaveLength(5);
  const tap = (i: number) => fireEvent(cards[i], 'accessibilityAction', { nativeEvent: { actionName: 'activate' } });
  await fireEvent.press(screen.getByTestId('pack-confirm')); // nothing selected: nothing taken
  expect(onPick).not.toHaveBeenCalled();
  await tap(0);
  await tap(1);
  await tap(2); // a third: the first drops out (Pick 2)
  expect(screen.queryByTestId('float-selected-charger')).toBeNull();
  expect(screen.getByTestId('float-selected-espresso')).toBeTruthy();
  await tap(1); // tap again: unselect
  expect(screen.queryByTestId('float-selected-espresso')).toBeNull();
  await fireEvent.press(screen.getByTestId('pack-confirm'));
  // the card is used first (an animation), then taken
  await act(async () => jest.advanceTimersByTime(100));
  expect(screen.getByTestId('used-powerbank')).toBeTruthy();
  await act(async () => jest.advanceTimersByTime(5000));
  expect(onPick.mock.calls.map((c) => c[0].key)).toEqual(['powerbank']);
  expect(screen.queryByTestId('pack-using')).toBeNull();
});

it('friend suggestions float too: name, avatar, effect; Confirm takes the friend', async () => {
  const onPick = jest.fn();
  const fp: OpenPack = { id: 'f1', pack: Object.values(PACK_MAP).find((p) => p.kind === 'friends')!, choices: ['fitness-like', 'food-like', 'pets-see'].map((k) => describeChoice('friends', k, save)), picksLeft: 1, taken: [] };
  await render(<PackFloating open={fp} save={save} installed={[]} slots={5} onPick={onPick} onDone={() => {}} />);
  await fireEvent(screen.getByTestId('float-food-like'), 'accessibilityAction', { nativeEvent: { actionName: 'activate' } });
  await fireEvent.press(screen.getByTestId('pack-confirm'));
  await act(async () => jest.advanceTimersByTime(100));
  await act(async () => jest.advanceTimersByTime(5000));
  expect(onPick.mock.calls.map((c) => c[0].key)).toEqual(['food-like']);
});
it('Skip leaves the pack', async () => {
  const onDone = jest.fn();
  await render(<PackFloating open={pack(['charger', 'espresso', 'powerbank'], 1)} save={save} installed={[]} slots={5} onPick={() => {}} onDone={onDone} />);
  await fireEvent.press(screen.getByTestId('pack-skip'));
  expect(onDone).toHaveBeenCalled();
});

