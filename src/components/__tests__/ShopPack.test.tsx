/** An open pack in the shop (in place of the grid): posts to select, tarot cards and bag feed items used in the middle. */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ShopPack } from '../ShopPack';
import { describeChoice, OpenPack, PACK_MAP, packHand } from '../../game/shop';
import { useDrag } from '../../state/drag';
import { makeSave } from '../../../test/fixtures';

jest.useFakeTimers();
beforeEach(() => useDrag.setState({ drag: null, at: null, hover: null, zones: {} }));

function setup(keys: string[], packId = 'edits', items: string[] = []) {
  const s0 = makeSave({ day: 2, items });
  const open: OpenPack = { id: 'p1', pack: PACK_MAP[packId], choices: keys.map((k) => describeChoice(PACK_MAP[packId].kind, k, s0)), picksLeft: 1, taken: [] };
  const save = { ...s0, openPack: open };
  const fns = { onPick: jest.fn(), onUseTarot: jest.fn(), onUseBagItem: jest.fn(), onSkip: jest.fn() };
  return { save, open, fns, hand: packHand(save) };
}

it('an Edit pack shows 6 posts; tap a tarot card: USE in the middle says what it needs; tap posts, USE → used (after the shine)', async () => {
  const { save, open, fns, hand } = setup(['glowup', 'filter-flash']);
  await render(<ShopPack open={open} save={save} {...fns} />);
  expect(screen.getAllByTestId(/^pack-post-[a-z]+-\d+$/)).toHaveLength(6);
  expect(screen.queryByTestId('pack-use')).toBeNull();
  await fireEvent(screen.getByTestId('shop-card-filter-flash'), 'accessibilityAction', { nativeEvent: { actionName: 'activate' } });
  expect(screen.getByTestId('pack-use-hint')).toHaveTextContent('Select a post');
  await fireEvent.press(screen.getByTestId(`pack-post-${hand[0]}`));
  await fireEvent.press(screen.getByTestId(`pack-post-${hand[1]}`));
  expect(screen.getByTestId('pack-use-hint')).toHaveTextContent('Only 1 post');
  await fireEvent.press(screen.getByTestId(`pack-post-${hand[1]}`));
  expect(screen.getByTestId('pack-use-hint')).toHaveTextContent('Tap to use');
  await fireEvent.press(screen.getByTestId('pack-use'));
  expect(fns.onUseTarot).not.toHaveBeenCalled(); // the posts shine first
  await act(async () => jest.advanceTimersByTime(1000));
  expect(fns.onUseTarot).toHaveBeenCalledWith(expect.objectContaining({ key: 'filter-flash' }), [hand[0]]);
  expect(fns.onPick).not.toHaveBeenCalled();
});

it('a feed item from your bag can be dragged onto USE too (it says what it needs)', async () => {
  const { save, open, fns, hand } = setup(['glowup'], 'edits', ['espresso', 'filter-sharpen']);
  await render(<ShopPack open={open} save={save} {...fns} />);
  // not a feed item: USE doesn't show for it
  await act(async () => useDrag.getState().start({ kind: 'item', index: 0, key: 'espresso' }, 10, 10));
  expect(screen.queryByTestId('zone-pack-use')).toBeNull();
  await act(async () => useDrag.getState().cancel());
  await fireEvent.press(screen.getByTestId(`pack-post-${hand[2]}`));
  await act(async () => useDrag.getState().start({ kind: 'item', index: 1, key: 'filter-sharpen' }, 10, 10));
  expect(screen.getByTestId('zone-pack-use')).toHaveTextContent(/Drop it here/);
  await act(async () => {
    useDrag.getState().setRect('pack-use', { x: 0, y: 0, w: 300, h: 80 });

    useDrag.getState().move(-999, -999); // (the finger comes from outside the zone: it's armed)
    useDrag.getState().move(150, 40);
  });
  await act(async () => void useDrag.getState().end());
  await act(async () => jest.advanceTimersByTime(1000));
  expect(fns.onUseBagItem).toHaveBeenCalledWith(1, [hand[2]]);
});

it('a Boost card is used in the middle (no posts needed); Skip skips', async () => {
  const { save, open, fns } = setup(['pets'], 'category');
  await render(<ShopPack open={open} save={save} {...fns} />);
  expect(screen.queryByTestId('pack-hand')).toBeNull();
  await act(async () => useDrag.getState().start({ kind: 'card', key: 'pets', choiceKind: 'category' }, 10, 10));
  expect(screen.getByTestId('zone-pack-use')).toHaveTextContent(/Drop it here/);
  await act(async () => {
    useDrag.getState().setRect('pack-use', { x: 0, y: 0, w: 300, h: 80 });

    useDrag.getState().move(-999, -999); // (the finger comes from outside the zone: it's armed)
    useDrag.getState().move(150, 40);
  });
  await act(async () => void useDrag.getState().end());
  expect(fns.onPick).toHaveBeenCalledWith(expect.objectContaining({ key: 'pets' }));
  await fireEvent.press(screen.getByTestId('pack-skip'));
  expect(fns.onSkip).toHaveBeenCalled();
});
