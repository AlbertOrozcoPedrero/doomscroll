/** An open Feed pack on screen. */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { makeSave } from '../../../test/fixtures';
import { applyPack } from '../../game/objectPack';
import type { DeckCard } from '../../game/types';
import { FeedPackScreen } from '../FeedPackScreen';

const cards: DeckCard[] = [
  { id: 'pets-x1', type: 'pets', rarity: 'common' },
  { id: 'food-x1', type: 'food', rarity: 'trending', seal: 'duet', bonus: 25 },
  { id: 'travel-x1', type: 'travel', rarity: 'common', filter: 'sparkle', bonus: 45 },
];
const save = makeSave({ day: 3, clout: 5, objectPack: { id: 'p1', size: '1of3', kind: 'posts', objects: cards.map((c) => c.id), cards, posts: [], used: [], changed: [] } });

it('shows its posts with what they give; Add puts one in your feed, and then it is done', async () => {
  const onUse = jest.fn();
  const onClose = jest.fn();
  const view = await render(<FeedPackScreen save={save} onUse={onUse} onClose={onClose} />);
  expect(screen.getByText('Feed pack')).toBeTruthy();
  expect(screen.getByTestId('pack-sub')).toHaveTextContent('Add 1 of these posts');
  expect(cards.map((c) => screen.getByTestId(`feed-pack-dopamine-${c.id}`).props.children)).toEqual([5, 30, 50]);
  await fireEvent.press(screen.getByTestId('feed-pack-add-food-x1'));
  expect(onUse).toHaveBeenCalledWith(1, []);
  await view.rerender(<FeedPackScreen save={applyPack(save, 1, [])} onUse={onUse} onClose={onClose} />);
  expect(screen.getByTestId('feed-pack-add-pets-x1')).toBeDisabled();
  expect(screen.getByTestId('pack-sub')).toHaveTextContent('All added');
  await fireEvent.press(screen.getByTestId('pack-done'));
  expect(onClose).toHaveBeenCalled();
});
