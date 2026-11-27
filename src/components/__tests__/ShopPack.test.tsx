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

/** drop the thing in hand on the middle (jest can't measure: USE's rect is set by hand) */
async function dropOnUse() {
  await act(async () => {
    useDrag.getState().setRect('pack-use', { x: 0, y: 0, w: 300, h: 80 });
    useDrag.getState().move(-999, -999);
    useDrag.getState().move(150, 40);
  });
  await act(async () => void useDrag.getState().end());
}

it('an Edit pack shows 6 posts; tapped posts only rise (no ring, no preview); drag a tarot card onto USE: it says what it needs', async () => {
  const { save, open, fns, hand } = setup(['glowup', 'filter-flash']);
  await render(<ShopPack open={open} save={save} {...fns} />);
  expect(screen.getAllByTestId(/^pack-post-[a-z]+-\d+$/)).toHaveLength(6);
  expect(screen.queryByTestId('zone-pack-use')).toBeNull(); // nothing held: no USE, no tap-to-use
  await fireEvent.press(screen.getByTestId(`pack-post-${hand[0]}`));
  await fireEvent.press(screen.getByTestId(`pack-post-${hand[1]}`));
  expect(screen.getByTestId(`pack-post-${hand[0]}-on`)).toBeTruthy();
  await act(async () => useDrag.getState().start({ kind: 'card', key: 'filter-flash', choiceKind: 'items' }, 10, 10));
  expect(screen.getByTestId('pack-use-hint')).toHaveTextContent('Only 1 post');
  // (the posts don't show what they'd become)
  expect(screen.queryByTestId(`pack-post-${hand[0]}-seal-relatable`)).toBeNull();
  await dropOnUse();
  expect(fns.onUseTarot).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByTestId(`pack-post-${hand[1]}`));
  await act(async () => useDrag.getState().start({ kind: 'card', key: 'filter-flash', choiceKind: 'items' }, 10, 10));
  expect(screen.getByTestId('pack-use-hint')).toHaveTextContent('Drop it here');
  await dropOnUse();
  expect(fns.onUseTarot).not.toHaveBeenCalled(); // the posts shine first
  await act(async () => jest.advanceTimersByTime(1000));
  expect(fns.onUseTarot).toHaveBeenCalledWith(expect.objectContaining({ key: 'filter-flash' }), [hand[0]]);
  expect(fns.onPick).not.toHaveBeenCalled();
});

it('tap a card: a popover with what it does; long-press a post: what it is and what it gives', async () => {
  const { save: s0, open, fns, hand } = setup(['glowup']);
  const save = { ...s0, deck: s0.deck.map((c) => (c.id === hand[0] ? { ...c, rarity: 'rare' as const, filter: 'sharpen' as const } : c)) };
  await render(<ShopPack open={open} save={save} {...fns} />);
  await fireEvent(screen.getByTestId('shop-card-glowup'), 'accessibilityTap');
  await act(async () => jest.advanceTimersByTime(100));
  expect(screen.getByTestId('detail-card-glowup')).toBeTruthy();
  expect(screen.getByTestId('drag-hint')).toHaveTextContent(/drag it into the middle/);
  await fireEvent.press(screen.getByTestId('pack-detail-close'));
  await fireEvent(screen.getByTestId(`pack-post-${hand[0]}`), 'longPress');
  await act(async () => jest.advanceTimersByTime(100));
  expect(screen.getByTestId(`post-info-${hand[0]}`)).toHaveTextContent(/Rare|Sharpen/);
  expect(screen.getByTestId(`post-info-values-${hand[0]}`)).toHaveTextContent(/\d+–\d+/);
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
