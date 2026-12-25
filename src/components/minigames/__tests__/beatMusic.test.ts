/** The game's clock follows the music */
import { createAudioPlayer } from 'expo-audio';
import { beatClock } from '../beatMusic';

const player = { play: jest.fn(), pause: jest.fn(), remove: jest.fn(), playing: false, currentTime: 0 };
beforeEach(() => {
  jest.useFakeTimers({ now: 1_000_000 });
  Object.assign(player, { playing: false, currentTime: 0 });
  jest.clearAllMocks();
  (createAudioPlayer as jest.Mock).mockReturnValue(player);
});
afterEach(() => jest.useRealTimers());
const pass = (ms: number) => jest.advanceTimersByTime(ms);

it('waits for the music, then runs between its readings and stays with it', () => {
  const c = beatClock(1);
  pass(300);
  expect(c.tick()).toBe(0);
  Object.assign(player, { playing: true, currentTime: 0.04 });
  expect(c.tick()).toBeCloseTo(0.04);
  // the phone only updates its position every 200 ms: no steps in between
  for (let i = 1; i <= 100; i++) {
    pass(16);
    const real = 0.04 + i * 0.016;
    if (i % 12 === 0) player.currentTime = real;
    expect(Math.abs(c.tick() - real)).toBeLessThan(0.01);
  }
});

it('the music stuttered: jumps to where it is', () => {
  const c = beatClock(1);
  Object.assign(player, { playing: true, currentTime: 1 });
  c.tick();
  pass(200);
  player.currentTime = 0.9;
  expect(c.tick()).toBeCloseTo(0.9);
});

it('no music: a plain clock, at once without a song and after a moment if it never starts', () => {
  const plain = beatClock(null);
  pass(100);
  expect(plain.tick()).toBeCloseTo(0.1);
  const c = beatClock(1);
  pass(2600);
  c.tick();
  pass(100);
  expect(c.tick()).toBeCloseTo(0.1);
  expect(player.remove).toHaveBeenCalled();
});

it('stops with the game', () => {
  beatClock(1).stop();
  expect(player.pause).toHaveBeenCalled();
  expect(player.remove).toHaveBeenCalled();
});
