/** The burn: a snapshot burning away over what's under it; it says when it's all gone. */
import { act, render, screen } from '@testing-library/react-native';
import type { SkImage } from '@shopify/react-native-skia';
import { BurnReveal } from '../BurnReveal';

jest.useFakeTimers();

it('draws over what it covers, and calls onDone once the burn is over', async () => {
  const onDone = jest.fn();
  await render(<BurnReveal image={{} as SkImage} width={100} height={150} duration={300} onDone={onDone} />);
  expect(screen.getByTestId('burn')).toBeTruthy();
  await act(async () => void jest.advanceTimersByTime(200));
  expect(onDone).not.toHaveBeenCalled();
  await act(async () => void jest.advanceTimersByTime(400));
  expect(onDone).toHaveBeenCalledTimes(1);
});
