/**
 * The music of the falling tiles, made with code from their own songs (components/minigames/tileSongs.ts): every tile is a
 * note of the melody, on its exact sample.
 *
 *   npx tsx scripts/tiles-music.ts            every song
 *   npx tsx scripts/tiles-music.ts hana       only hers
 *
 * Writes originals/music/tiles-<id>.wav, from it assets/music/tiles-<id>.m4a, and tileMusic.generated.ts (what song each was
 * made from; tiles.test.ts fails if one changed). The instruments: lib/beat-synth.ts.
 */
import { readFileSync, writeFileSync } from 'fs';
import path from 'path';
import { newTiles, Tiles, tilesKey } from '../src/components/minigames/tileLogic';
import { TilePart, TILE_SONGS, TileSongId } from '../src/components/minigames/tileSongs';
import { save, synth, Synth } from './lib/beat-synth';

// ==== Hana: a slow swing in a cat café. Double bass, brushes, finger snaps, ukulele, marimba, a whistle and a choir of cats;
// nothing of Freya's (her house kick, claps, organ and synth) ====
function hana(song: Tiles, s: Synth) {
  const { mew, box8, marimba, upright, tock, brush, ride, snap, whistle, strum } = s;
  /** where the half beats go: swung */
  const LATE = 2 / 3;
  // C6 Am7 Dm7 G7, a bar each; and the bass walks to the next one
  const WALK = [[36, 40, 43, 46], [45, 43, 40, 37], [38, 41, 45, 44], [43, 41, 38, 35]];
  const CHORD = [[60, 64, 67, 69], [60, 64, 67, 69], [60, 62, 65, 69], [59, 62, 65, 67]];
  /** what a long note goes through when it changes lane */
  const SCALE = [[72, 76, 79, 81, 84, 88], [69, 72, 76, 79, 81, 84, 88], [69, 74, 77, 81, 84, 86], [67, 71, 74, 77, 79, 83, 86]];
  /** each part takes the band somewhere else; the break is only bass and snaps, so you hear the two long notes */
  const BAND: Record<TilePart['kind'], { bass: 'two' | 'walk'; ride: boolean; brush: boolean; snap: boolean; uke: 'long' | 'off' | null; cats: boolean }> = {
    slow: { bass: 'two', ride: false, brush: false, snap: true, uke: 'long', cats: false },
    taps: { bass: 'walk', ride: true, brush: true, snap: false, uke: 'off', cats: false },
    holds: { bass: 'two', ride: false, brush: true, snap: false, uke: 'long', cats: false },
    break: { bass: 'two', ride: false, brush: false, snap: true, uke: null, cats: false },
    doubles: { bass: 'walk', ride: true, brush: true, snap: true, uke: 'off', cats: true },
    all: { bass: 'walk', ride: true, brush: true, snap: true, uke: 'off', cats: true },
    end: { bass: 'two', ride: false, brush: false, snap: false, uke: 'long', cats: true },
  };
  const { beat } = song;
  // the count: snaps, and a cat
  for (let i = 0; i < 4; i++) snap(i * beat, i === 0 ? 1.3 : 1);
  mew(3 * beat, 1.1);
  song.parts.forEach((p, k) => {
    const band = BAND[p.kind];
    const key = p.kind === 'all' || p.kind === 'end' ? 2 : 0;
    for (let bar = 0; bar < p.bars; bar++) {
      const T = (b: number) => p.t + (bar * 4 + b) * beat;
      const c = bar % 4;
      const chord = CHORD[c].map((m) => m + key);
      for (let q = 0; q < 4; q++) {
        // (every beat, the first of the bar louder: the lines you see)
        if (p.kind !== 'end') tock(T(q), q === 0);
        if (band.bass === 'walk') upright(T(q), WALK[c][q] + key, beat * 0.95, 1);
        if (band.ride) { ride(T(q), 1); if (q % 2) ride(T(q + LATE), 0.75); }
        if (band.brush) brush(T(q), q % 2 ? 1.2 : 0.55);
        if (band.snap && q % 2) snap(T(q), 0.8);
        if (band.uke === 'off') strum(T(q + LATE), chord, q % 2 ? 0.8 : 0.55);
      }
      if (band.bass === 'two') { upright(T(0), WALK[c][0] + key, beat * 1.8, 1); upright(T(2), WALK[c][2] + key, beat * 1.5, 0.85); if (p.kind !== 'end') upright(T(3 + LATE), WALK[c][3] + key, beat * 0.3, 0.5); }
      if (band.uke === 'long') { strum(T(0), chord, 1); if (p.kind !== 'end') strum(T(2), chord, 0.6); }
      if (band.cats) [0, 2, 3].forEach((n) => mew(T(0), 0.24, chord[n] + 12, beat * 1.6));
      // into the next part: brushes in threes, and a cat who can't wait
      if (bar === p.bars - 1 && p.kind !== 'end') {
        for (let n = 0; n < 6; n++) brush(T(2 + n / 3), 0.5 + n * 0.17);
        mew(T(3), 0.9, 76 + (k % 3) * 3);
      }
    }
    // the tune is your tiles: marimba and music box; doubles, a chord and a cat; the long ones are whistled
    const end = p.t + p.bars * 4 * beat;
    const mine = song.tiles.filter((n) => n.t > p.t - 0.001 && n.t < end - 0.001);
    const said = new Set<string>();
    for (const n of mine) {
      if (said.has(`${n.t}:${n.midi}`)) continue;
      said.add(`${n.t}:${n.midi}`);
      const c = Math.floor((n.t - p.t + 0.001) / (4 * beat)) % 4;
      marimba(n.t, n.midi + key, 1.15);
      box8(n.t, n.midi + key, 0.8);
      if (!n.hold) {
        if (mine.some((x) => x !== n && x.t === n.t)) { strum(n.t, CHORD[c].map((m) => m + key), 1.3); marimba(n.t, n.midi + key - 12, 0.8); mew(n.t, 0.7, n.midi + key, 0.3); }
        continue;
      }
      // (it changes note where it changes lane: up to the right, down to the left)
      const notes = [{ at: 0, midi: n.midi }];
      let lane = n.lane;
      for (const to of n.path) {
        const was = notes[notes.length - 1].midi;
        const midi = (to.lane > lane ? SCALE[c].find((m) => m > was) : to.lane < lane ? [...SCALE[c]].reverse().find((m) => m < was) : was) ?? was;
        notes.push({ at: to.at, midi });
        lane = to.lane;
        if (to.at < n.hold - 0.03) box8(n.t + to.at, midi + key, 0.6);
      }
      whistle(n.t, n.hold, (x) => {
        let m = notes[0].midi;
        for (const { at, midi } of notes) m += (midi - m) * Math.min(1, Math.max(0, (x - at + 0.07) / 0.07));
        return m + key;
      }, 1);
    }
  });
  // and it ends on its own chord, on the beat, with the last word for the cats
  const e = song.end;
  strum(e, [62, 66, 69, 71, 74], 1.6); upright(e, 38, 1.6, 1.1); snap(e, 1.2);
  [74, 78, 81, 86].forEach((m, i) => { box8(e + i * 0.09, m, 0.9); marimba(e + i * 0.09, m, 0.6); });
  mew(e + beat, 1, 81, 0.45);
}

const PLAYED: Record<TileSongId, (song: Tiles, s: Synth) => void> = { hana };
const GENERATED = path.join(__dirname, '../src/components/minigames/tileMusic.generated.ts');
function make(id: TileSongId) {
  const song = newTiles(id);
  const s = synth(song.end);
  PLAYED[id](song, s);
  save(`tiles-${id}`, s.out);
  return tilesKey(song);
}
const only = process.argv[2] as TileSongId | undefined;
if (only && !(only in TILE_SONGS)) throw new Error(`no song: ${only}`);
// (the ones not made again keep the song they were made from)
const was = (id: string) => readFileSync(GENERATED, 'utf8').match(new RegExp(`${id}: \\{ key: '(\\d+)'`))?.[1] ?? '';
const keys = (Object.keys(PLAYED) as TileSongId[]).map((id) => [id, !only || only === id ? make(id) : was(id)] as const);
writeFileSync(GENERATED, `// Made by scripts/tiles-music.ts. Don't edit by hand.
import type { TileSongId } from './tileSongs';
/** each song's music, and the song it was made from (tileLogic.ts tilesKey) */
export const TILE_MUSIC: Record<TileSongId, { key: string; file: number }> = {
${keys.map(([id, key]) => `  ${id}: { key: '${key}', file: require('../../../assets/music/tiles-${id}.m4a') },`).join('\n')}
};
`);
