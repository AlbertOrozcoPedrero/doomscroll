/** A post's edition as a glowing eye with its bonus (not a chip) */
import { render, screen } from '@testing-library/react-native';
import { ViewsMeter } from '../Views';

it('on the post: the edition\'s icon and bonus (no view count); not a button', async () => {
  await render(<ViewsMeter rarity="viral" />);
  expect(screen.getByTestId('views-meter-viral')).toBeTruthy();
  expect(screen.getByTestId('views-meter').props.pointerEvents).toBe('none');
  expect(screen.getByText(/^×/)).toBeTruthy();
  expect(screen.queryByText(/\d[KM]$/)).toBeNull();
});

it('a plain post shows nothing', async () => {
  await render(<ViewsMeter rarity="common" />);
  expect(screen.queryByTestId('views-meter')).toBeNull();
});
