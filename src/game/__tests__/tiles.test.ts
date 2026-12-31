/** The falling tiles: each song can be played with two thumbs, and how taps, long ones and streaks are judged */
import { laneAt, LANES, newTilePlay, newTiles, passTiles, press, release, slide, Tile, tileConfig, TilePlay, tileScore, tilesKey, times } from '../../components/minigames/tileLogic';
import { TILE_MUSIC } from '../../components/minigames/tileMusic.generated';
import { TILE_SONGS, TileSongId } from '../../components/minigames/tileSongs';
import { verdict } from '../../components/minigames/beatLogic';
import { BASE } from '../balance';
import { mulberry32 } from '../rng';

const cfg = tileConfig(BASE);
describe.each(Object.keys(TILE_SONGS) as TileSongId[])('%s', (id) => {
  const song = newTiles(id);
  type Do = { t: number; f: (play: TilePlay, t: number) => void };
  const run = (todo: Do[], play = newTilePlay()) => {
    const q = [...todo].sort((a, b) => a.t - b.t);
    for (let t = 0; t <= song.end + 0.6; t += 0.01) {
      while (q.length && q[0].t <= t) { const d = q.shift()!; d.f(play, d.t); }
      passTiles(play, song, t, cfg);
    }
    return { play, v: verdict(tileScore(play, song, cfg), cfg) };
  };
  /** a finger for this tile, `late` seconds behind all along; `follow`: along its path, or it stays where it was */
  const finger = (n: Tile, late = 0, follow = true): Do[] => {
    const out: Do[] = [{ t: n.t + late, f: (p, t) => press(p, song, n.id, n.lane + 0.5, t, cfg) }];
    if (follow) for (let x = 0.02; x < n.hold; x += 0.02) out.push({ t: n.t + late + x, f: (p) => slide(p, n.id, laneAt(n, n.t + x) + 0.5) });
    out.push({ t: n.t + late + Math.max(0.06, n.hold - 0.05), f: (p, t) => release(p, song, n.id, t, cfg) });
    return out;
  };
  const sliding = song.tiles.filter((n) => n.path.length);

  it('about a minute and a half, starting slow; taps, long ones, slides, doubles and double slides', () => {
    expect(song.end).toBeGreaterThan(75);
    expect(song.end).toBeLessThan(105);
    const inPart = (k: number) => song.tiles.filter((n) => n.t >= song.parts[k].t - 0.001 && n.t < (song.parts[k + 1]?.t ?? Infinity) - 0.001);
    const rate = (k: number) => inPart(k).length / song.parts[k].bars;
    expect(rate(0)).toBeLessThan(rate(1));
    expect(inPart(0).some((n) => n.hold)).toBe(false);
    expect(sliding.length).toBeGreaterThan(8);
    expect(sliding.some((n) => sliding.some((m) => m !== n && m.t === n.t))).toBe(true);
  });

  it('two thumbs can play it: never three at once, slides never cross or run over a tap, and nothing too close in a lane', () => {
    for (let t = song.intro; t < song.end; t += 0.02) {
      const on = song.tiles.filter((n) => n.t <= t && t < n.t + Math.max(n.hold, 0.1));
      expect(on.length).toBeLessThanOrEqual(2);
      if (on.length === 2) expect(Math.abs(laneAt(on[0], t) - laneAt(on[1], t))).toBeGreaterThan(0.99);
    }
    for (const a of song.tiles) {
      for (const x of a.path) expect([0, 1, 2, 3].includes(x.lane) && x.at <= a.hold + 0.001).toBe(true);
      for (const b of song.tiles) {
        if (b.t <= a.t || Math.abs(laneAt(a, a.t + a.hold) - b.lane) > 0.5 || b.t < a.t + a.hold) continue;
        expect(b.t - a.t - a.hold).toBeGreaterThan(song.beat * (a.hold ? 0.49 : 0.74));
      }
    }
    // two sliding together: the one on the left stays on the left
    for (const a of sliding) for (const b of sliding) if (a.t === b.t && a.lane < b.lane) for (let x = 0; x < a.hold; x += 0.02) expect(laneAt(a, a.t + x)).toBeLessThan(laneAt(b, b.t + x));
  });

  it('on the beat and along the paths: superb, all in a row; the same with a phone that is late; nothing: try again', () => {
    const { play, v } = run(song.tiles.flatMap((n) => finger(n)));
    expect(v).toBe('superb');
    expect(tileScore(play, song, cfg)).toBe(1);
    expect(play.streak).toBe(song.tiles.length + song.tiles.filter((n) => n.hold).length);
    const late = run(song.tiles.flatMap((n) => finger(n, 0.1)));
    expect(late.v).toBe('superb');
    expect(late.play.delay).toBeCloseTo(0.1, 2);
    expect(run([]).v).toBe('again');
  });

  it('a slide you do not follow is lost and breaks the streak; a finger that wanders a little is fine', () => {
    const far = sliding.find((n) => n.path.some((x) => Math.abs(x.lane - n.lane) > 1))!;
    const still = run(finger(far, 0, false)).play;
    expect(still.holds[far.id].how).toBe('lost');
    expect(still.streak).toBe(0);
    const off = finger(far).map((d, i, all) => (i && i < all.length - 1 ? { t: d.t, f: (p: TilePlay) => slide(p, far.id, laneAt(far, d.t) + 0.5 + 0.6 * Math.sin(d.t * 9)) } : d));
    expect(run(off).play.holds[far.id].how).toBe('done');
  });

  it('a long one let go too soon is lost, a moment before its end is fine, and held for too long too', () => {
    const n = song.tiles.find((x) => x.hold)!;
    const until = (end: number) => run([...finger(n).slice(0, -1).filter((d) => d.t < end), { t: end, f: (p, t) => release(p, song, n.id, t, cfg) }]).play.holds[n.id].how;
    expect(until(n.t + n.hold / 2)).toBe('lost');
    expect(until(n.t + n.hold - cfg.letGo + 0.02)).toBe('done');
    expect(until(n.t + n.hold + 1)).toBe('done');
  });

  it('a tap in an empty lane breaks the streak; before the song it is free', () => {
    const play = newTilePlay();
    const [n] = song.tiles;
    expect(press(play, song, 1, 0.5, 0.3, cfg)).toBeNull();
    expect(play.strays).toBe(0);
    expect(press(play, song, 1, n.lane + 0.5, n.t, cfg)).toBe('perfect');
    expect(play.streak).toBe(1);
    expect(press(play, song, 2, ((n.lane + 2) % LANES) + 0.5, n.t, cfg)).toBeNull();
    expect([play.streak, play.strays]).toEqual([0, 1]);
  });

  it.each([2, 4, 6, 8, 10])('every lane tapped %s times a second loses, and so does tapping at random', (rate) => {
    const tap = (t: number, lane: number, f: number): Do[] => [{ t, f: (p, at) => press(p, song, f, lane + 0.5, at, cfg) }, { t: t + 0.04, f: (p, at) => release(p, song, f, at, cfg) }];
    const all: Do[] = [];
    const some: Do[] = [];
    const rnd = mulberry32(rate);
    for (let t = 0; t < song.end; t += 1 / rate) {
      for (let l = 0; l < LANES; l++) all.push(...tap(t, l, l));
      some.push(...tap(t + rnd() / rate / 2, Math.floor(rnd() * LANES), 9));
    }
    expect(run(all).v).toBe('again');
    expect(run(some).v).toBe('again');
  });

  it('points count more the longer the streak, up to a limit', () => {
    expect([0, 9, 10, 25, 30, 999].map((n) => times(n, cfg))).toEqual([1, 1, 2, 3, 4, 4]);
  });

  it('people who are not exact still win (±50 ms, one tile in twenty forgotten)', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const r = mulberry32(seed);
      const g = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
      expect(run(song.tiles.filter(() => r() > 0.05).flatMap((n) => finger(n, 0.05 + 0.05 * g()))).v).not.toBe('again');
    }
  });

  it('the music was made from this very song (if not: npx tsx scripts/tiles-music.ts)', () => {
    expect(TILE_MUSIC[id].key).toBe(tilesKey(song));
  });
});
