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

it('goes somewhere else in the song: time waits there for the music, and not for ever', async () => {
  let there = () => {};
  const seekTo = jest.fn(() => new Promise<void>((r) => (there = r)));
  Object.assign(player, { seekTo, playing: true, currentTime: 9 });
  const c = beatClock(1);
  c.tick();
  c.seek(5);
  expect(seekTo).toHaveBeenCalledWith(5, 0, 0);
  pass(80);
  // (what it says on its way isn't heard)
  expect([c.tick(), c.now(), c.seeking()]).toEqual([5, 5, true]);
  player.currentTime = 5.01;
  there();
  await Promise.resolve();
  expect(c.seeking()).toBe(false);
  expect(c.tick()).toBeCloseTo(5, 1);
  pass(100);
  player.currentTime = 5.11;
  expect(c.tick()).toBeCloseTo(5.11, 1);
  // it never says it's there
  c.seek(2);
  pass(700);
  expect(c.seeking()).toBe(false);
  // without music, at once
  const plain = beatClock(null);
  plain.seek(3);
  pass(100);
  expect(plain.tick()).toBeCloseTo(3.1);
});

it('stops with the game', () => {
  beatClock(1).stop();
  expect(player.pause).toHaveBeenCalled();
  expect(player.remove).toHaveBeenCalled();
});
