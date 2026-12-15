/** An open pack in the shop (in place of the grid): its cards are used through `packUse` (the screen's USE zone). */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { packUse, ShopPack } from '../ShopPack';
import { describeChoice, OpenPack, PACK_MAP } from '../../game/shop';
import { useDrag } from '../../state/drag';
import { makeSave } from '../../../test/fixtures';

jest.useFakeTimers();
beforeEach(() => useDrag.setState({ drag: null, at: null, hover: null, zones: {} }));

function setup(keys: string[], packId = 'category') {
  const s0 = makeSave({ day: 2 });
  const open: OpenPack = { id: 'p1', pack: PACK_MAP[packId], choices: keys.map((k) => describeChoice(PACK_MAP[packId].kind, k, s0)), picksLeft: 1, taken: [] };
  const save = { ...s0, openPack: open };
  const fns = { onPick: jest.fn(), onSkip: jest.fn() };
  return { save, open, fns };
}

it('tap a card: a popover with what it does and how to use it', async () => {
  const { save, open, fns } = setup(['pets:see', 'food:like']);
  await render(<ShopPack open={open} save={save} {...fns} />);
  await fireEvent(screen.getByTestId('shop-card-pets:see'), 'accessibilityTap');
  await act(async () => jest.advanceTimersByTime(100));
  expect(screen.getByTestId('detail-card-pets:see')).toBeTruthy();
  expect(screen.getByTestId('drag-hint')).toHaveTextContent(/drag it up onto USE/i);
  await fireEvent.press(screen.getByTestId('pack-detail-close'));
  expect(screen.queryByTestId('detail-card-pets:see')).toBeNull();
});

it('a Boost card: used up through packUse (the screen\'s USE over your profile); Skip skips', async () => {
  const { save, open, fns } = setup(['pets:see']);
  await render(<ShopPack open={open} save={save} {...fns} />);
  const card = { kind: 'card' as const, key: 'pets:see', choiceKind: 'category' };
  expect(packUse.why(card)).toBeNull();
  await act(async () => packUse.drop(card));
  expect(fns.onPick).not.toHaveBeenCalled(); // it's used up first
  expect(screen.getByTestId('consuming-pets:see')).toBeTruthy();
  await act(async () => jest.advanceTimersByTime(1600));
  expect(fns.onPick).toHaveBeenCalledWith(expect.objectContaining({ key: 'pets:see' }));
  await fireEvent.press(screen.getByTestId('pack-skip'));
  expect(fns.onSkip).toHaveBeenCalled();
});

it('no pack open: USE says so', () => {
  expect(packUse.why({ kind: 'card', key: 'pets:see', choiceKind: 'category' })).toBe('No pack open');
});
