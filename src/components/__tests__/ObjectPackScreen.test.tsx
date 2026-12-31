/** An open pack on screen: the kinds of pack, and objects that need no posts. */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { dragBy } from '../../../test/gestures';
import { makeSave } from '../../../test/fixtures';
import { badOf, startingDeck } from '../../game/deck';
import { applyPack } from '../../game/objectPack';
import { ObjectPackKind, SaveData } from '../../game/types';
import { ObjectPackScreen } from '../ObjectPackScreen';
import { faceArt, faceOf } from '../PostFace';

jest.mock('../../state/fx', () => ({ ...jest.requireActual('../../state/fx'), rectOf: () => Promise.resolve({ x: 16, y: 200, w: 718, h: 328 }) }));

const deck = startingDeck(7);
const opened = (kind: ObjectPackKind, objects: string[], posts = deck.slice(0, 6).map((c) => c.id)): SaveData =>
  makeSave({ day: 3, clout: 5, deck, objectPack: { id: 'p1', size: '1of3', kind, objects, posts, used: [], changed: [] } });
const useButton = () => screen.getByTestId('pack-use');

it('an Algorithm pack: your hands and their levels in the posts\' place; picking one is enough to use it', async () => {
  const save = opened('hands', ['level.tripledouble', 'level.triple', 'level.plain'], []);
  const onUse = jest.fn();
  const view = await render(<ObjectPackScreen save={save} onUse={onUse} onClose={jest.fn()} />);
  expect(screen.getByText('Algorithm pack')).toBeTruthy();
  expect(screen.getByTestId('hand-level-full')).toHaveTextContent(/Lvl 1/);
  expect(screen.queryByTestId('pack-use')).toBeNull();
  await fireEvent.press(screen.getByTestId('pack-object-0'));
  expect(useButton()).toBeEnabled();
  await fireEvent.press(useButton());
  expect(onUse).toHaveBeenCalledWith(0, []);
  await view.rerender(<ObjectPackScreen save={applyPack(save, 0, [])} onUse={onUse} onClose={jest.fn()} />);
  expect(screen.getByTestId('hand-level-full')).toHaveTextContent(/Lvl 2/);
  expect(screen.getByTestId('pack-sub')).toHaveTextContent('Triple-Double +1 level');
});

it('a Dark web pack: an object for the whole pack needs no posts; one for posts still does', async () => {
  const save = opened('dark', ['purge.4', 'copy.2', 'mix.one']);
  const onUse = jest.fn();
  await render(<ObjectPackScreen save={save} onUse={onUse} onClose={jest.fn()} />);
  expect(screen.getByText('Dark web pack')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('pack-object-1'));
  expect(useButton()).toBeDisabled();
  await fireEvent.press(screen.getByTestId('pack-object-0'));
  expect(useButton()).toBeEnabled();
  await fireEvent.press(useButton());
  expect(onUse).toHaveBeenCalledWith(0, []);
});

/** the posts are at (16, 200) on screen, three a row, each 234 x 160 (the test screen: 750 wide) */
const over = (col: number, row = 0): [number, number] => [16 + col * 242 + 100 - 100, 200 + row * 168 + 80 - 100];
const good = deck.filter((c) => c.type !== 'ads' && c.rarity === 'common').slice(0, 6).map((c) => c.id);
const ad = deck.find((c) => c.type === 'ads')!.id;
/** picked up (the posts are measured then), taken there and let go */
async function dragOnto(testID: string, at: [number, number]) {
  await dragBy(screen.getByTestId(testID), 0, 20);
  await act(async () => {});
  await dragBy(screen.getByTestId(testID), ...at);
}

const tap = (id: string) => fireEvent.press(screen.getByTestId(`pack-post-${id}`));

it('the post is the one you tapped, wherever on the posts the object is let go; elsewhere, or with none tapped, it stays', async () => {
  const onUse = jest.fn();
  await render(<ObjectPackScreen save={opened('objects', ['make.viral', 'glow.up', 'find.friend'], [...good.slice(0, 5), ad])} onUse={onUse} onClose={jest.fn()} />);
  await dragOnto('pack-drag-0', over(1));
  expect(onUse).not.toHaveBeenCalled();
  expect(screen.getByTestId('pack-cant')).toHaveTextContent('Pick a post');
  await tap(good[1]);
  await dragOnto('pack-drag-0', [0, 900]);
  expect(onUse).not.toHaveBeenCalled();
  await dragOnto('pack-drag-0', over(0, 1));
  expect(onUse.mock.calls).toEqual([[0, [good[1]]]]);
});

it('one it cannot change: it says why and stays', async () => {
  const onUse = jest.fn();
  await render(<ObjectPackScreen save={opened('objects', ['make.viral', 'glow.up', 'find.friend'], [...good.slice(0, 5), ad])} onUse={onUse} onClose={jest.fn()} />);
  await tap(ad);
  await dragOnto('pack-drag-1', over(0));
  expect(onUse).not.toHaveBeenCalled();
  expect(screen.getByTestId('pack-cant')).toHaveTextContent('Not on a bad post');
});

it('with a pick left it stays open; after the last one it closes by itself, once', async () => {
  jest.useFakeTimers();
  try {
    const onClose = jest.fn();
    const one = applyPack({ ...opened('hands', ['level.tripledouble', 'level.triple', 'level.plain'], []), objectPack: { ...opened('hands', ['level.tripledouble', 'level.triple', 'level.plain'], []).objectPack!, size: '2of5' } }, 0, []);
    const view = await render(<ObjectPackScreen save={one} onUse={jest.fn()} onClose={onClose} />);
    await act(async () => void jest.advanceTimersByTime(5000));
    expect(onClose).not.toHaveBeenCalled();
    await view.rerender(<ObjectPackScreen save={applyPack(one, 1, [])} onUse={jest.fn()} onClose={onClose} />);
    await act(async () => void jest.advanceTimersByTime(1000));
    expect(onClose).not.toHaveBeenCalled();
    await act(async () => void jest.advanceTimersByTime(5000));
    expect(onClose).toHaveBeenCalledTimes(1);
  } finally {
    jest.useRealTimers();
  }
});

it('more posts: all the ones you tapped change; one more than the object takes lets the first go', async () => {
  const onUse = jest.fn();
  await render(<ObjectPackScreen save={opened('objects', ['make.sparkle', 'make.food', 'find.friend'], good)} onUse={onUse} onClose={jest.fn()} />);
  await fireEvent.press(screen.getByTestId('pack-object-0')); // (a filter: 2 posts at most)
  for (const id of good.slice(0, 3)) await tap(id);
  expect(screen.getByTestId(`pack-post-${good[0]}`)).not.toBeSelected();
  expect(screen.getByTestId(`pack-post-${good[1]}`)).toBeSelected();
  expect(screen.getByTestId(`pack-post-${good[2]}`)).toBeSelected();
  await dragOnto('pack-drag-0', over(0));
  expect(onUse.mock.calls).toEqual([[0, [good[1], good[2]]]]);
});

it('one that takes no post is just dropped on them; one of your own changes the post you tapped', async () => {
  const onUse = jest.fn();
  const onUseOwned = jest.fn();
  const save = { ...opened('dark', ['purge.4', 'copy.2', 'mix.one'], good), objects: ['make.viral'] };
  await render(<ObjectPackScreen save={save} onUse={onUse} onUseOwned={onUseOwned} onSellObject={jest.fn()} onClose={jest.fn()} />);
  await dragOnto('object-0', over(2));
  expect(onUseOwned).not.toHaveBeenCalled();
  await tap(good[2]);
  await dragOnto('object-0', over(0));
  expect(onUseOwned).toHaveBeenCalledWith(0, [good[2]]);
  await dragOnto('pack-drag-0', over(1, 1));
  expect(onUse).toHaveBeenCalledWith(0, []);
});

it('a bad post drawn from your feed shows its own kind and its picture, as in Your feed', async () => {
  const bad = deck.filter((c) => c.type === 'ads').slice(0, 4);
  const save = opened('objects', ['copy.2', 'purge.4', 'mix.one'], bad.map((c) => c.id));
  await render(<ObjectPackScreen save={save} onUse={jest.fn()} onClose={jest.fn()} />);
  expect(bad.map((c) => screen.getByTestId(`pack-post-${c.id}`).props.accessibilityLabel)).toEqual(['Ad', 'Your ex', 'Clickbait', 'Rage bait']);
  for (const c of bad) {
    const face = faceOf(save, c);
    expect(face.bad).toBe(badOf(c));
    expect(faceArt(face, save.feed)).toBeDefined();
  }
});
