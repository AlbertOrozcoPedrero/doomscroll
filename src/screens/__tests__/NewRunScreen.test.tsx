/** New run: a full screen to pick the difficulty (horizontal cards) and the location, over the live scene. */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { NewRunScreen } from '../NewRunScreen';

it('picks difficulty and location, shows them on Start, and starts with both', async () => {
  const onStart = jest.fn();
  await render(<NewRunScreen difficulty="normal" location="bed" onStart={onStart} onBack={() => {}} />);
  expect(screen.getByTestId('new-run-test')).toBeTruthy(); // every difficulty, Test included
  expect(screen.getByText('Standard rules, no twists.')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('new-run-easy'));
  await fireEvent.press(screen.getByTestId('location-bus'));
  expect(screen.getByText('Chill · Bus')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('start-run'));
  expect(onStart).toHaveBeenCalledWith('easy', 'bus');
});

it('back closes it without starting', async () => {
  const onStart = jest.fn();
  const onBack = jest.fn();
  await render(<NewRunScreen difficulty="normal" location="bed" onStart={onStart} onBack={onBack} />);
  await fireEvent.press(screen.getByTestId('new-run-back'));
  expect(onBack).toHaveBeenCalled();
  expect(onStart).not.toHaveBeenCalled();
});
