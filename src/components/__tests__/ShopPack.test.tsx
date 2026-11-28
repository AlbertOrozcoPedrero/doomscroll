/** An open pack in the shop (in place of the grid): posts to select; tarot cards and bag feed items used through `packUse` (the screen's USE zones). */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { packUse, ShopPack } from '../ShopPack';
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

it('an Edit pack shows 8 posts; tapped posts only rise (no ring, no preview); a tarot card: USE says what it needs, then it\'s used up', async () => {
  const { save, open, fns, hand } = setup(['glowup', 'filter-flash']);
  await render(<ShopPack open={open} save={save} {...fns} />);
  expect(screen.getAllByTestId(/^pack-post-[a-z]+-\d+$/)).toHaveLength(8);
  await fireEvent.press(screen.getByTestId(`pack-post-${hand[0]}`));
  await fireEvent.press(screen.getByTestId(`pack-post-${hand[1]}`));
  expect(screen.getByTestId(`pack-post-${hand[0]}-on`)).toBeTruthy();
  const flash = { kind: 'card' as const, key: 'filter-flash', choiceKind: 'items' };
  expect(packUse.why(flash)).toBe('Only 1 post');
  // (the posts don't show what they'd become)
  expect(screen.queryByTestId(`pack-post-${hand[0]}-seal-relatable`)).toBeNull();
  await fireEvent.press(screen.getByTestId(`pack-post-${hand[1]}`));
  expect(packUse.why(flash)).toBeNull();
  await act(async () => packUse.drop(flash));
  expect(fns.onUseTarot).not.toHaveBeenCalled(); // it's used up first (the posts shine)
  expect(screen.getByTestId('consuming-filter-flash')).toBeTruthy();
  await act(async () => jest.advanceTimersByTime(1600));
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
  expect(screen.getByTestId('drag-hint')).toHaveTextContent(/drag it onto your bar to use it/);
  await fireEvent.press(screen.getByTestId('pack-detail-close'));
  await fireEvent(screen.getByTestId(`pack-post-${hand[0]}`), 'longPress');
  await act(async () => jest.advanceTimersByTime(100));
  expect(screen.getByTestId(`post-info-${hand[0]}`)).toHaveTextContent(/Rare|Sharpen/);
  expect(screen.getByTestId(`post-info-values-${hand[0]}`)).toHaveTextContent(/\d+–\d+/);
});

it('a feed item from your bag can be used on the selected posts too (USE says what it needs)', async () => {
  const { save, open, fns, hand } = setup(['glowup'], 'edits', ['espresso', 'filter-sharpen']);
  await render(<ShopPack open={open} save={save} {...fns} />);
  const sharpen = { kind: 'item' as const, index: 1, key: 'filter-sharpen' };
  expect(packUse.why(sharpen)).toMatch(/^Select/);
  await fireEvent.press(screen.getByTestId(`pack-post-${hand[2]}`));
  expect(packUse.why(sharpen)).toBeNull();
  await act(async () => packUse.drop(sharpen));
  await act(async () => jest.advanceTimersByTime(1600));
  expect(fns.onUseBagItem).toHaveBeenCalledWith(1, [hand[2]]);
});

it('a Boost card: used up through packUse (the screen\'s USE over your bar); Skip skips', async () => {
  const { save, open, fns } = setup(['pets:see'], 'category');
  await render(<ShopPack open={open} save={save} {...fns} />);
  expect(screen.queryByTestId('pack-hand')).toBeNull();
  const card = { kind: 'card' as const, key: 'pets:see', choiceKind: 'category' };
  expect(packUse.why(card)).toBeNull();
  await act(async () => packUse.drop(card));
  await act(async () => jest.advanceTimersByTime(1600));
  expect(fns.onPick).toHaveBeenCalledWith(expect.objectContaining({ key: 'pets:see' }));
  await fireEvent.press(screen.getByTestId('pack-skip'));
  expect(fns.onSkip).toHaveBeenCalled();
});
