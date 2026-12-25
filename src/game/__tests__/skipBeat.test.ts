/** Never Skip a Beat: the song's shape and how taps are judged */
import { beatScore, newPlay, newSong, passBeat, phraseAt, songKey, tapBeat, verdict } from '../../components/minigames/beatLogic';
import { MUSIC_KEY } from '../../components/minigames/beatMusic.generated';
import { BASE } from '../balance';

const cfg = BASE.playables.skipBeat;
const song = newSong(cfg);
/** play it all, tapping at these times */
const run = (taps: number[]) => {
  const play = newPlay();
  const q = [...taps].sort((a, b) => a - b);
  for (let t = 0; t <= song.end + 0.5; t += 0.01) {
    while (q.length && q[0] <= t) tapBeat(play, song, q.shift()!, cfg);
    passBeat(play, song, t, cfg);
  }
  return { play, v: verdict(beatScore(play, song, cfg), cfg) };
};
const mine = song.notes.filter((n) => !n.demo).map((n) => n.t);

it('about a minute and a half; every scene shows itself first, the remix never does', () => {
  expect(song.end).toBeGreaterThan(75);
  expect(song.end).toBeLessThan(105);
  const first = new Set<string>();
  for (const p of song.phrases) {
    if (!p.remix && !first.has(p.scene)) expect(p.demo).toBe(true);
    else expect(p.demo).toBe(false);
    first.add(p.scene);
  }
  expect(new Set(song.phrases.filter((p) => p.remix).map((p) => p.scene)).size).toBe(6);
});

it('two notes are never so close that a tap could mean either', () => {
  for (let i = 1; i < song.notes.length; i++) expect(song.notes[i].t - song.notes[i - 1].t).toBeGreaterThan(cfg.ok * 2);
});

it('every note on the beat: superb; a bit late: ok; nothing: try again', () => {
  expect(run(mine).v).toBe('superb');
  expect(run(mine.map((t) => t + 0.15)).v).toBe('ok');
  expect(run([]).v).toBe('again');
});

it('hammering the screen loses, even though it hits every note', () => {
  const taps = Array.from({ length: Math.floor(song.end * 6) }, (_, i) => i / 6);
  const { play, v } = run(taps);
  expect(Object.values(play.hits).every((h) => h.hit !== 'miss')).toBe(true);
  expect(v).toBe('again');
});

it('tapping along while a scene shows itself costs nothing', () => {
  const demo = song.notes.filter((n) => n.demo).map((n) => n.t);
  expect(run([0.5, ...demo, ...mine]).play.strays).toBe(0);
});

it('a note counts once, and one that went by is missed', () => {
  const play = newPlay();
  expect(tapBeat(play, song, mine[0], cfg)).toBe('perfect');
  expect(tapBeat(play, song, mine[0] + 0.05, cfg)).toBeNull();
  expect(play.strays).toBe(1);
  expect(passBeat(play, song, mine[1] + cfg.ok + 0.01, cfg)).toContain('miss');
});

it('phraseAt follows the song', () => {
  expect(phraseAt(song, 0)).toBe(0);
  expect(phraseAt(song, song.phrases[3].start)).toBe(3);
  expect(phraseAt(song, song.end + 5)).toBe(song.phrases.length - 1);
});

it('the music was made from this very song (if not: npx tsx scripts/skip-beat-music.ts)', () => {
  expect(MUSIC_KEY).toBe(songKey(song));
});
