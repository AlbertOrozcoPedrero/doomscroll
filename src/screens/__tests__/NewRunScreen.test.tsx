/** New run: pick who you play as from the roster of 16 pairs; Girl / Boy swaps the whole roster. */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { usePremium } from '../../state/premium';
import { NewRunScreen, swipeTo } from '../NewRunScreen';

it('shows the 16 girls, Boy turns them into the 16 boys (and the one picked into their pair), and Start starts as them', async () => {
  const onStart = jest.fn();
  await render(<NewRunScreen character="freya" meta={{ wins: {}, beaten: {} }} onStart={onStart} onBack={() => {}} />);
  expect(screen.getAllByTestId(/^character-/)).toHaveLength(16);
  expect(screen.getByTestId('new-run-name')).toHaveTextContent('Freya');
  await fireEvent.press(screen.getByTestId('character-hana'));
  await fireEvent.press(screen.getByTestId('new-run-who-boy'));
  expect(screen.getByTestId('new-run-name')).toHaveTextContent('Haru');
  expect(screen.getAllByTestId(/^character-/)).toHaveLength(16);
  expect(screen.queryByTestId('character-hana')).toBeNull();
  await fireEvent.press(screen.getByTestId('character-ming'));
  await fireEvent.press(screen.getByTestId('start-run'));
  expect(onStart).toHaveBeenCalledWith('ming', 1);
});

it("says the pair's ability, the same for the girl and the boy", async () => {
  await render(<NewRunScreen character="sol" meta={{ wins: {}, beaten: {} }} onStart={() => {}} onBack={() => {}} />);
  const says = /follow.*1.*more.*friend/;
  expect(screen.getByTestId('new-run-ability')).toHaveTextContent(says);
  await fireEvent.press(screen.getByTestId('new-run-who-boy'));
  expect(screen.getByTestId('new-run-ability')).toHaveTextContent(says);
  await fireEvent.press(screen.getByTestId('character-bruno'));
  expect(screen.getByTestId('new-run-ability')).toHaveTextContent(/5.*more.*clout/);
});

it('the highest difficulty open on each: the girl and the boy of a pair have their own, and nothing on a locked one', async () => {
  await render(<NewRunScreen character="freya" meta={{ wins: { freya: 2, haru: 1 }, beaten: { freya: 2 } }} onStart={() => {}} onBack={() => {}} />);
  expect(screen.getByTestId('level-freya')).toHaveTextContent('3');
  expect(screen.getByTestId('level-hana')).toHaveTextContent('1');
  await fireEvent.press(screen.getByTestId('new-run-who-boy'));
  expect(screen.getByTestId('level-haru')).toHaveTextContent('2');
  expect(screen.getByTestId('level-finn')).toHaveTextContent('1');
});

it('back closes it without starting', async () => {
  const onStart = jest.fn();
  const onBack = jest.fn();
  await render(<NewRunScreen character="finn" meta={{ wins: {}, beaten: {} }} onStart={onStart} onBack={onBack} />);
  await fireEvent.press(screen.getByTestId('new-run-back'));
  expect(onBack).toHaveBeenCalled();
  expect(onStart).not.toHaveBeenCalled();
});

it('a locked character can be looked at, but Start is Get Premium; with it, they all start', async () => {
  const onStart = jest.fn();
  usePremium.setState({ owned: false, price: '4,99 €' });
  await render(<NewRunScreen character="freya" meta={{ wins: {}, beaten: {} }} onStart={onStart} onBack={() => {}} />);
  expect(screen.getAllByTestId(/^lock-/)).toHaveLength(12);
  expect(screen.getAllByTestId(/^level-/)).toHaveLength(4);
  expect(screen.queryByTestId('new-run-locked')).toBeNull();
  await fireEvent.press(screen.getByTestId('character-sol'));
  expect(screen.getByTestId('new-run-name')).toHaveTextContent('Sol');
  expect(screen.getByTestId('new-run-locked')).toBeTruthy();
  expect(screen.queryByTestId('start-run')).toBeNull();
  expect(screen.getByTestId('get-premium')).toHaveTextContent(/24 more characters · 4,99 €/);
  await act(async () => usePremium.setState({ owned: true }));
  expect(screen.queryAllByTestId(/^lock-/)).toHaveLength(0);
  expect(screen.queryByTestId('new-run-locked')).toBeNull();
  await fireEvent.press(screen.getByTestId('start-run'));
  expect(onStart).toHaveBeenCalledWith('sol', 1);
});

it('difficulties: each character has their own, the highest open one is picked, and a locked one can only be looked at', async () => {
  const onStart = jest.fn();
  await render(<NewRunScreen character="freya" meta={{ wins: { freya: 3 }, beaten: { freya: 2 } }} onStart={onStart} onBack={() => {}} />);
  const on = (n: number) => screen.getByTestId(`difficulty-${n}`).props.accessibilityState.selected;
  expect([1, 2, 3, 4].map(on)).toEqual([false, false, true, false]);
  expect(screen.getAllByTestId(/^difficulty-star-/)).toHaveLength(2);
  await fireEvent.press(screen.getByTestId('difficulty-4'));
  expect(screen.getByTestId('difficulty-locked')).toHaveTextContent('Win on difficulty 3 as Freya to open it');
  await fireEvent.press(screen.getByTestId('start-run'));
  expect(onStart).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByTestId('difficulty-2'));
  await fireEvent.press(screen.getByTestId('start-run'));
  expect(onStart).toHaveBeenLastCalledWith('freya', 2);
  // (her pair hasn't won anything)
  await fireEvent.press(screen.getByTestId('new-run-who-boy'));
  expect(on(1)).toBe(true);
  expect(screen.queryAllByTestId(/^difficulty-star-/)).toHaveLength(0);
});

it('a swipe goes to the character next to this one, against the way it goes, however long it is; never off the edge or round to the other row', () => {
  const to = (from: number, dx: number, dy: number) => swipeTo(from, dx, dy, 16);
  expect(to(0, -30, 5)).toBe(1);
  expect(to(0, -300, 90)).toBe(1);
  expect(to(3, 90, 0)).toBe(2);
  expect(to(3, 10, -60)).toBe(11);
  expect(to(11, 45, 53)).toBe(3);
  for (const [from, dx, dy] of [[7, -200, 0], [8, 200, 0], [0, 50, 0], [15, -50, 0], [3, 0, 50], [12, 0, -50]]) expect(to(from, dx, dy)).toBe(from);
});
