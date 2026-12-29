/** New run: pick who you play as from the roster of 16 pairs; Girl / Boy swaps the whole roster. */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { NewRunScreen } from '../NewRunScreen';

it('shows the 16 girls, Boy turns them into the 16 boys (and the one picked into their pair), and Start starts as them', async () => {
  const onStart = jest.fn();
  await render(<NewRunScreen character="freya" wins={{}} onStart={onStart} onBack={() => {}} />);
  expect(screen.getAllByTestId(/^character-/)).toHaveLength(16);
  expect(screen.getByTestId('new-run-name')).toHaveTextContent('Freya');
  await fireEvent.press(screen.getByTestId('character-hana'));
  await fireEvent.press(screen.getByTestId('new-run-who-boy'));
  expect(screen.getByTestId('new-run-name')).toHaveTextContent('Haru');
  expect(screen.getAllByTestId(/^character-/)).toHaveLength(16);
  expect(screen.queryByTestId('character-hana')).toBeNull();
  await fireEvent.press(screen.getByTestId('character-ming'));
  await fireEvent.press(screen.getByTestId('start-run'));
  expect(onStart).toHaveBeenCalledWith('ming');
});

it("says the pair's ability, the same for the girl and the boy", async () => {
  await render(<NewRunScreen character="sol" wins={{}} onStart={() => {}} onBack={() => {}} />);
  const says = /1.*more.*friend.*slot/;
  expect(screen.getByTestId('new-run-ability')).toHaveTextContent(says);
  await fireEvent.press(screen.getByTestId('new-run-who-boy'));
  expect(screen.getByTestId('new-run-ability')).toHaveTextContent(says);
  await fireEvent.press(screen.getByTestId('character-bruno'));
  expect(screen.getByTestId('new-run-ability')).toHaveTextContent(/5.*more.*clout/);
});

it('a star on whoever won a run: the girl and the boy of a pair each need their own', async () => {
  await render(<NewRunScreen character="freya" wins={{ freya: 2, haru: 1 }} onStart={() => {}} onBack={() => {}} />);
  expect(screen.getAllByTestId(/^star-/).map((x) => x.props.testID)).toEqual(['star-freya']);
  await fireEvent.press(screen.getByTestId('new-run-who-boy'));
  expect(screen.getAllByTestId(/^star-/).map((x) => x.props.testID)).toEqual(['star-haru']);
});

it('back closes it without starting', async () => {
  const onStart = jest.fn();
  const onBack = jest.fn();
  await render(<NewRunScreen character="finn" wins={{}} onStart={onStart} onBack={onBack} />);
  await fireEvent.press(screen.getByTestId('new-run-back'));
  expect(onBack).toHaveBeenCalled();
  expect(onStart).not.toHaveBeenCalled();
});
