/** Pack layout 2: floating cards in a ring. Tap selects (up to the picks left), Confirm takes them, Skip leaves. */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { PackFloating, ringSlots } from '../../components/PackFloating';
import { describeChoice, OpenPack, PACK_MAP } from '../../game/shop';
import { makeSave } from '../../../test/fixtures';
import { useRunStore } from '../../state/runStore';

const save = makeSave();
beforeEach(() => useRunStore.setState({ save }));

const pack = (keys: string[], picks: number): OpenPack => ({
  id: 'p1',
  pack: Object.values(PACK_MAP).find((p) => p.kind === 'items')!,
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
  expect(onPick.mock.calls.map((c) => c[0].key)).toEqual(['powerbank']);
});
it('Skip leaves the pack', async () => {
  const onDone = jest.fn();
  await render(<PackFloating open={pack(['charger', 'espresso', 'powerbank'], 1)} save={save} installed={[]} slots={5} onPick={() => {}} onDone={onDone} />);
  await fireEvent.press(screen.getByTestId('pack-skip'));
  expect(onDone).toHaveBeenCalled();
});
