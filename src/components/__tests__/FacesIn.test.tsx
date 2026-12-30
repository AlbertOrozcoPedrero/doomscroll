import { act, render, screen } from '@testing-library/react-native';
import { FacesIn } from '../FacesIn';

it("a friend pack's faces: one for each card, and each says when it's there, left to right", async () => {
  jest.useFakeTimers();
  const landed: number[] = [];
  const done = jest.fn();
  const to = [0, 1, 2, 3, 4].map((i) => ({ x: 40 + i * 70, y: 600, scale: i ? 0.72 : 1 }));
  await render(<FacesIn seed="1-a" from={{ x: 100, y: 300 }} to={to} card={{ w: 80, h: 104, r: 10 }} onLand={(i) => landed.push(i)} onDone={done} />);
  expect(screen.getAllByTestId('flying-face', { includeHiddenElements: true })).toHaveLength(5);
  expect(landed).toEqual([]);
  await act(async () => void jest.advanceTimersByTime(3000));
  expect(landed).toEqual([0, 1, 2, 3, 4]);
  expect(done).toHaveBeenCalledTimes(1);
  jest.useRealTimers();
});
