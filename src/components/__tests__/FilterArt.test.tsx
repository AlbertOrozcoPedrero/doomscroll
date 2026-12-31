/** The filters that draw on a post (FilterArt.tsx): each post's own drawing, always the same */
import { render, screen } from '@testing-library/react-native';
import { doodlesOf, glitchOf, Instant } from '../FilterArt';

it('a post always has the same doodles and glitch; another post, or another run, has others', () => {
  for (const of of [doodlesOf, glitchOf]) {
    expect(of(7, 'pets-1')).toEqual(of(7, 'pets-1'));
    expect(of(7, 'pets-1')).not.toEqual(of(7, 'pets-2'));
    expect(of(7, 'pets-1')).not.toEqual(of(8, 'pets-1'));
  }
});

it('neither covers the middle, where the face is, nor doodles the buttons (low on the right)', () => {
  for (let i = 0; i < 200; i++) {
    for (const d of doodlesOf(i, 'p')) expect(d.x < 0.2 || (d.x > 0.8 && d.y < 0.4)).toBe(true);
    for (const s of glitchOf(i, 'p').slices) expect(s.y + s.h < 0.16 || s.y >= 0.5).toBe(true);
  }
});

it("an Instant has her phrase on it (too small to read: it doesn't)", async () => {
  await render(<Instant art={1} caption="mamma mia" width={390} height={800} />);
  expect(screen.getByTestId('instant-caption', { includeHiddenElements: true })).toHaveTextContent('mamma mia');
  await screen.rerender(<Instant art={1} caption="mamma mia" width={84} height={105} />);
  expect(screen.queryByTestId('instant-caption', { includeHiddenElements: true })).toBeNull();
});
