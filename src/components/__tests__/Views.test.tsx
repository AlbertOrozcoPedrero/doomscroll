/** A post's edition as a glowing eye with its bonus (not a chip) */
import { render, screen } from '@testing-library/react-native';
import { SCORE_BLUE, SCORE_RED } from '../../theme';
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

it('its bonus is only the number, as the scoring shows it: blue for dopamine, red for Rush', async () => {
  const bonus = () => screen.getByTestId('views-meter-bonus');
  const v = await render(<ViewsMeter rarity="rare" />);
  expect(bonus()).toHaveTextContent('+10');
  expect(bonus()).toHaveStyle({ backgroundColor: SCORE_BLUE });
  await v.rerender(<ViewsMeter rarity="trending" />);
  expect(bonus()).toHaveTextContent('+2');
  expect(bonus()).toHaveStyle({ backgroundColor: SCORE_RED });
  await v.rerender(<ViewsMeter rarity="viral" />);
  expect(bonus()).toHaveTextContent('×2');
});
