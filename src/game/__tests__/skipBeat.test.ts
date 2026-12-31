/** The rhythm games: each song's shape and how taps are judged */
import { looped } from '../../components/minigames/BeatLane';
import { beatScore, endOf, hearts, learning, newPlay, newSong, passBeat, phraseAt, settle, skipPractice, songKey, tapBeat, tryOf, turns, verdict } from '../../components/minigames/beatLogic';
import { BEAT_MUSIC } from '../../components/minigames/beatMusic.generated';
import { SongId, SONGS } from '../../components/minigames/songs';
import { BASE } from '../balance';
import { mulberry32 } from '../rng';

const cfg = BASE.playables.skipBeat;
describe.each(Object.keys(SONGS) as SongId[])('%s', (id) => {
  const song = newSong(id);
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
  const mine = song.notes.filter((n) => !n.demo && !n.practice).map((n) => n.t);
  const practice = song.notes.filter((n) => !n.demo && n.practice).map((n) => n.t);

  it('a minute or so; every scene shows itself first (after its title), the remix never does', () => {
    const long = song.end - (song.phrases.find((p) => !p.practice)!.start - song.intro);
    expect(long).toBeGreaterThan(55);
    expect(long).toBeLessThan(105);
    const first = new Set<string>();
    for (const p of song.phrases) {
      if (!p.notes.length) {
        // a title: nothing to tap, right before its scene shows itself, or before the song
        expect(first.has(p.scene)).toBe(!p.practice);
        expect(p.demo).toBe(true);
        continue;
      }
      if (!p.remix && !first.has(p.scene)) expect(p.demo).toBe(true);
      else expect(p.demo).toBe(false);
      first.add(p.scene);
    }
    expect(new Set(song.phrases.filter((p) => p.remix).map((p) => p.scene))).toEqual(first);
  });

  it('two notes are never so close that a tap could mean either', () => {
    for (let i = 1; i < song.notes.length; i++) expect(song.notes[i].t - song.notes[i - 1].t).toBeGreaterThan(cfg.ok * 2);
  });

  it('every note on the beat: superb; a bit late: ok; nothing: try again', () => {
    expect(run(mine).v).toBe('superb');
    expect(run(mine.map((t) => t + 0.11)).v).toBe('ok');
    expect(run([]).v).toBe('again');
  });

  it.each([1.5, 2, 3, 4, 6, 8, 10])('tapping %s times a second whatever comes loses', (rate) => {
    const taps = Array.from({ length: Math.floor(song.end * rate) }, (_, i) => i / rate);
    expect(run(taps).v).toBe('again');
  });

  it('tapping at random loses', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const rnd = mulberry32(seed);
      const taps: number[] = [];
      for (let t = 0; t < song.end; t += 0.15 + rnd() * 0.7) taps.push(t);
      expect(run(taps).v).toBe('again');
    }
  });

  it('a tap on nothing loses the note that was about to come, not the ones after', () => {
    const play = newPlay();
    expect(tapBeat(play, song, mine[0] - 0.25, cfg)).toBeNull();
    expect(play.strays).toBe(1);
    expect(tapBeat(play, song, mine[0], cfg)).toBeNull();
    passBeat(play, song, mine[1] - cfg.ok, cfg);
    expect(song.notes.filter((n) => !n.practice && play.hits[n.id]?.hit === 'miss')).toHaveLength(1);
    expect(tapBeat(play, song, mine[1], cfg)).toBe('perfect');
  });

  it('a tap that comes too late only loses its own note', () => {
    const play = newPlay();
    passBeat(play, song, mine[0] + 0.2, cfg);
    expect(tapBeat(play, song, mine[0] + 0.2, cfg)).toBeNull();
    expect(play.strays).toBe(0);
    expect(tapBeat(play, song, mine[1], cfg)).toBe('perfect');
  });

  it('tapping along while a scene shows itself costs nothing', () => {
    const demo = song.notes.filter((n) => n.demo).map((n) => n.t);
    expect(run([0.5, ...demo, ...mine]).play.strays).toBe(0);
  });

  it('a note counts once, and one that went by is missed', () => {
    const play = newPlay();
    expect(tapBeat(play, song, mine[0], cfg)).toBe('perfect');
    // (your finger bouncing costs nothing; tapping again does)
    expect(tapBeat(play, song, mine[0] + 0.05, cfg)).toBeNull();
    expect(play.strays).toBe(0);
    expect(tapBeat(play, song, mine[0] + 0.12, cfg)).toBeNull();
    expect(play.strays).toBe(1);
    expect(passBeat(play, song, mine[1] + cfg.ok + 0.01, cfg)).toContain('miss');
  });

  it('help with when to tap only in what shows itself and what you practise', () => {
    const helped = song.phrases.filter((p, i) => !p.demo && learning(song, i));
    expect(new Set(helped.map((p) => p.scene))).toEqual(new Set(song.phrases.map((p) => p.scene)));
    expect(helped.some((p) => p.remix)).toBe(false);
    // (with a practice: all of it and nothing after)
    if (practice.length) expect(helped).toEqual(song.phrases.filter((p) => p.practice && !p.demo));
  });

  it('the practice comes first and never counts', () => {
    if (!practice.length) return;
    expect(Math.max(...practice)).toBeLessThan(mine[0]);
    expect(run(mine).v).toBe('superb');
    expect(run([...practice, ...practice.map((t) => t + 0.3), ...mine]).v).toBe('superb');
    expect(run(practice).v).toBe('again');
  });

  it('what goes on is told in order, and your turn before your first note', () => {
    const all = turns(song);
    for (let i = 1; i < all.length; i++) {
      expect(all[i].t).toBeGreaterThan(all[i - 1].t);
      expect(all[i].turn).not.toBe(all[i - 1].turn);
    }
    for (const n of song.notes) expect(all.filter((x) => x.t <= n.t).pop()!.turn).toMatch(n.demo ? /watch/ : n.practice ? /practice/ : /yours/);
  });

  it('phraseAt follows the song', () => {
    expect(phraseAt(song, 0)).toBe(0);
    expect(phraseAt(song, song.phrases[3].start)).toBe(3);
    expect(phraseAt(song, song.end + 5)).toBe(song.phrases.length - 1);
  });

  it('a scene never asks for a tap sooner than a beat after it appears (two, in a song with its practice)', () => {
    song.phrases.forEach((p, i) => {
      if (p.notes.length && song.phrases[i - 1]?.scene !== p.scene) expect(p.notes[0]).toBeGreaterThanOrEqual(practice.length ? 2 : 1);
    });
  });

  it('the remix stays four seconds in each scene', () => {
    if (!practice.length) return;
    const remix = song.phrases.filter((p) => p.remix);
    let from = 0;
    remix.forEach((p, i) => {
      if (remix[i + 1]?.scene === p.scene) return;
      expect(endOf(p) - remix[from].start).toBeCloseTo(4);
      from = i + 1;
    });
  });

  it('the practice: three tries of each exercise, and one that goes wrong comes again until it goes right', () => {
    if (!practice.length) return;
    const play = newPlay();
    const tries = song.phrases.map((_, i) => i).filter((i) => tryOf(play, song, i));
    expect(tries).toHaveLength(18);
    const [a, b] = tries;
    const notes = (i: number) => song.notes.filter((n) => n.phrase === i);
    const end = (i: number) => endOf(song.phrases[i]);
    expect(hearts(play, song, a)).toEqual({ got: 0, of: 3 });
    // you let it go by
    passBeat(play, song, end(a) + 0.3, cfg);
    expect(tryOf(play, song, a)).toBe('wrong');
    expect(settle(play, song, end(a) - 0.01)).toBeNull();
    expect(settle(play, song, end(a))).toBe(song.phrases[a].start);
    expect([play.again, tryOf(play, song, a)]).toEqual([a, 'going']);
    // right, but with a tap on nothing
    tapBeat(play, song, song.phrases[a].start + 0.05, cfg);
    for (const n of notes(a)) tapBeat(play, song, n.t, cfg);
    passBeat(play, song, end(a), cfg);
    expect(settle(play, song, end(a))).toBe(song.phrases[a].start);
    // right
    for (const n of notes(a)) tapBeat(play, song, n.t, cfg);
    expect(hearts(play, song, a)).toEqual({ got: 1, of: 3 });
    expect(settle(play, song, end(a))).toBeNull();
    expect(play.again).toBeUndefined();
    expect(hearts(play, song, b)).toEqual({ got: 1, of: 3 });
    expect(play.strays).toBe(0);
  });

  it('skipping goes to the next exercise, the last one to the song, and nothing in between counts as missed', () => {
    const play = newPlay();
    if (!practice.length) return expect(skipPractice(play, song, 0)).toBeNull();
    let t = 0;
    const seen: string[] = [];
    for (let to = skipPractice(play, song, t); to !== null; to = skipPractice(play, song, t)) {
      t = to;
      seen.push(song.phrases[phraseAt(song, t)].scene);
      expect(passBeat(play, song, t, cfg)).toEqual([]);
      expect(settle(play, song, t)).toBeNull();
    }
    expect(seen).toEqual(['pushups', 'medball', 'squat', 'boxes', 'shaker', 'plates']);
    expect(song.phrases[phraseAt(song, t)].practice).toBe(false);
    for (const at of mine) tapBeat(play, song, at, cfg);
    expect(verdict(beatScore(play, song, cfg), cfg)).toBe('superb');
  });

  it('on the bar, a try that comes again is followed and preceded by itself, with no gaps', () => {
    const all = turns(song);
    song.phrases.forEach((p, i) => {
      expect(looped(song, all, i, false, false)).toBe(all);
      if (!p.practice || p.demo) return;
      for (const [again, wrong] of [[false, true], [true, true], [true, false]]) {
        const parts = looped(song, all, i, again, wrong);
        for (let k = 1; k < parts.length; k++) expect(parts[k].t).toBeGreaterThan(parts[k - 1].t);
        const at = (t: number) => parts.filter((x) => x.t <= t + 1e-6).pop()!.turn;
        const own = all.filter((x) => x.t <= p.start + 1e-6).pop()!.turn;
        const len = endOf(p) - p.start;
        expect(at(p.start)).toBe(own);
        if (wrong) expect(at(p.start + len)).toBe(own);
        if (again) expect(at(p.start - len)).toBe(own);
      }
    });
  });

  it("the practice finds out how late your taps get here, and the song doesn't count it", () => {
    if (!practice.length) return;
    for (const late of [-0.05, 0.05, 0.1, 0.14]) {
      const { play, v } = run([...practice, ...mine].map((t) => t + late));
      expect(play.delay).toBeCloseTo(late, 1);
      expect(v).toBe('superb');
    }
    // (nothing learnt from taps all over the place that would make them good)
    expect(Math.abs(run(practice.map((t, i) => t + (i % 2 ? 0.15 : -0.15))).play.delay)).toBeLessThanOrEqual(cfg.maxDelay);
  });

  it('the music was made from this very song (if not: npx tsx scripts/skip-beat-music.ts)', () => {
    expect(BEAT_MUSIC[id].key).toBe(songKey(song));
  });
});
