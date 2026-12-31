import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { makeSave } from '../../../test/fixtures';
import { TuneOpen } from '../TuneOpen';

const objects = ['level.plain', 'level.triple', 'level.quad', 'level.penta', 'level.two'];
const show = async () => {
  const landed: number[] = [];
  const out = jest.fn();
  const done = jest.fn();
  await render(
    <TuneOpen save={makeSave({})} count="1/5" from={{ x: 100, y: 500 }} middle={{ x: 196, y: 390 }} objects={objects} cardW={92} to={objects.map((_, i) => ({ x: 60 + i * 66, y: 740, turn: (i - 2) * 7 }))} area={{ x: 16, y: 220, w: 358, h: 276 }} ready={Promise.resolve()} onOut={out} onLand={(i) => landed.push(i)} onDone={done} />,
  );
  return { landed, out, done };
};
beforeEach(() => void jest.useFakeTimers());
afterEach(() => void jest.useRealTimers());

it('an Algorithm pack opening is fast: five objects are in their places in under a second and a half', async () => {
  const { landed, out, done } = await show();
  for (let i = 0; i < 15; i++) await act(async () => void jest.advanceTimersByTime(100));
  expect(landed).toEqual([0, 1, 2, 3, 4]);
  expect(out).toHaveBeenCalledTimes(1);
  expect(done).toHaveBeenCalledTimes(1);
});

it('a tap puts it all in its place at once', async () => {
  const { landed, out, done } = await show();
  await act(async () => void jest.advanceTimersByTime(100));
  await fireEvent.press(screen.getByTestId('tune-open', { includeHiddenElements: true }));
  expect(landed).toEqual([0, 1, 2, 3, 4]);
  for (let i = 0; i < 20; i++) await act(async () => void jest.advanceTimersByTime(100));
  expect([out.mock.calls.length, done.mock.calls.length, landed.length]).toEqual([1, 1, 5]);
});
