import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { BUTTON_WORD, RARITY, DOPAMINE_WORD, HIT_WORD, RUSH_WORD } from '../../theme';
import { RichText } from '../Chips';
import { CLOUT_COLOR } from '../Icons';
import { runsOf, wordsOf } from '../keyWords';

const colored = (t: string) => runsOf(t).filter((r) => r.color).map((r) => [r.text, r.color]);

it('each key word has its colour, whole words only', () => {
  expect(colored('+5 Dopamine and ×2 Rush, +3 👑 clout')).toEqual([['Dopamine', DOPAMINE_WORD], ['Rush', RUSH_WORD], ['clout', CLOUT_COLOR]]);
  expect(colored('A Triple-Double, a Triple and a Plain hit')).toEqual([['Triple-Double', HIT_WORD], ['Triple', HIT_WORD], ['Plain hit', HIT_WORD]]);
  expect(colored('A Rare friend, not a rare one')).toEqual([['Rare', RARITY.rare.color]]);
  expect(colored('Rushing, Tripled, 3 posts')).toEqual([]);
});

it('a text keeps all its words, a key word its comma', () => {
  expect(wordsOf('×2 Rush, a Plain hit').map((w) => w.map((r) => r.text).join(''))).toEqual(['×2', 'Rush,', 'a', 'Plain', 'hit']);
});

it('a text starts with a capital, and shows its key words in colour', async () => {
  await render(<RichText text="wastes a Rush, really" />);
  expect(screen.getByText('Wastes')).toBeTruthy();
  expect(StyleSheet.flatten(screen.getByText('Rush').props.style).color).toBe(RUSH_WORD);
});

it("a post's buttons are named with their icon, in their own colour, whatever the word's form", async () => {
  await render(<RichText text="When you [skip:Skip] a post you've [like:Liked], 2 [save:Saves]" />);
  for (const [k, w] of [['skip', 'Skip'], ['like', 'Liked'], ['save', 'Saves']]) {
    expect(screen.getByTestId(`button-name-${k}`)).toHaveTextContent(new RegExp(`^${w},?$`));
    expect(StyleSheet.flatten(screen.getByText(new RegExp(`^${w},?$`)).props.style).color).toBe(BUTTON_WORD);
  }
});
