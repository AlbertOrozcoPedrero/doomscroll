/** A post's time: it runs out once, stands still when paused, and starts again with every turn. */
import { act, render } from '@testing-library/react-native';
import { PostTimer } from '../PostTimer';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());
const wait = (ms: number) => act(async () => void jest.advanceTimersByTime(ms));

it('runs out after its seconds, not while it stands still, and a new turn has all of them again', async () => {
  const up = jest.fn();
  const at = (turn: number, running = true) => <PostTimer seconds={3} running={running} turn={turn} onUp={up} />;
  const r = await render(at(1));
  await wait(2000);
  await r.rerender(at(1, false));
  await wait(10_000);
  expect(up).not.toHaveBeenCalled();
  await r.rerender(at(1));
  await wait(900);
  expect(up).not.toHaveBeenCalled();
  await wait(200);
  expect(up).toHaveBeenCalled();
  up.mockClear();
  await r.rerender(at(2));
  await wait(2900);
  expect(up).not.toHaveBeenCalled();
  await wait(200);
  expect(up).toHaveBeenCalled();
});
