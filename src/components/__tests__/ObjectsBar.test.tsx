/** The night's objects: squares at the end of the sleep bar; tap one for what it does and "Use on this post". */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ObjectsBar } from '../ObjectsBar';

jest.useFakeTimers();

it('shows your objects, then dashed empty slots up to 2', async () => {
  await render(<ObjectsBar objects={['make.viral', 'make.gone']} />);
  expect(screen.getByTestId('object-0')).toHaveTextContent('💥');
  expect(screen.getAllByTestId(/^object-slot-\d$/)).toHaveLength(1);
});

it('tap one: what it does and Use; Use hands its index back', async () => {
  const onUse = jest.fn();
  await render(<ObjectsBar objects={['make.duet', 'make.viral']} onUse={onUse} />);
  await fireEvent.press(screen.getByTestId('object-1'));
  expect(screen.getByTestId('object-info-make.viral')).toHaveTextContent(/Viral/);
  await fireEvent.press(screen.getByTestId('use-object-1'));
  expect(onUse).toHaveBeenCalledWith(1);
  expect(screen.queryByTestId('object-info-make.viral')).toBeNull();
});

it("one that can't be used on this post says why, with no Use", async () => {
  await render(<ObjectsBar objects={['make.viral']} why={() => 'Not on this post'} onUse={() => {}} />);
  await fireEvent.press(screen.getByTestId('object-0'));
  expect(screen.getByTestId('object-why')).toHaveTextContent('Not on this post');
  expect(screen.queryByTestId('use-object-0')).toBeNull();
});
