/** An open Feed pack on screen. */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { makeSave } from '../../../test/fixtures';
import { applyPack } from '../../game/objectPack';
import type { DeckCard } from '../../game/types';
import { picPost } from '../../game/postArt';
import { PICS } from '../postArt.generated';
import { FeedPackScreen } from '../FeedPackScreen';

const cards: DeckCard[] = [
  { id: 'pets-x1', type: 'pets', rarity: 'common' },
  { id: 'food-x1', type: 'food', rarity: 'trending', seal: 'duet', bonus: 25 },
  { id: 'travel-x1', type: 'travel', rarity: 'common', filter: 'sparkle', bonus: 45, pic: Object.keys(PICS)[0] },
];
const save = makeSave({ day: 3, clout: 5, objectPack: { id: 'p1', size: '1of3', kind: 'posts', objects: cards.map((c) => c.id), cards, posts: [], used: [], changed: [] } });

it('its posts one at a time, with their layers and words as in the feed; Add puts one in your feed, and then the pack closes', async () => {
  jest.useFakeTimers();
  const onUse = jest.fn();
  const onClose = jest.fn();
  const view = await render(<FeedPackScreen save={save} onUse={onUse} onClose={onClose} />);
  expect(screen.getByText('Feed pack')).toBeTruthy();
  expect(screen.getByTestId('pack-sub')).toHaveTextContent('Add 1 of these posts');
  expect(screen.getByTestId('story-pets-x1')).toHaveTextContent(/Pets/);
  expect(screen.queryByTestId('pack-info')).toBeNull();
  await fireEvent.press(screen.getByTestId('story-next'));
  expect(screen.getByTestId('story-food-x1')).toHaveTextContent(/#duet.*30/i);
  expect(screen.getByTestId('pack-info')).toHaveTextContent(/Trending/);
  expect(screen.getAllByTestId('look-rarity-trending')).toHaveLength(2); // on screen and in the carousel
  expect(screen.getByTestId('look-foil')).toBeTruthy();
  // (the last one: no further)
  await fireEvent.press(screen.getByTestId('story-next'));
  await fireEvent.press(screen.getByTestId('story-next'));
  const who = picPost(cards[2].pic!)!;
  expect(screen.getByTestId('story-travel-x1')).toHaveTextContent(new RegExp(who.user));
  expect(screen.getByTestId(`post-avatar-${who.girl}`)).toBeTruthy();
  expect(screen.getByTestId('filter-chip-sparkle')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('story-back'));
  await fireEvent.press(screen.getByTestId('story-take'));
  expect(onUse.mock.calls).toEqual([[1, []]]);
  await view.rerender(<FeedPackScreen save={applyPack(save, 1, [])} onUse={onUse} onClose={onClose} />);
  expect(screen.getByTestId('pack-sub')).toHaveTextContent('All added');
  expect(screen.getByTestId('story-take')).toBeDisabled();
  expect(onClose).not.toHaveBeenCalled();
  await act(async () => void jest.advanceTimersByTime(1000));
  expect(onClose).toHaveBeenCalledTimes(1);
  jest.useRealTimers();
});

it('the carousel: tap any of them to see it; one you add leaves it, and the next one is on screen', async () => {
  const two = { ...save, objectPack: { ...save.objectPack!, size: '2of5' as const } };
  const onUse = jest.fn();
  const view = await render(<FeedPackScreen save={two} onUse={onUse} onClose={jest.fn()} />);
  await fireEvent.press(screen.getByTestId('pack-card-travel-x1'));
  expect(screen.getByTestId('story-travel-x1')).toBeTruthy();
  expect(screen.getByTestId('pack-card-travel-x1')).toBeSelected();
  await fireEvent.press(screen.getByTestId('pack-card-food-x1'));
  await fireEvent.press(screen.getByTestId('story-take'));
  await view.rerender(<FeedPackScreen save={applyPack(two, 1, [])} onUse={onUse} onClose={jest.fn()} />);
  expect(screen.getByTestId('pack-sub')).toHaveTextContent('1 more to add');
  expect(screen.queryByTestId('pack-card-food-x1')).toBeNull();
  expect(screen.getByTestId('story-travel-x1')).toBeTruthy();
  // (back: over the one that's gone)
  await fireEvent.press(screen.getByTestId('story-back'));
  expect(screen.getByTestId('story-pets-x1')).toBeTruthy();
});
