/**
 * The music of Never Skip a Beat, made with code from the game's own song (beatLogic.ts newSong + balance.ts), so every
 * cue and every note you tap is on its exact sample. No samples, no recordings: everything here is synthesized.
 *
 *   npx tsx scripts/skip-beat-music.ts
 *
 * Writes originals/music/skip-beat.wav, from it the one the app plays (assets/music/skip-beat.m4a: compress-music.ts) and
 * src/components/minigames/beatMusic.generated.ts (what song it was made from; skipBeat.test.ts fails if the song changed).
 *
 * What's in it: drums, bass and chords all along, each scene with its own instruments, the cue of each scene (Finn's
 * "hup", Ren's calls, Kenji's count, the rope, the phone's beeps, the thing dropping on the treadmill), and an accent
 * on every note that's yours, so the music answers when you're on time.
 */
import { mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import { BeatScene, newSong, songKey } from '../src/components/minigames/beatLogic';
import { BASE } from '../src/game/balance';
import { mulberry32 } from '../src/game/rng';
import { compress } from './compress-music';

const SR = 22050;
const TAIL = 2.2;
const cfg = BASE.playables.skipBeat;
const song = newSong(cfg);
const out = new Float32Array(Math.ceil((song.end + TAIL) * SR));
const rnd = mulberry32(7);
const noise = Float32Array.from({ length: SR }, () => rnd() * 2 - 1);
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const TAU = Math.PI * 2;

/** adds f(seconds into it) from exactly `t`, for `len` seconds */
function put(t: number, len: number, f: (x: number, i: number) => number) {
  const at = Math.round(t * SR);
  const n = Math.min(Math.round(len * SR), out.length - at);
  for (let i = 0; i < n; i++) out[at + i] += f(i / SR, i) * Math.min(1, (n - i) / 60);
}
/** a soft square / triangle / sine at a phase */
const sq = (p: number, duty = 0.5) => Math.tanh(6 * (Math.sin(TAU * p) + (0.5 - duty) * 2)) * 0.8;
const tri = (p: number) => (2 / Math.PI) * Math.asin(Math.sin(TAU * p));
const sin = (p: number) => Math.sin(TAU * p);

// ---- drums ----
const kick = (t: number, v = 1) => put(t, 0.26, (x) => v * 0.85 * sin(48 * x + 4.2 * (1 - Math.exp(-x * 32))) * Math.exp(-x * 13));
const snare = (t: number, v = 1) => put(t, 0.2, (x, i) => v * (0.38 * noise[(i * 1 + 900) % SR] * Math.exp(-x * 24) + 0.3 * sin(185 * x) * Math.exp(-x * 26)));
const clap = (t: number, v = 1) => put(t, 0.2, (x, i) => v * 0.42 * (noise[i % SR] - noise[(i + 1) % SR]) * (Math.exp(-x * 26) + 0.7 * Math.exp(-Math.abs(x - 0.012) * 500)));
const hat = (t: number, v = 1, open = false) => put(t, open ? 0.16 : 0.05, (x, i) => v * 0.13 * (noise[(i * 3) % SR] - noise[(i * 3 + 3) % SR]) * Math.exp(-x * (open ? 22 : 85)));
const stick = (t: number, hi = false) => put(t, 0.07, (x) => 0.5 * (sin((hi ? 2100 : 1600) * x) + 0.4 * sin((hi ? 3350 : 2600) * x)) * Math.exp(-x * 75));
const crash = (t: number) => put(t, 1.1, (x, i) => 0.17 * (noise[(i * 2) % SR] - noise[(i * 2 + 5) % SR]) * Math.exp(-x * 4.2));

// ---- notes ----
const bass = (t: number, m: number, len: number, v = 1) => put(t, len, (x) => v * 0.3 * (tri(hz(m) * x) + 0.45 * sq(hz(m) * x, 0.35)) * Math.min(1, x * 300) * Math.exp(-x * 3.5));
const pluck = (t: number, m: number, v = 1) => put(t, 0.32, (x) => v * 0.13 * (sq(hz(m) * x, 0.3) + 0.6 * tri(hz(m) * 2 * x)) * Math.exp(-x * 13));
const bell = (t: number, m: number, v = 1) => put(t, 0.7, (x) => v * 0.2 * (sin(hz(m) * x) + 0.45 * sin(hz(m) * 4 * x) * Math.exp(-x * 18)) * Math.exp(-x * 6.5));
const lead = (t: number, m: number, len: number, v = 1) => put(t, len, (x) => v * 0.14 * sq(hz(m) * x + 0.006 * sin(5.5 * x) * Math.min(1, x * 4), 0.25) * Math.min(1, x * 200) * Math.exp(-x * 2.2));
const brass = (t: number, ms: number[], v = 1) => ms.forEach((m) => put(t, 0.34, (x) => v * 0.13 * (sq(hz(m) * x, 0.4) + sq(hz(m) * 1.006 * x, 0.4)) * Math.min(1, x * 260) * Math.exp(-x * 8)));

// ---- the cues ----
/** "hup!": a voice-like chirp up */
const hup = (t: number, m: number) => put(t, 0.17, (x) => { const f = hz(m); const p = f * x + f * 1.4 * x * x; return 0.42 * (sin(p) + 0.5 * sin(2 * p) + 0.25 * sin(3 * p)) * Math.min(1, x * 160) * Math.exp(-x * 15); });
/** something flying: a whistle that falls onto its beat */
const fly = (t: number, len: number, up = false) => put(t, len, (x) => { const k = x / len; const f = up ? 500 + 700 * k : 1250 - 650 * k; return 0.045 * sin(f * x) * Math.sin(Math.PI * k); });
const block = (t: number, m: number, v = 1) => put(t, 0.12, (x) => v * 0.5 * (sin(hz(m) * x) + 0.5 * sin(hz(m) * 2.76 * x) * Math.exp(-x * 60)) * Math.exp(-x * 32));
/** the rope: a swish that ends on its beat, and the rope on the floor */
const whip = (t: number, len: number) => {
  const from = t - len;
  let low = 0;
  put(from, len, (x, i) => { const k = x / len; low += (noise[(i * 2) % SR] - low) * (0.06 + 0.4 * k * k); return 0.3 * low * k * k * k; });
  put(t, 0.06, (x, i) => 0.32 * noise[(i + 300) % SR] * Math.exp(-x * 80));
};
const beep = (t: number, hi = false) => put(t, hi ? 0.2 : 0.11, (x) => 0.26 * (sin((hi ? 1760 : 1175) * x) + 0.25 * sin((hi ? 5280 : 3525) * x)) * Math.min(1, x * 500, Math.max(0, (hi ? 0.2 : 0.11) - x) * 200));
const shutter = (t: number) => { put(t, 0.035, (x, i) => 0.55 * noise[i % SR] * Math.exp(-x * 130)); put(t + 0.055, 0.05, (x, i) => 0.42 * noise[(i + 5000) % SR] * Math.exp(-x * 95)); };
/** a thing dropping on the treadmill */
const drop = (t: number) => put(t, 0.2, (x) => 0.42 * sin(420 * x - 700 * x * x) * Math.exp(-x * 14));
const boing = (t: number, m: number) => put(t, 0.3, (x) => 0.26 * sin(hz(m) * x + 260 * x * x + 0.12 * sin(24 * x)) * Math.min(1, x * 300) * Math.exp(-x * 9));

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
const BAND: Record<BeatScene, { drums: 'full' | 'light' | 'clap'; chords: boolean; tune: boolean; walk?: boolean }> = {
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
  const band = BAND[p.scene];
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

// loud, but never over the edge
let peak = 0;
for (let i = 0; i < out.length; i++) peak = Math.max(peak, Math.abs((out[i] = Math.tanh(out[i] * 1.05))));
const pcm = Buffer.alloc(44 + out.length * 2);
pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + out.length * 2, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(1, 22);
pcm.writeUInt32LE(SR, 24); pcm.writeUInt32LE(SR * 2, 28); pcm.writeUInt16LE(2, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(out.length * 2, 40);
for (let i = 0; i < out.length; i++) pcm.writeInt16LE(Math.round((out[i] / peak) * 0.89 * 32767), 44 + i * 2);
const root = path.join(__dirname, '..');
mkdirSync(path.join(root, 'originals/music'), { recursive: true });
writeFileSync(path.join(root, 'originals/music/skip-beat.wav'), pcm);
compress('skip-beat');
writeFileSync(path.join(root, 'src/components/minigames/beatMusic.generated.ts'), `// Made by scripts/skip-beat-music.ts. Don't edit by hand.
/** the song it was made from (beatLogic.ts songKey) */
export const MUSIC_KEY = '${songKey(song)}';
export const SKIP_BEAT_MUSIC: number = require('../../../assets/music/skip-beat.m4a');
`);
console.log(`${(out.length / SR).toFixed(1)} s, ${(pcm.length / 1e6).toFixed(1)} MB, peak before ${peak.toFixed(2)}`);
