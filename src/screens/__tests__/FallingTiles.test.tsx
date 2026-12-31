/** The falling tiles on screen: fingers on their own, two at once, and how it ends */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Dimensions } from 'react-native';
import { FallingTiles } from '../../components/minigames/FallingTiles';
import { laneAt, newTiles } from '../../components/minigames/tileLogic';
import { BASE } from '../../game/balance';
import { haptic } from '../../haptics';

jest.mock('../../haptics', () => ({ ...jest.requireActual('../../haptics'), haptic: jest.fn() }));
const wrongs = () => jest.mocked(haptic).mock.calls.filter(([kind, says]) => kind === 'error' && says === 'buzz').length;
const SPEED = 4;
const b = { ...BASE, playables: { ...BASE.playables, skipBeat: { ...BASE.playables.skipBeat, perfect: 0.05, ok: 0.055, bounce: 0.02 }, tiles: { ...BASE.playables.tiles, letGo: 0.08 } } };

const play = async (plays: boolean) => {
  const song = newTiles('hana', SPEED);
  jest.useFakeTimers();
  jest.mocked(haptic).mockClear();
  const onEnd = jest.fn();
  await render(<FallingTiles id="hana" b={b} onEnd={onEnd} speed={SPEED} />);
  await act(async () => {});
  const W = Dimensions.get('window').width;
  const touch = (on: string, finger: number, lane: number) => fireEvent(screen.getByTestId('falling-tiles'), on, { nativeEvent: { changedTouches: [{ identifier: String(finger), pageX: ((lane + 0.5) / 4) * W }] } });
  const todo = plays ? song.tiles.flatMap((n) => [
    { t: n.t, f: () => touch('touchStart', n.id, n.lane) },
    ...n.path.map((p) => ({ t: n.t + p.at, f: () => touch('touchMove', n.id, laneAt(n, n.t + p.at)) })),
    { t: n.t + Math.max(0.03, n.hold - 0.02), f: () => touch('touchEnd', n.id, n.lane) },
  ]).sort((x, y) => x.t - y.t) : [];
  for (let ms = 0; ms < (song.end + 3) * 1000; ms += 20) {
    await act(() => jest.advanceTimersByTime(20));
    while (todo.length && todo[0].t * 1000 <= ms + 20) await todo.shift()!.f();
  }
  jest.useRealTimers();
  return { onEnd, song };
};

it('played with every finger where it goes: superb, once and with no mistakes', async () => {
  const { onEnd } = await play(true);
  expect(onEnd.mock.calls).toEqual([[true, 'superb']]);
  expect(wrongs()).toBe(0);
}, 60000);

it('left alone: try again', async () => {
  const { onEnd } = await play(false);
  expect(onEnd.mock.calls).toEqual([[false, 'again']]);
  expect(wrongs()).toBeGreaterThan(50);
}, 60000);
