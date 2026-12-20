/**
 * A lo-fi night loop, made from code (no samples): electric piano chords, a sine bass, soft drums, a bell melody,
 * vinyl crackle. Everything wraps around the end so the file loops without a seam.
 *
 *   npx tsx scripts/compose-night-song.ts [seed] [out.mp3]
 */
import { writeFileSync } from 'node:fs';

const SR = 44100;
const BPM = 78;
const SPB = 60 / BPM; // seconds per beat
const BARS = 32;
const N = Math.round(BARS * 4 * SPB * SR);
const seed = Number(process.argv[2] ?? 7);
const out = process.argv[3] ?? 'assets/music/night-lofi-claude.mp3';

function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(seed);
const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);
const TAU = Math.PI * 2;

// buses (stereo), all written cyclically so tails wrap to the start
const bus = () => ({ L: new Float32Array(N), R: new Float32Array(N) });
const keys = bus();
const main = bus();
const send = bus(); // to the reverb
const duck = new Float32Array(N); // kick envelope, ducks the keys

function put(b: { L: Float32Array; R: Float32Array }, i: number, l: number, r: number) {
  const j = ((i % N) + N) % N;
  b.L[j] += l;
  b.R[j] += r;
}

/** swung beat position → seconds from the bar's start */
function swing(beat: number) {
  const whole = Math.floor(beat);
  const frac = beat - whole;
  const sw = frac === 0.5 ? 0.56 : frac === 0.25 ? 0.27 : frac === 0.75 ? 0.79 : frac;
  return (whole + sw) * SPB;
}
const at = (bar: number, beat: number, human = 0.006) =>
  Math.round((bar * 4 * SPB + swing(beat) + (rnd() * 2 - 1) * human) * SR);

// ---------- instruments ----------
function rhodes(start: number, midi: number, dur: number, vel: number) {
  const f = mtof(midi);
  const len = Math.round((dur + 1.4) * SR);
  const pan = ((midi % 7) / 6 - 0.5) * 0.5;
  for (let k = 0; k < len; k++) {
    const t = k / SR;
    let env = t < 0.004 ? t / 0.004 : Math.exp(-t * 1.9);
    if (t > dur) env *= Math.exp(-(t - dur) * 7);
    const idx = 1.6 * Math.exp(-t * 6) + 0.22;
    const ph = TAU * f * t * (1 + 0.0012 * Math.sin(TAU * 0.55 * (start / SR + t)));
    let s = Math.sin(ph + idx * Math.sin(ph)) + 0.14 * Math.sin(2 * ph) * Math.exp(-t * 4);
    s += 0.06 * Math.sin(7 * ph) * Math.exp(-t * 35);
    s *= env * vel * 0.11;
    const trem = 0.14 * Math.sin(TAU * 3.2 * (start / SR + t));
    put(keys, start + k, s * (1 - pan + trem), s * (1 + pan - trem));
    put(send, start + k, s * 0.25, s * 0.25);
  }
}

function bass(start: number, midi: number, dur: number, vel: number) {
  const f = mtof(midi);
  const len = Math.round((dur + 0.3) * SR);
  for (let k = 0; k < len; k++) {
    const t = k / SR;
    let env = Math.min(1, t / 0.012) * Math.exp(-t * 0.9);
    if (t > dur) env *= Math.exp(-(t - dur) * 25);
    const ph = TAU * f * t;
    const s = Math.tanh(1.6 * (Math.sin(ph) + 0.28 * Math.sin(2 * ph))) * env * vel * 0.3;
    put(main, start + k, s, s);
  }
}

function bell(start: number, midi: number, dur: number, vel: number) {
  const f = mtof(midi);
  const len = Math.round((dur + 2.5) * SR);
  for (let k = 0; k < len; k++) {
    const t = k / SR;
    let env = t < 0.003 ? t / 0.003 : 1;
    if (t > dur) env *= Math.exp(-(t - dur) * 3);
    const ph = TAU * f * t;
    const s =
      (Math.sin(ph) * Math.exp(-t * 1.6) +
        0.3 * Math.sin(2 * ph) * Math.exp(-t * 3) +
        0.1 * Math.sin(3.01 * ph) * Math.exp(-t * 6)) *
      env *
      vel *
      0.085;
    put(main, start + k, s * 0.9, s * 1.1);
    put(send, start + k, s * 0.55, s * 0.55);
  }
}

function kick(start: number, vel: number) {
  const len = Math.round(0.45 * SR);
  let ph = 0;
  for (let k = 0; k < len; k++) {
    const t = k / SR;
    const f = 45 + 85 * Math.exp(-t * 28);
    ph += (TAU * f) / SR;
    const env = Math.exp(-t * 7);
    const s = Math.tanh(2 * Math.sin(ph)) * env * vel * 0.42;
    put(main, start + k, s, s);
    const j = (((start + k) % N) + N) % N;
    duck[j] = Math.max(duck[j], Math.exp(-t * 6));
  }
}

let lp = 0;
function snare(start: number, vel: number) {
  const len = Math.round(0.25 * SR);
  let prev = 0;
  for (let k = 0; k < len; k++) {
    const t = k / SR;
    const n = rnd() * 2 - 1;
    const hp = n - prev; // brighten
    prev = n;
    lp += 0.35 * (hp - lp); // then soften (lo-fi)
    const noise = lp * Math.exp(-t * 16);
    const body = Math.sin(TAU * 185 * t) * Math.exp(-t * 30);
    const s = (noise * 0.9 + body * 0.5) * vel * 0.22;
    put(main, start + k, s * 0.95, s * 1.05);
    put(send, start + k, s * 0.15, s * 0.15);
  }
}

function hat(start: number, vel: number) {
  const len = Math.round(0.06 * SR);
  let prev = 0;
  for (let k = 0; k < len; k++) {
    const t = k / SR;
    const n = rnd() * 2 - 1;
    const s = (n - prev) * Math.exp(-t * 70) * vel * 0.05;
    prev = n;
    put(main, start + k, s * 1.1, s * 0.9);
  }
}

// ---------- the song ----------
// Dm9 – G13 – Cmaj9 – Am9
const CHORDS = [
  { root: 38, voicing: [53, 57, 60, 64], tones: [2, 5, 9, 0, 4] },
  { root: 43, voicing: [53, 57, 59, 64], tones: [7, 2, 4] },
  { root: 36, voicing: [52, 55, 59, 62], tones: [0, 4, 7, 2] },
  { root: 45, voicing: [55, 59, 60, 64], tones: [9, 0, 4, 7] },
];
const SCALE = [69, 72, 74, 76, 79, 81, 84]; // A minor pentatonic, up high

const section = (bar: number) =>
  bar < 4 ? 'intro' : bar < 12 ? 'groove' : bar < 20 ? 'melodyA' : bar < 24 ? 'break' : 'melodyB';

for (let bar = 0; bar < BARS; bar++) {
  const c = CHORDS[bar % 4];
  const sec = section(bar);
  // keys: beat 1, a lighter re-hit on the and of 3
  c.voicing.forEach((m, i) => {
    rhodes(at(bar, 0) + i * Math.round(0.012 * SR), m, SPB * 2.2, 0.8 + rnd() * 0.15);
    if (sec !== 'intro') rhodes(at(bar, 2.5) + i * Math.round(0.01 * SR), m, SPB * 1.3, 0.45 + rnd() * 0.1);
  });
  // bass
  if (bar >= 2 && sec !== 'break') {
    bass(at(bar, 0, 0), c.root, SPB * 1.6, bar < 4 ? 0.6 : 1);
    bass(at(bar, 2.5), c.root + (bar % 2 ? 7 : 12), SPB * 0.9, 0.7);
    if (bar % 4 === 3) bass(at(bar, 3.5), c.root + 10, SPB * 0.4, 0.6);
  }
  // drums
  if (sec !== 'intro') {
    if (sec !== 'break') {
      kick(at(bar, 0, 0.002), 1);
      kick(at(bar, 2.5, 0.004), 0.8);
      if (bar % 4 === 3) kick(at(bar, 3.75), 0.55);
      snare(at(bar, 1), 0.9 + rnd() * 0.1);
      snare(at(bar, 3), 0.9 + rnd() * 0.1);
      if (rnd() < 0.3) snare(at(bar, 3.75), 0.25);
    }
    for (let e = 0; e < 8; e++) hat(at(bar, e / 2), (e % 2 ? 0.5 : 0.9) * (0.7 + rnd() * 0.3));
  }
}

// melody: 2-bar phrases, A A' B A, on 8th-note slots
type Note = { slot: number; midi: number; len: number };
function phrase(bar0: number): Note[] {
  const notes: Note[] = [];
  let idx = 2 + Math.floor(rnd() * 3);
  const onsetP = [0.9, 0.2, 0.55, 0.35, 0.6, 0.25, 0.5, 0.15, 0.85, 0.2, 0.5, 0.35, 0.55, 0.2, 0.1, 0.05];
  for (let s = 0; s < 16; s++) {
    if (rnd() > onsetP[s]) continue;
    idx = Math.max(0, Math.min(SCALE.length - 1, idx + Math.round((rnd() * 2 - 1) * 2)));
    let midi = SCALE[idx];
    if (s % 8 === 0) {
      // strong beat: nearest chord tone
      const tones = CHORDS[(bar0 + Math.floor(s / 8)) % 4].tones;
      const ok = SCALE.filter((m) => tones.includes(m % 12));
      midi = ok.reduce((a, b) => (Math.abs(b - midi) < Math.abs(a - midi) ? b : a), ok[0]);
      idx = SCALE.indexOf(midi);
    }
    notes.push({ slot: s, midi, len: 1 });
  }
  notes.forEach((n, i) => (n.len = Math.min(3, (notes[i + 1]?.slot ?? 16) - n.slot)));
  if (notes.length) notes[notes.length - 1].len = 4;
  return notes;
}
const A = phrase(0);
const A2 = A.map((n, i) => (i >= A.length - 2 ? { ...n, midi: SCALE[Math.max(0, SCALE.indexOf(n.midi) - 1)] } : n));
const B = phrase(2);
const B2 = phrase(2);
function playPhrase(p: Note[], bar0: number, vel = 1) {
  for (const n of p) {
    const bar = bar0 + Math.floor(n.slot / 8);
    bell(at(bar, (n.slot % 8) / 2), n.midi, (n.len / 2) * SPB, vel * (0.8 + rnd() * 0.2));
  }
}
[A, A2, B, A].forEach((p, i) => playPhrase(p, 12 + i * 2));
playPhrase(A, 20, 0.6);
playPhrase(B2.filter((_, i) => i % 2 === 0), 22, 0.6);
[A, A2, B2, A2].forEach((p, i) => playPhrase(p, 24 + i * 2));

// ---------- reverb (Freeverb-ish, run twice round the loop so its tail wraps) ----------
function reverb(inp: Float32Array, spread: number) {
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map((d) => ({
    buf: new Float32Array(d + spread),
    i: 0,
    store: 0,
  }));
  const aps = [556, 441, 341, 225].map((d) => ({ buf: new Float32Array(d + spread), i: 0 }));
  const o = new Float32Array(N);
  for (let pass = 0; pass < 2; pass++) {
    for (let n = 0; n < N; n++) {
      const x = inp[n] * 0.015;
      let y = 0;
      for (const c of combs) {
        const v = c.buf[c.i];
        c.store = v * 0.6 + c.store * 0.4; // damping
        c.buf[c.i] = x + c.store * 0.86;
        c.i = (c.i + 1) % c.buf.length;
        y += v;
      }
      for (const a of aps) {
        const v = a.buf[a.i];
        a.buf[a.i] = y + v * 0.5;
        a.i = (a.i + 1) % a.buf.length;
        y = v - y;
      }
      if (pass === 1) o[n] = y;
    }
  }
  return o;
}
const revL = reverb(send.L, 0);
const revR = reverb(send.R, 23);

// ---------- mix ----------
const L = new Float32Array(N);
const R = new Float32Array(N);
let fl = 0,
  fr = 0,
  hiss = 0,
  click = 0;
for (let n = 0; n < N; n++) {
  const d = 1 - 0.3 * duck[n];
  let l = main.L[n] + keys.L[n] * d + revL[n] * 1.1;
  let r = main.R[n] + keys.R[n] * d + revR[n] * 1.1;
  // vinyl: hiss + crackle
  hiss += 0.08 * (rnd() * 2 - 1 - hiss);
  if (rnd() < 0.00035) click = (rnd() * 2 - 1) * (0.04 + rnd() * 0.12);
  click *= 0.8;
  l += hiss * 0.02 + click;
  r += hiss * 0.02 + click * 0.8;
  // tape-ish: gentle low-pass + saturation
  fl += 0.55 * (l - fl);
  fr += 0.55 * (r - fr);
  L[n] = Math.tanh(fl * 1.3);
  R[n] = Math.tanh(fr * 1.3);
}
let peak = 0;
for (let n = 0; n < N; n++) peak = Math.max(peak, Math.abs(L[n]), Math.abs(R[n]));
const gain = 0.89 / peak;
if (process.env.STATS) { for (let b = 0; b < BARS; b += 4) { const s0 = Math.round(b * 4 * SPB * SR), s1 = Math.round((b + 4) * 4 * SPB * SR); let e = 0; for (let n = s0; n < s1; n++) e += (L[n] * gain) ** 2; console.log(`bars ${b}-${b + 3} rms ${(20 * Math.log10(Math.sqrt(e / (s1 - s0)))).toFixed(1)} dB`); } console.log("peak pre-gain", peak); }

// ---------- encode ----------
async function encode() {
const { Mp3Encoder } = await import('@breezystack/lamejs');
const enc = new Mp3Encoder(2, SR, 160);
const toI16 = (a: Float32Array) => Int16Array.from(a, (v) => Math.max(-32768, Math.min(32767, Math.round(v * gain * 32767))));
const iL = toI16(L);
const iR = toI16(R);
const chunks: Uint8Array[] = [];
for (let i = 0; i < N; i += 1152) {
  const c = enc.encodeBuffer(iL.subarray(i, i + 1152), iR.subarray(i, i + 1152));
  if (c.length) chunks.push(new Uint8Array(c));
}
const end = enc.flush();
if (end.length) chunks.push(new Uint8Array(end));
writeFileSync(out, Buffer.concat(chunks));
console.log(`${out}: ${(N / SR).toFixed(1)}s, seed ${seed}`);
}
encode();
