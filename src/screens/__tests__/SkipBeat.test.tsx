/** The rhythm games on screen: it ends once, won with the taps on the beat and lost without them */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { newSong } from '../../components/minigames/beatLogic';
import { SkipBeat } from '../../components/minigames/SkipBeat';
import { SongId, SONGS } from '../../components/minigames/songs';
import { BASE } from '../../game/balance';
import { haptic } from '../../haptics';

jest.mock('../../haptics', () => ({ ...jest.requireActual('../../haptics'), haptic: jest.fn() }));
/** how many mistakes were heard and felt */
const wrongs = () => jest.mocked(haptic).mock.calls.filter(([kind, says]) => kind === 'error' && says === 'buzz').length;

// (a quick song: the same notes at five times the speed)
const SPEED = 5;
const b = { ...BASE, playables: { ...BASE.playables, skipBeat: { ...BASE.playables.skipBeat, perfect: 0.05, ok: 0.05 } } };

/** `skips`: how many exercises of the practice to skip, at the start */
const play = async (id: SongId, taps: number[], skips = 0) => {
  const song = newSong(id, SPEED);
  jest.useFakeTimers();
  jest.mocked(haptic).mockClear();
  const onEnd = jest.fn();
  await render(<SkipBeat id={id} b={b} onEnd={onEnd} speed={SPEED} />);
  await act(async () => {});
  for (let i = 0; i < skips; i++) await fireEvent.press(screen.getByTestId('beat-skip'));
  if (skips) expect(screen.queryByTestId('beat-skip')).toBeNull();
  const q = [...taps];
  for (let ms = 0; ms < (song.end + 3) * 1000; ms += 20) {
    await act(() => jest.advanceTimersByTime(20));
    while (q.length && q[0] * 1000 <= ms + 20) {
      q.shift();
      await fireEvent(screen.getByTestId('skip-beat'), 'responderGrant');
    }
  }
  jest.useRealTimers();
  return onEnd;
};

it.each(Object.keys(SONGS) as SongId[])('%s: on the beat wins, doing nothing loses, and it ends once', async (id) => {
  const won = await play(id, newSong(id, SPEED).notes.filter((n) => !n.demo).map((n) => n.t));
  expect(won.mock.calls).toEqual([[true, 'superb']]);
  expect(wrongs()).toBe(0);
  await screen.unmount();
  // (the practice waits for you: skipped)
  const song = newSong(id, SPEED);
  const lost = await play(id, [], new Set(song.phrases.filter((p) => p.practice).map((p) => p.scene)).size);
  expect(lost.mock.calls).toEqual([[false, 'again']]);
  // every note you let go by (two in the same frame say it once)
  expect(wrongs()).toBe(song.notes.filter((n) => !n.demo && !n.practice).length);
}, 30000);

it('the practice waits: a try you let go by comes again, and never gets to the song by itself', async () => {
  const song = newSong('freya', SPEED);
  const nothing = await play('freya', []);
  expect(nothing).not.toHaveBeenCalled();
  expect(screen.getByTestId('beat-hearts-0')).toBeTruthy();
  expect(screen.getByText('Again!')).toBeTruthy();
  expect(wrongs()).toBeGreaterThan(song.phrases.filter((p) => p.practice).length);
}, 30000);
