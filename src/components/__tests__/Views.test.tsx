/** A post's edition shown as how many have seen it */
import { render, screen } from '@testing-library/react-native';
import { fmtViews, viewsOf, ViewsMeter } from '../Views';

it('views grow with the edition, and stay the same for the same post', () => {
  const ids = Array.from({ length: 50 }, (_, i) => `n1-p${i}`);
  const max = (r: Parameters<typeof viewsOf>[1]) => Math.max(...ids.map((id) => viewsOf(id, r)));
  const min = (r: Parameters<typeof viewsOf>[1]) => Math.min(...ids.map((id) => viewsOf(id, r)));
  expect(max('common')).toBeLessThan(min('rare'));
  expect(max('rare')).toBeLessThan(min('trending'));
  expect(max('trending')).toBeLessThan(min('viral'));
  expect(viewsOf('n1-p3', 'viral')).toBe(viewsOf('n1-p3', 'viral'));
});

it('short counts', () => {
  expect(fmtViews(840)).toBe('840');
  expect(fmtViews(9_800)).toBe('9.8K');
  expect(fmtViews(96_400)).toBe('96K');
  expect(fmtViews(1_200_000)).toBe('1.2M');
  expect(fmtViews(48_000_000)).toBe('48M');
});

it('on the post: the count, and for an edition its icon and bonus; not a button', async () => {
  await render(<ViewsMeter seed="n1-p3" rarity="trending" />);
  expect(screen.getByTestId('views-meter-trending')).toBeTruthy();
  expect(screen.getByTestId('views-meter').props.pointerEvents).toBe('none');
  expect(screen.getByText(/Mult/)).toBeTruthy();
  await render(<ViewsMeter seed="n1-p3" rarity="common" />);
  expect(screen.queryByTestId('views-meter-trending')).toBeNull();
  expect(screen.queryByText(/Mult/)).toBeNull();
});
