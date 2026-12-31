/**
 * The music of the rhythm games, made with code from their own songs (components/minigames/songs.ts), so every cue and
 * every note you tap is on its exact sample. No samples, no recordings: everything here is synthesized.
 *
 *   npx tsx scripts/skip-beat-music.ts            every song
 *   npx tsx scripts/skip-beat-music.ts freya      only hers
 *
 * Writes originals/music/<name>.wav, from it the one the app plays (assets/music/<name>.m4a: compress-music.ts) and
 * src/components/minigames/beatMusic.generated.ts (what song each was made from; skipBeat.test.ts fails if one changed).
 *
 * The instruments and the cues are shared (`synth`, lib/beat-synth.ts); each song has its own arrangement: drums, bass and chords all along,
 * each scene with its own instruments and its cue (Finn's "hup", his jumps on the boxes…), and an accent on every note that's
 * yours, so the music answers when you're on time. A scene used in another song keeps its cue: that's how you know it.
 */
import { readFileSync, writeFileSync } from 'fs';
import path from 'path';
import { newSong, Song, songKey } from '../src/components/minigames/beatLogic';
import { BeatScene, SongId, SONGS } from '../src/components/minigames/songs';
import { save, sin, synth, Synth } from './lib/beat-synth';

// ==== Never Skip a Beat: the whole gym, brass and a walking bass ====
function gym(song: Song, { put, kick, snare, clap, hat, stick, crash, bass, pluck, bell, lead, brass, hup, fly, block, whip, beep, shutter, drop, boing }: Synth) {
  // ---- the tune: F G Em Am, a bar each ----
  const ROOT = [41, 43, 40, 45];
  const CHORD = [[65, 69, 72], [67, 71, 74], [64, 67, 71], [69, 72, 76]];
  /** the melody, a bar of [beat, note, beats] over each chord */
  const TUNE: [number, number, number][][] = [
    [[0, 72, 0.7], [1, 72, 0.4], [1.5, 74, 0.4], [2.5, 76, 0.9]],
    [[0, 74, 0.7], [1, 71, 0.4], [1.5, 74, 0.4], [2.5, 79, 0.9]],
    [[0, 76, 0.7], [1, 74, 0.4], [1.5, 71, 0.4], [2.5, 67, 0.9]],
    [[0, 69, 0.7], [1, 72, 0.4], [1.5, 76, 0.4], [2.5, 74, 0.9]],
  ];
  /** how full each scene is: the class is nearly empty, so you hear the pattern you have to repeat */
  const BAND: Partial<Record<BeatScene, { drums: 'full' | 'light' | 'clap'; chords: boolean; tune: boolean; walk?: boolean }>> = {
    plates: { drums: 'full', chords: true, tune: false },
    copy: { drums: 'light', chords: false, tune: false },
    rematch: { drums: 'full', chords: true, tune: false, walk: true },
    rope: { drums: 'clap', chords: true, tune: true },
    selfie: { drums: 'light', chords: true, tune: false },
    tread: { drums: 'full', chords: false, tune: false, walk: true },
  };

  const beat0 = song.phrases[0].beat;
  for (let i = 0; i < 4; i++) stick(i * beat0, i === 0);

  let bar = 0;
  song.phrases.forEach((p, pi) => {
    const T = (b: number) => p.start + b * p.beat;
    const band = BAND[p.scene]!;
    const key = p.remix ? 2 : 0;
    const opens = pi === 0 || song.phrases[pi - 1].scene !== p.scene;
    if ((opens && !p.remix) || (p.remix && !song.phrases[pi - 1].remix)) crash(p.start);
    for (let b = 0; b < p.beats; b += 4, bar++) {
      const c = bar % 4;
      const root = ROOT[c] + key;
      const chord = CHORD[c].map((m) => m + key);
      const full = band.drums === 'full' || p.remix;
      for (let q = 0; q < 4; q++) {
        const t = T(b + q);
        if (full || q % 2 === 0) kick(t, full ? 1 : 0.8);
        if (q % 2) (band.drums === 'clap' ? clap : snare)(t, full ? 1 : 0.6);
        hat(t, 0.7);
        hat(T(b + q + 0.5), 1, full && q === 3);
        // bass: octaves on the off-beats, or walking up
        const up = band.walk ? [0, 7, 9, 7][q] : 0;
        bass(t, root + up, p.beat * 0.45);
        if (full) bass(T(b + q + 0.5), root + (band.walk ? up : 12), p.beat * 0.35, 0.75);
        if (band.chords) chord.forEach((m) => pluck(T(b + q + 0.5), m, 0.62));
      }
      if (band.tune || (p.remix && p.scene !== 'copy')) TUNE[c].forEach(([q, m, len]) => lead(T(b + q), m + key, len * p.beat, p.remix ? 0.6 : 0.8));
      // a fill into the next scene
      if (b + 4 >= p.beats && song.phrases[pi + 1]?.scene !== p.scene && !p.remix) for (const q of [3, 3.25, 3.5, 3.75]) snare(T(b + q), 0.3 + (q - 3) * 0.5);
    }
    const chordAt = (n: number) => CHORD[(bar - Math.ceil(p.beats / 4) + Math.floor(n / 4)) % 4].map((m) => m + key);
    p.calls.forEach((c, i) => {
      const t = T(c);
      if (p.scene === 'plates') { hup(t, 57 + i * 3 + key); fly(t, 2 * p.beat); }
      else if (p.scene === 'copy') { block(t, 72 + key + [0, 4, 7][i]); bell(t, 60 + key + [0, 4, 7][i], 0.7); }
      else if (p.scene === 'rematch') { hup(t, 50 + i * 4 + key); bell(t, 69 + key + i * 2, 0.6); }
      else if (p.scene === 'selfie') beep(t);
      else if (p.scene === 'tread') drop(t);
      else if (p.scene === 'rope') { hup(t, 62 + key); hup(t + p.beat / 2, 66 + key); }
    });
    if (p.scene === 'rematch') fly(T(0), p.notes[0] * p.beat, true);
    p.notes.forEach((n, i) => {
      const t = T(n);
      const chord = chordAt(n);
      if (p.scene === 'plates') { brass(t, chord); put(t, 0.5, (x) => 0.16 * (sin(523 * x) + 0.6 * sin(1410 * x)) * Math.exp(-x * 9)); }
      else if (p.scene === 'copy') { block(t, 84 + key + [0, 4, 7][i]); bell(t, 72 + key + [0, 4, 7][i], 1.1); clap(t, 0.6); }
      else if (p.scene === 'rematch') { brass(t, chord.map((m) => m - 12)); clap(t, 1.2); kick(t, 0.5); }
      else if (p.scene === 'rope') { whip(t, Math.min(1, n - (p.notes[i - 1] ?? n - 2)) * p.beat); bell(t, chord[i % 3] + 12, 0.9); }
      else if (p.scene === 'selfie') { shutter(t); beep(t, true); brass(t, chord, 0.8); }
      else boing(t, chord[i % 3]);
    });
  });
  // and it ends: C (D in the remix's key), on the beat
  crash(song.end);
  kick(song.end);
  brass(song.end, [62, 66, 69, 74], 1.2);
  bass(song.end, 38, 1.2);
  [74, 78, 81, 86].forEach((m, i) => bell(song.end + i * 0.06, m, 0.9));
}

// ==== Freya: house, A minor, four on the floor ====
function freya(song: Song, s: Synth) {
  const { kick, clap, hat, snare, stick, crash, bass, bell, lead, brass, organ, pad, hup, fly, down, thud, clang, box, boing, shake, beep } = s;
  // Am F C G, a bar each
  const ROOT = [45, 41, 48, 43];
  const CHORD = [[64, 69, 72], [65, 69, 72], [64, 67, 72], [62, 67, 71]];
  /** where the organ plays: the house push */
  const STABS = [0, 0.75, 1.5, 2.5, 3.25];
  const TUNE: [number, number, number][][] = [
    [[0, 76, 0.4], [0.75, 76, 0.4], [1.5, 72, 0.6], [2.5, 74, 0.4], [3, 76, 0.7]],
    [[0, 77, 0.4], [0.75, 76, 0.4], [1.5, 72, 0.6], [2.5, 69, 1]],
    [[0, 79, 0.4], [0.75, 76, 0.4], [1.5, 72, 0.6], [2.5, 74, 0.4], [3, 76, 0.7]],
    [[0, 74, 0.4], [0.75, 74, 0.4], [1.5, 71, 0.6], [2.5, 67, 1]],
  ];
  /** each exercise takes the band somewhere else; the boxes nearly stop it, so you hear the rhythm you have to jump */
  const BAND: Partial<Record<BeatScene, { kick: 'four' | 'half'; clap: boolean; hats: boolean; organ: boolean; pad: boolean; bass: 'off' | 'long' }>> = {
    plates: { kick: 'four', clap: true, hats: true, organ: true, pad: false, bass: 'off' },
    pushups: { kick: 'four', clap: false, hats: true, organ: false, pad: true, bass: 'off' },
    medball: { kick: 'four', clap: true, hats: true, organ: true, pad: true, bass: 'off' },
    squat: { kick: 'four', clap: true, hats: false, organ: false, pad: true, bass: 'long' },
    boxes: { kick: 'half', clap: false, hats: true, organ: false, pad: true, bass: 'long' },
    shaker: { kick: 'four', clap: true, hats: false, organ: true, pad: false, bass: 'off' },
  };
  for (let i = 0; i < 4; i++) stick(i * song.phrases[0].beat, i === 0);
  let bar = 0;
  song.phrases.forEach((p, pi) => {
    const T = (b: number) => p.start + b * p.beat;
    const band = BAND[p.scene]!;
    const key = p.remix ? 2 : 0;
    const before = song.phrases[pi - 1];
    const next = song.phrases[pi + 1];
    if (!before || (!p.remix && before.scene !== p.scene) || (p.remix && !before.remix) || (!before.practice && !before.notes.length)) crash(p.start);
    const first = bar;
    for (let b = 0; b < p.beats; b += 4, bar++) {
      const c = bar % 4;
      const root = ROOT[c] + key;
      const chord = CHORD[c].map((m) => m + key);
      const quiet = p.scene === 'boxes' && b === 0;
      for (let q = 0; q < 4; q++) {
        if (band.kick === 'four' || q % 2 === 0) kick(T(b + q), quiet ? 0.7 : 1);
        if ((band.clap || p.remix) && q % 2) clap(T(b + q), 0.9);
        if (band.hats) hat(T(b + q), 0.5);
        hat(T(b + q + 0.5), 0.9, true);
        if (band.bass === 'off') { bass(T(b + q + 0.5), root, p.beat * 0.42, 1.05); if (q === 3) bass(T(b + q + 0.75), root + 12, p.beat * 0.2, 0.7); }
      }
      if (band.bass === 'long') { bass(T(b), root, p.beat * 1.4); bass(T(b + 2), root + (quiet ? 0 : 7), p.beat * 1.2, 0.8); }
      if (band.organ || (p.remix && !quiet)) for (const q of STABS) organ(T(b + q), chord, 0.8);
      if (band.pad) pad(p.start + b * p.beat, chord.map((m) => m - 12), 4 * p.beat, p.beat);
      // the tune: kept for the song, all along (but not over the boxes' rhythm)
      if (!p.practice && !p.demo && p.scene !== 'boxes') TUNE[c].forEach(([q, m, len]) => lead(T(b + q), m + key, len * p.beat, 0.55));
      if (b + 4 >= p.beats && next && next.scene !== p.scene && !p.remix) for (const q of [3, 3.25, 3.5, 3.75]) snare(T(b + q), 0.25 + (q - 3) * 0.5);
    }
    const chordAt = (n: number) => CHORD[(first + Math.floor(n / 4)) % 4].map((m) => m + key);
    const step = [0, 3, 7];
    // the song is about to start: a roll that grows, and four beeps
    if (!p.practice && !p.notes.length) { for (let q = 0; q < 4; q += 0.25) snare(T(q), 0.15 + q * 0.17); [0, 1, 2, 3].forEach((q) => beep(T(q), q === 3)); }
    p.calls.forEach((c, i) => {
      const t = T(c);
      if (p.scene === 'plates') { hup(t, 57 + i * 3 + key); fly(t, 2 * p.beat); }
      else if (p.scene === 'pushups') { if (p.calls.length === 3) { hup(t, 52 + i * 2 + key); if (i === 0) down(t, 57 + key); } else down(t, 57 + key); }
      else if (p.scene === 'medball') { hup(t, 57 + key); fly(t, (p.notes[i] - c) * p.beat); }
      else if (p.scene === 'squat') { down(t, 50 + key); thud(t, 0.7); }
      else if (p.scene === 'boxes') { boing(t, 57 + key + step[i]); box(t, 69 + key + step[i]); }
      else if (p.scene === 'shaker') { beep(t); hup(t, 57 + i * 3 + key); }
    });
    // ("aaand…", before the flex)
    if (p.scene === 'shaker' && p.notes.length) { beep(T(5), true); for (const q of [5, 5.25, 5.5, 5.75]) snare(T(q), 0.3 + (q - 5) * 0.5); }
    p.notes.forEach((n, i) => {
      const t = T(n);
      const chord = chordAt(n);
      if (p.scene === 'plates') { brass(t, chord); clang(t); }
      else if (p.scene === 'pushups') { hup(t, 64 + key); bell(t, chord[i % 3] + 12, 0.9); clap(t, 0.7); }
      else if (p.scene === 'medball') { thud(t, 1.1); bell(t, chord[i % 3] + 12, 0.8); }
      else if (p.scene === 'squat') { brass(t, chord, 0.9); clang(t); }
      else if (p.scene === 'boxes') { boing(t, 69 + key + step[i]); thud(t, 0.8); bell(t, 81 + key + step[i], 0.9); }
      else if (p.scene === 'shaker') {
        if (i < 3) { shake(t); bell(t, chord[i] + 12, 0.6); }
        else { brass(t, [...chord, chord[0] + 12], 1.1); crash(t); }
      }
    });
  });
  // and it ends: A minor's bright side (its key two up in the mix), on the beat
  const e = song.end;
  crash(e); kick(e); clap(e); organ(e, [59, 62, 66, 71], 1.4, 0.7); brass(e, [59, 66, 71, 74], 1); bass(e, 47, 1.2);
  [71, 74, 78, 83].forEach((m, i) => bell(e + i * 0.06, m, 0.9));
}

// ==== out to the files ====
const root = path.join(__dirname, '..');
const GENERATED = path.join(root, 'src/components/minigames/beatMusic.generated.ts');
/** how each song is played, and its file's name */
const PLAYED: Record<SongId, { play: (song: Song, s: Synth) => void; file: string }> = { gym: { play: gym, file: 'skip-beat' }, freya: { play: freya, file: 'beat-freya' } };

function make(id: SongId) {
  const song = newSong(id);
  const s = synth(song.end);
  PLAYED[id].play(song, s);
  save(PLAYED[id].file, s.out);
  return songKey(song);
}

const only = process.argv[2] as SongId | undefined;
if (only && !(only in SONGS)) throw new Error(`no song: ${only}`);
// (the ones not made again keep the song they were made from)
const was = (id: string) => readFileSync(GENERATED, 'utf8').match(new RegExp(`${id}: \\{ key: '(\\d+)'`))?.[1] ?? '';
const keys = (Object.keys(PLAYED) as SongId[]).map((id) => [id, !only || only === id ? make(id) : was(id)] as const);
writeFileSync(GENERATED, `// Made by scripts/skip-beat-music.ts. Don't edit by hand.
import type { SongId } from './songs';
/** each song's music, and the song it was made from (beatLogic.ts songKey) */
export const BEAT_MUSIC: Record<SongId, { key: string; file: number }> = {
${keys.map(([id, key]) => `  ${id}: { key: '${key}', file: require('../../../assets/music/${PLAYED[id].file}.m4a') },`).join('\n')}
};
`);
