/** Look around: only a swipe back the opposite way (toward the middle) brings the phone back. */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { LookAround } from '../../components/LookAround';
import { LOCATION_MAP } from '../../game/locations';

it('shows the place; Main menu and tapping the phone work (the swipe direction is covered by the e2e night smoke)', async () => {
  const onBack = jest.fn();
  const onMainMenu = jest.fn();
  await render(<LookAround location={LOCATION_MAP.bus} side="right" width={390} height={844} onBack={onBack} onMainMenu={onMainMenu} />);
  expect(screen.getByText('Bus')).toBeTruthy();
  expect(screen.getByTestId('look-no-effects')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('look-menu'));
  expect(onMainMenu).toHaveBeenCalled();
  await fireEvent.press(screen.getByTestId('look-phone'));
  expect(onBack).toHaveBeenCalledTimes(1);
});
