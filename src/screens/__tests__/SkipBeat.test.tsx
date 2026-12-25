/** Never Skip a Beat on screen: it ends once, won with the taps on the beat and lost without them */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { newSong } from '../../components/minigames/beatLogic';
import { SkipBeat } from '../../components/minigames/SkipBeat';
import { BASE } from '../../game/balance';

// (a quick song: the same notes at five times the speed)
const cfg = { ...BASE.playables.skipBeat, bpm: 560, remixBpm: 680, perfect: 0.05, ok: 0.05 };
const song = newSong(cfg);

const play = async (taps: number[]) => {
  jest.useFakeTimers();
  const onEnd = jest.fn();
  await render(<SkipBeat b={BASE} onEnd={onEnd} config={cfg} />);
  await act(async () => {});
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

it('on the beat wins, doing nothing loses, and it ends once', async () => {
  const won = await play(song.notes.filter((n) => !n.demo).map((n) => n.t));
  expect(won.mock.calls).toEqual([[true]]);
  await screen.unmount();
  const lost = await play([]);
  expect(lost.mock.calls).toEqual([[false]]);
}, 30000);
