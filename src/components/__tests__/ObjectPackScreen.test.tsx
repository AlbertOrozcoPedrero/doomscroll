/** An open pack on screen: the kinds of pack, and objects that need no posts. */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { makeSave } from '../../../test/fixtures';
import { startingDeck } from '../../game/deck';
import { applyPack } from '../../game/objectPack';
import { ObjectPackKind, SaveData } from '../../game/types';
import { ObjectPackScreen } from '../ObjectPackScreen';

const deck = startingDeck(7);
const opened = (kind: ObjectPackKind, objects: string[], posts = deck.slice(0, 6).map((c) => c.id)): SaveData =>
  makeSave({ day: 3, clout: 5, deck, objectPack: { id: 'p1', size: '1of3', kind, objects, posts, used: [], changed: [] } });
const useButton = () => screen.getByTestId('pack-use');

it('an Algorithm pack: your hands and their levels in the posts\' place; picking one is enough to use it', async () => {
  const save = opened('hands', ['level.full', 'level.triple', 'level.none'], []);
  const onUse = jest.fn();
  const view = await render(<ObjectPackScreen save={save} onUse={onUse} onClose={jest.fn()} />);
  expect(screen.getByText('Algorithm pack')).toBeTruthy();
  expect(screen.getByText('Your hands')).toBeTruthy();
  expect(screen.getByTestId('hand-level-full')).toHaveTextContent(/Lvl 1/);
  expect(useButton()).toBeDisabled();
  await fireEvent.press(screen.getByTestId('pack-object-0'));
  expect(useButton()).toBeEnabled();
  await fireEvent.press(useButton());
  expect(onUse).toHaveBeenCalledWith(0, []);
  await view.rerender(<ObjectPackScreen save={applyPack(save, 0, [])} onUse={onUse} onClose={jest.fn()} />);
  expect(screen.getByTestId('hand-level-full')).toHaveTextContent(/Lvl 2/);
  expect(screen.getByTestId('pack-sub')).toHaveTextContent('Full +1 level');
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
