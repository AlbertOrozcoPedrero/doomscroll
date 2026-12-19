/** A post's change revealed: a snapshot going away over what's under it (burn, wipe, frame); it says when it's done. */
import { act, render, screen } from '@testing-library/react-native';
import type { SkImage } from '@shopify/react-native-skia';
import { RevealLayer, revealFor } from '../RevealLayer';

jest.useFakeTimers();

it('draws over what it covers, and calls onDone once the burn is over', async () => {
  const onDone = jest.fn();
  await render(<RevealLayer image={{} as SkImage} width={100} height={150} duration={300} onDone={onDone} />);
  expect(screen.getByTestId('reveal-burn')).toBeTruthy();
  await act(async () => void jest.advanceTimersByTime(200));
  expect(onDone).not.toHaveBeenCalled();
  await act(async () => void jest.advanceTimersByTime(400));
  expect(onDone).toHaveBeenCalledTimes(1);
});

it('each object shows its change its own way: category and delete burn, a filter wipes, a rarity draws its frame, a hashtag pops', () => {
  expect(['type', 'delete', 'filter', 'rarity', 'seal'].map((k) => revealFor(k as never))).toEqual(['burn', 'burn', 'wipe', 'frame', null]);
});
