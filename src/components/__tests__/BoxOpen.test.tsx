import { act, render, screen } from '@testing-library/react-native';
import { BoxOpen } from '../BoxOpen';

it('an object pack opening: every object jumps out of the box and lands in its place, in order', async () => {
  jest.useFakeTimers();
  const landed: number[] = [];
  const out = jest.fn();
  const done = jest.fn();
  const objects = ['make.viral', 'make.bw', 'glow.up'];
  await render(
    <BoxOpen count="1/3" from={{ x: 100, y: 500 }} middle={{ x: 196, y: 390 }} objects={objects} cardW={104} to={objects.map((_, i) => ({ x: 80 + i * 110, y: 740, turn: (i - 1) * 7 }))} ready={Promise.resolve()} onOut={out} onLand={(i) => landed.push(i)} onDone={done} />,
  );
  expect(screen.queryAllByTestId('jumping-object', { includeHiddenElements: true })).toHaveLength(0);
  for (let i = 0; i < 40; i++) await act(async () => void jest.advanceTimersByTime(100));
  expect(landed).toEqual([0, 1, 2]);
  expect(out).toHaveBeenCalledTimes(1);
  expect(done).toHaveBeenCalledTimes(1);
  jest.useRealTimers();
});
