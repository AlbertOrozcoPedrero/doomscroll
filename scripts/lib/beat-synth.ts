/** What the music games' songs are made with (scripts/skip-beat-music.ts, scripts/tiles-music.ts): the instruments, all synthesized, and the way out to the files */
import { mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import { mulberry32 } from '../../src/game/rng';
import { compress } from '../compress-music';

const root = path.join(__dirname, '../..');
const SR = 22050;
const TAIL = 2.2;
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const TAU = Math.PI * 2;
/** a soft square / triangle / sine at a phase */
const sq = (p: number, duty = 0.5) => Math.tanh(6 * (Math.sin(TAU * p) + (0.5 - duty) * 2)) * 0.8;
const tri = (p: number) => (2 / Math.PI) * Math.asin(Math.sin(TAU * p));
export const sin = (p: number) => Math.sin(TAU * p);


/** Everything a song is played with, onto its own `out` (`end`: seconds of the song, without the tail) */
export function synth(end: number) {
  const out = new Float32Array(Math.ceil((end + TAIL) * SR));
  const rnd = mulberry32(7);
  const noise = Float32Array.from({ length: SR }, () => rnd() * 2 - 1);
  /** adds f(seconds into it) from exactly `t`, for `len` seconds */
  function put(t: number, len: number, f: (x: number, i: number) => number) {
    const at = Math.round(t * SR);
    const n = Math.min(Math.round(len * SR), out.length - at);
    for (let i = 0; i < n; i++) out[at + i] += f(i / SR, i) * Math.min(1, (n - i) / 60);
  }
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

  // ---- for Freya's house ----
  /** a house organ: short, round, a bit of click */
  const organ = (t: number, ms: number[], v = 1, len = 0.2) => ms.forEach((m) => put(t, len, (x) => v * 0.1 * (sin(hz(m) * x) + 0.7 * sin(hz(m) * 2 * x) + 0.45 * sin(hz(m) * 3 * x) + 0.5 * Math.exp(-x * 90) * sin(hz(m) * 6 * x)) * Math.min(1, x * 400) * Math.exp(-x * 7)));
  /** a warm pad that breathes with the kick */
  const pad = (t: number, ms: number[], len: number, beat: number, v = 1) => ms.forEach((m) => put(t, len, (x) => v * 0.045 * (tri(hz(m) * x) + tri(hz(m) * 1.004 * x)) * Math.min(1, x * 12) * Math.min(1, ((x / beat) % 1) * 2.2)));
  /** down you go: a note that slides down */
  const down = (t: number, m: number) => put(t, 0.24, (x) => 0.4 * (sin(hz(m) * x - 210 * x * x) + 0.3 * sin(2 * (hz(m) * x - 210 * x * x))) * Math.min(1, x * 200) * Math.exp(-x * 9));
  /** something heavy and soft: the medicine ball in your hands */
  const thud = (t: number, v = 1) => { put(t, 0.2, (x) => v * 0.6 * sin(95 * x + 2.2 * (1 - Math.exp(-x * 40))) * Math.exp(-x * 18)); put(t, 0.05, (x, i) => v * 0.2 * noise[(i + 700) % SR] * Math.exp(-x * 70)); };
  /** the bar and its plates */
  const clang = (t: number) => put(t, 0.5, (x) => 0.15 * (sin(523 * x) + 0.6 * sin(1410 * x) + 0.35 * sin(2230 * x)) * Math.exp(-x * 9));
  /** a wooden box on the floor */
  const box = (t: number, m: number) => { thud(t, 0.8); block(t, m, 0.9); };
  /** one shake of the shaker: there and back */
  const shake = (t: number) => { for (const [at, v] of [[0, 1], [0.07, 0.6]]) put(t + at, 0.075, (x, i) => v * 0.42 * (noise[(i * 3 + 90) % SR] - noise[(i * 3 + 95) % SR]) * Math.sin(Math.PI * Math.min(1, x / 0.075))); };

  // ---- Hana's: a small room, nothing electric ----
  /** a little "mew": up, and down again; `m`: sung on that note */
  const mew = (t: number, v = 1, m = 79, len = 0.34) => { let ph = 0; put(t, len, (x) => { const k = x / len; ph += (hz(m) * (0.8 + 0.2 * Math.min(1, k * 6) - 0.12 * Math.max(0, k - 0.6) / 0.4) * (1 + 0.012 * Math.sin(38 * x))) / SR; const open = Math.sin(Math.PI * Math.min(1, k * 1.1)); return v * 0.17 * (sin(ph) + 0.7 * open * sin(2 * ph) + 0.45 * open * sin(3 * ph) + 0.2 * open * sin(4 * ph)) * Math.min(1, x * 45) * (1 - k) ** 0.6; }); };
  /** a music box: high, clean and long */
  const box8 = (t: number, m: number, v = 1) => put(t, 1.1, (x) => v * 0.17 * (sin(hz(m) * x) + 0.35 * sin(hz(m) * 3 * x) * Math.exp(-x * 14) + 0.2 * sin(hz(m) * 6.2 * x) * Math.exp(-x * 40)) * Math.min(1, x * 900) * Math.exp(-x * 4.2));
  /** a wooden marimba */
  const marimba = (t: number, m: number, v = 1) => put(t, 0.5, (x) => v * 0.3 * (sin(hz(m) * x) * Math.exp(-x * 9) + 0.35 * sin(hz(m) * 3.93 * x) * Math.exp(-x * 34) + 0.12 * sin(hz(m) * 9.2 * x) * Math.exp(-x * 80)) * Math.min(1, x * 1500));
  /** a double bass, plucked */
  const upright = (t: number, m: number, len: number, v = 1) => put(t, len, (x, i) => v * (0.5 * (sin(hz(m) * x + 0.02 * Math.exp(-x * 30)) + 0.5 * sin(hz(m) * 2 * x) * Math.exp(-x * 7) + 0.45 * sin(hz(m) * 3 * x) * Math.exp(-x * 9) + 0.3 * sin(hz(m) * 5 * x) * Math.exp(-x * 14)) * Math.exp(-x * 3) + 0.05 * noise[i % SR] * Math.exp(-x * 160)) * Math.min(1, x * 400));
  /** a small wood block: the beat, also on a phone's little speaker */
  const tock = (t: number, one = false) => put(t, 0.09, (x) => (one ? 0.42 : 0.24) * (sin((one ? 1180 : 880) * x) + 0.4 * sin((one ? 1950 : 1460) * x)) * Math.min(1, x * 3000) * Math.exp(-x * 55));
  /** brushes on a snare, and on a cymbal */
  const brush = (t: number, v = 1) => put(t, 0.2, (x, i) => v * 0.16 * (noise[(i * 2 + 40) % SR] - 0.6 * noise[(i * 2 + 42) % SR]) * Math.min(1, x * 45) * Math.exp(-x * 17));
  const ride = (t: number, v = 1) => put(t, 0.4, (x, i) => v * (0.05 * (noise[(i * 3 + 7) % SR] - noise[(i * 3 + 10) % SR]) * Math.exp(-x * 26) + 0.03 * (sin(3170 * x) + sin(4310 * x) + sin(5230 * x)) * Math.exp(-x * 9)));
  const snap = (t: number, v = 1) => put(t, 0.12, (x, i) => v * (0.3 * (noise[(i + 300) % SR] - noise[(i + 302) % SR]) * Math.exp(-x * 90) + 0.3 * sin(1750 * x) * Math.exp(-x * 70)));
  /** somebody whistling: for the long notes, gliding to the next one */
  const whistle = (t: number, len: number, at: (x: number) => number, v = 1) => { let ph = 0; put(t, len, (x, i) => { ph += (hz(at(x)) * (1 + 0.006 * Math.sin(35 * x) * Math.min(1, x * 3))) / SR; return v * (0.16 * sin(ph) + 0.02 * sin(2 * ph) + 0.012 * noise[i % SR]) * Math.min(1, x * 25) * Math.min(1, (len - x) * 18); }); };
  /** a ukulele's strum, string after string */
  const strum = (t: number, notes: number[], v = 1) => notes.forEach((m, k) => put(t + k * 0.011, 0.45, (x) => v * 0.085 * (tri(hz(m) * x) + 0.5 * sin(hz(m) * 2 * x) + 0.3 * sin(hz(m) * 3 * x) * Math.exp(-x * 20)) * Math.min(1, x * 900) * Math.exp(-x * 8)));
  return { out, mew, box8, marimba, upright, tock, brush, ride, snap, whistle, strum, put, kick, snare, clap, hat, stick, crash, bass, pluck, bell, lead, brass, hup, fly, block, whip, beep, shutter, drop, boing, organ, pad, down, thud, clang, box, shake };
}
export type Synth = ReturnType<typeof synth>;

/** originals/music/<file>.wav, and from it the one the app plays */
export function save(file: string, out: Float32Array) {
  // loud, but never over the edge
  let peak = 0;
  for (let i = 0; i < out.length; i++) peak = Math.max(peak, Math.abs((out[i] = Math.tanh(out[i] * 1.05))));
  const pcm = Buffer.alloc(44 + out.length * 2);
  pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + out.length * 2, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(1, 22);
  pcm.writeUInt32LE(SR, 24); pcm.writeUInt32LE(SR * 2, 28); pcm.writeUInt16LE(2, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(out.length * 2, 40);
  for (let i = 0; i < out.length; i++) pcm.writeInt16LE(Math.round((out[i] / peak) * 0.89 * 32767), 44 + i * 2);
  mkdirSync(path.join(root, 'originals/music'), { recursive: true });
  writeFileSync(path.join(root, `originals/music/${file}.wav`), pcm);
  compress(file);
  console.log(`${file}: ${(out.length / SR).toFixed(1)} s, peak before ${peak.toFixed(2)}`);
}
