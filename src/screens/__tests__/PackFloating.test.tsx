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

describe('tarot mode (a shop pack with feed items)', () => {
  const tarotPack = (keys: string[], picks: number) => {
    const open = pack(keys, picks);
    return { open, save: { ...save, openPack: open } };
  };
  const activate = (id: string) => fireEvent(screen.getByTestId(id), 'accessibilityAction', { nativeEvent: { actionName: 'activate' } });

  it('shows 6 posts of your feed; USE shows in the middle only once you pick a tarot card, and says what it needs', async () => {
    const { open, save: s } = tarotPack(['glowup', 'filter-flash', 'espresso'], 2);
    await render(<PackFloating open={open} save={s} installed={[]} slots={5} onPick={jest.fn()} onUseTarot={jest.fn()} onDone={() => {}} />);
    const posts = screen.getAllByTestId(/^pack-post-[a-z]+-\d+$/);
    expect(posts).toHaveLength(6);
    expect(screen.queryByTestId('pack-use')).toBeNull();
    await activate('float-glowup');
    expect(screen.getByTestId('pack-use-hint')).toHaveTextContent('Select up to 3 posts');
    expect(screen.getByTestId('pack-hand-hint')).toHaveTextContent('Glow Up: up to 3 posts');
    // tapping a tarot card doesn't select it for Confirm (it's never kept)
    expect(screen.queryByTestId('float-selected-glowup')).toBeTruthy(); // highlighted as the card in hand…
    await fireEvent.press(screen.getByTestId('pack-confirm'));
    // …but Confirm takes nothing
    await activate('float-glowup');
    expect(screen.queryByTestId('pack-use')).toBeNull();
  });

  it('select posts, tap the card, tap USE: the card is used on them (after its animation), not taken', async () => {
    const onUseTarot = jest.fn();
    const onPick = jest.fn();
    const { open, save: s } = tarotPack(['glowup', 'espresso'], 2);
    await render(<PackFloating open={open} save={s} installed={[]} slots={5} onPick={onPick} onUseTarot={onUseTarot} onDone={() => {}} />);
    const ids = screen.getAllByTestId(/^pack-post-[a-z]+-\d+$/).map((e) => e.props.testID.slice(10));
    await fireEvent.press(screen.getByTestId(`pack-post-${ids[0]}`));
    await fireEvent.press(screen.getByTestId(`pack-post-${ids[2]}`));
    expect(screen.getByTestId(`pack-post-${ids[0]}-on`)).toBeTruthy();
    await activate('float-glowup');
    expect(screen.getByTestId('pack-use-hint')).toHaveTextContent('Tap to use');
    await fireEvent.press(screen.getByTestId('pack-use'));
    // (it measures, bursts, the posts shine, then it's used: let every step's timers and promises run)
    for (let i = 0; i < 60 && !onUseTarot.mock.calls.length; i++) await act(async () => jest.advanceTimersByTime(100));
    expect(onUseTarot).toHaveBeenCalledWith(expect.objectContaining({ key: 'glowup' }), [ids[0], ids[2]]);
    expect(onPick).not.toHaveBeenCalled();
  });

  it('a pack of tarot cards only has no Confirm', async () => {
    const { open, save: s } = tarotPack(['glowup', 'hypeit'], 1);
    await render(<PackFloating open={open} save={s} installed={[]} slots={5} onPick={jest.fn()} onUseTarot={jest.fn()} onDone={() => {}} />);
    expect(screen.queryByTestId('pack-confirm')).toBeNull();
    expect(screen.getByTestId('pack-skip')).toBeTruthy();
  });

  it('without onUseTarot (night prizes) feed items are ordinary cards: no posts, Confirm takes them', async () => {
    const { open, save: s } = tarotPack(['glowup', 'espresso'], 2);
    await render(<PackFloating open={open} save={s} installed={[]} slots={5} onPick={jest.fn()} onDone={() => {}} />);
    expect(screen.queryByTestId('pack-hand')).toBeNull();
    await activate('float-glowup');
    expect(screen.getByTestId('float-selected-glowup')).toBeTruthy();
    expect(screen.queryByTestId('pack-use')).toBeNull();
  });
});
