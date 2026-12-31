/**
 * Every sound effect of the game (src/sound.ts), from free samples: each is one or more samples, tuned, one after another.
 * Writes originals/sfx/<name>.wav, and scripts/compress-music.ts makes what the app plays from them.
 *
 *   npx tsx scripts/make-sounds.ts
 *
 * The samples are in sound-samples/ (this computer only: Kenney and OpenGameArt are CC0, OtoLogic is CC BY 4.0, and
 * soundeffect-lab and maou are free to use in a game, not to hand out as they are). To only make the light versions again, compress-music.ts is enough.
 */
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';
import { compressSounds } from './compress-music';

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'originals/sfx');

/** sample, semitones up from how it was recorded, when it starts (s), how loud, how long it rings (s) */
type Note = [sample: string, semi: number, at: number, gain: number, ring: number];

const SEL = 'kenney:select_002';
const CHIME = 'oto:Angel08-2(Chime-High-Short)';
const DING = 'oto:Onoma-Ding04-2(Short)';
const POP = 'oto:Onoma-Pop04-2(Mid-Dry)';
const BELL = 'oto:Bell_Accent07-5(High-Short)';

/** What you do and what happens */
const SOUNDS: Record<string, Note[]> = {
  tap: [[SEL, 0, 0, 0.7, 0.1]],
  back: [[SEL, -1, 0, 0.6, 0.1], [SEL, -6, 0.07, 0.6, 0.12]],
  // (a filter, a tab, one of two: one low, soft pop, as you tap them many times in a row)
  toggle: [[POP, -10, 0, 0.35, 0.12]],
  cant: [[SEL, -12, 0, 0.8, 0.12], [SEL, -12, 0.11, 0.8, 0.12]],
  pick: [['oto:Inspiration04-1(High)', -7, 0, 0.6, 0.35]],
  boss: [['maou:magical10', 0, 0, 0.8, 2]],
  like: [['sel:puyon1', 3, 0, 0.8, 0.2]],
  save: [['sel:peta1', 0, 0, 0.8, 0.2]],
  bad: [['sel:puyon1', -8, 0, 0.8, 0.3], ['sel:puyon1', -13, 0.13, 0.7, 0.4]],
  lift: [['sel:nyu1', 0, 0, 0.6, 0.22]],
  over: [['kenney:tick_001', 0, 0, 0.6, 0.05]],
  drop: [['sel:card-put1', 0, 0, 0.7, 0.17]],
  buy: [['oga:sfx_coin_double2', 0, 0, 0.45, 0.33], [DING, 0, 0.08, 0.4, 0.6]],
  refresh: [['sel:card-pick1', 0, 0, 0.5, 0.6]],
  pack: [['sel:pa1', 0, 0, 0.7, 0.2], ['sel:kira2', 0, 0.12, 0.4, 1.4]],
  card: [[BELL, -4, 0, 0.5, 0.5]],
  use: [['maou:magical05', 0, 0, 0.5, 0.95]],
  beaten: [[CHIME, 1, 0, 0.5, 1], [CHIME, 5, 0.1, 0.5, 1], [CHIME, 8, 0.2, 0.5, 1], [CHIME, 13, 0.3, 0.55, 1.6]],
  won: [[CHIME, 1, 0, 0.5, 1.4], [CHIME, 5, 0.1, 0.5, 1.4], [CHIME, 8, 0.2, 0.5, 1.4], [CHIME, 13, 0.3, 0.55, 2], [DING, 12, 0.42, 0.35, 0.8], ['sel:kira2', 0, 0.4, 0.45, 1.7]],
  lost: [[CHIME, 1, 0, 0.5, 1], [CHIME, -2, 0.22, 0.5, 1.1], [CHIME, -6, 0.44, 0.55, 1.8]],
  star: [['sel:eye-shine2', 0, 0, 0.6, 1.1]],
  // picking the phone up (PickupPanels): it buzzes on the table, the hand takes it, turns it over, and it comes at you
  buzz: [['se:anime/buun1', 12, 0, 0.7, 0.15], ['se:anime/buun1', 12, 0.2, 0.7, 0.18]],
  grab: [['se:battle/whip-gesture1', 0, 0, 0.6, 0.3], ['se:various/mobile-phone-put1', 5, 0.08, 0.8, 0.25]],
  flip: [['se:battle/punch-swing1', 0, 0, 0.7, 0.14], ['se:battle/whip-gesture1', 4, 0.04, 0.5, 0.25]],
  comes: [['se:battle/wepon-swing1', 0, 0, 0.7, 0.55]],
  // falling asleep (AsleepPanels): it slips out of your hand, falls whistling, and lands on your face
  slip: [['se:anime/slide1', 0, 0, 0.6, 0.4]],
  fall: [['se:anime/hyun1', 0, 0, 0.6, 1.35]],
  bonk: [['se:anime/wood-fish1', 0, 0, 1, 0.35], ['se:various/desk-hit1', 0, 0, 0.7, 0.4], ['se:various/smartphone-fall1', 0, 0.05, 0.6, 0.6]],
  bossRush: [[DING, -5, 0, 0.6, 0.35], [DING, -8, 0.12, 0.6, 0.4], [DING, -12, 0.24, 0.6, 0.7]],
};

/** The notes a hit's numbers climb, in semitones (src/sound.ts, scoreStep: which one) */
export const SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14];
// (from each sample's own pitch to the C the scale starts on)
const POP_C = 72 - 78.5;
const BELL_C = 72 - 88.25;
/** A hit scoring: through a compressor, as one instrument */
const SCORING: Record<string, Note[]> = {
  // (soft and round, two low pops and a card laid down: the bright chimes are for beating the target)
  total: [[POP, POP_C - 12, 0, 0.5, 0.35], [POP, POP_C - 5, 0.09, 0.4, 0.4]],
  landed: [['sel:card-put1', -3, 0, 0.3, 0.17]],
  ...Object.fromEntries(
    SCALE.flatMap((s, i): [string, Note[]][] => [
      [`dopamine${i}`, [[POP, POP_C + s, 0, 0.75, 0.2]]],
      [`rush${i}`, [[BELL, BELL_C + s, 0, 0.6, 0.42]]],
      [`times${i}`, [[BELL, BELL_C + s, 0, 0.72, 0.42], [BELL, BELL_C + s - 12, 0, 0.72, 0.42]]],
    ]),
  ),
};

/** `se:<folder>/<name>`: a sample straight from soundeffect-lab-se (the others are in the picker's page) */
const fromFiles = (notes: Note[][]) =>
  Object.fromEntries(notes.flat().filter(([k]) => k.startsWith('se:')).map(([k]) => [k, { b64: fs.readFileSync(path.join(ROOT, 'sound-samples/soundeffect-lab-se', `${k.slice(3)}.mp3`)).toString('base64') }]));

/** A piece of one recording as it is: from when, how long (s), how loud, its loudest moment at most, and how long it takes to come in and to fade out (s) */
const CUTS = {
  // one card of a dealt pack
  scroll: { file: 'card-hand-out1', from: 0.055, for: 0.17, gain: 2.37, max: 0.375, rise: 0.004, fade: 0.05 },
  // clout you earn, as its crowns reach yours: one coin dropped, or a handful of them (src/sound.ts, cloutSound: which one)
  clout: { file: 'money-drop1', from: 0, for: 0.85, gain: 0.85, max: 0.75, rise: 0.0018, fade: 0.3 },
  cloutMany: { file: 'money1', from: 0.36, for: 1, gain: 2.06, max: 0.75, rise: 0.0018, fade: 0.35 },
};

async function main() {
  const b = await chromium.launch();
  const page = await b.newPage();
  // (it holds every sample, as SND)
  await page.goto(`file://${ROOT}/sound-samples/cashout-picker.html`);
  const cuts = Object.entries(CUTS).map(([name, c]) => ({ ...c, name, b64: fs.readFileSync(path.join(ROOT, 'sound-samples/soundeffect-lab-se/various', `${c.file}.mp3`)).toString('base64') }));
  const jobs = [...Object.entries(SOUNDS).map(([name, notes]) => ({ name, notes, scoring: false })), ...Object.entries(SCORING).map(([name, notes]) => ({ name, notes, scoring: true }))];
  const made = await page.evaluate(
    // (as text: tsx would put its own helpers in it)
    `(async (jobs, cuts, files) => {
      Object.assign(SND, files);
      const R = 44100;
      const bytes = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0)).buffer;
      const out = {};
      const done = (name, d, gain) => {
        let pk = 0;
        for (const v of d) pk = Math.max(pk, Math.abs(v));
        const g = pk > 0.8 ? (gain * 0.8) / pk : gain;
        const p = new Uint8Array(d.length * 2), w = new DataView(p.buffer);
        for (let i = 0; i < d.length; i++) w.setInt16(i * 2, d[i] * g * 32767, true);
        let z = '';
        for (let i = 0; i < p.length; i += 8192) z += String.fromCharCode(...p.subarray(i, i + 8192));
        out[name] = btoa(z);
      };
      for (const { name, notes, scoring } of jobs) {
        const dur = Math.max(...notes.map((n) => n[2] + n[4])) + 0.08;
        const C = new OfflineAudioContext(1, Math.ceil(dur * R), R);
        let to = C.destination;
        if (scoring) {
          const c = C.createDynamicsCompressor();
          c.threshold.value = -14; c.ratio.value = 4; c.attack.value = 0.002; c.release.value = 0.12;
          c.connect(C.destination);
          to = c;
        }
        for (const [k, semi, at, gain, ring] of notes) {
          if (!SND[k]) throw new Error('no sample ' + k);
          const a = await C.decodeAudioData(bytes(SND[k].b64));
          const d = a.getChannelData(0);
          let pk = 0, on = 0;
          for (const v of d) pk = Math.max(pk, Math.abs(v));
          while (Math.abs(d[on]) < pk * 0.08) on++;
          on = Math.max(0, on - 60);
          // every sample as loud as the others, from its first moment
          let e = 0;
          const m = Math.min(d.length - on, R * (scoring ? 0.15 : 0.12));
          for (let i = 0; i < m; i++) e += d[on + i] ** 2;
          const v = gain * Math.min(3, 0.16 / Math.sqrt(e / m));
          const s = C.createBufferSource();
          s.buffer = a;
          s.playbackRate.value = 2 ** (semi / 12);
          const g = C.createGain();
          g.gain.setValueAtTime(v, at);
          g.gain.setValueAtTime(v, at + ring * (scoring ? 0.35 : 0.4));
          g.gain.exponentialRampToValueAtTime(0.0008, at + ring);
          s.connect(g).connect(to);
          s.start(at, on / R);
          s.stop(at + ring + 0.02);
        }
        const o = (await C.startRendering()).getChannelData(0);
        // (the compressor answers 6 ms late)
        done(name, scoring ? o.subarray(265) : o, scoring ? 0.9 : 0.75);
      }
      for (const S of cuts) {
        const a = await new OfflineAudioContext(1, R, R).decodeAudioData(bytes(S.b64));
        const d = a.getChannelData(0).slice(Math.round(S.from * R), Math.round((S.from + S.for) * R));
        for (let i = 0; i < d.length; i++) d[i] = Math.max(-S.max, Math.min(S.max, d[i] * S.gain)) * Math.min(1, i / (S.rise * R)) * Math.min(1, (d.length - i) / (S.fade * R));
        const tail = new Float32Array(d.length + 0.06 * R);
        tail.set(d);
        done(S.name, tail, 1);
      }
      return out;
    })(${JSON.stringify(jobs)}, ${JSON.stringify(cuts)}, ${JSON.stringify(fromFiles([...Object.values(SOUNDS), ...Object.values(SCORING)]))})`,
  ) as Record<string, string>;
  await b.close();
  fs.mkdirSync(OUT, { recursive: true });
  for (const [name, b64] of Object.entries(made)) {
    const pcm = Buffer.from(b64, 'base64');
    const head = Buffer.alloc(44);
    head.write('RIFF', 0);
    head.writeUInt32LE(36 + pcm.length, 4);
    head.write('WAVEfmt ', 8);
    head.writeUInt32LE(16, 16);
    head.writeUInt16LE(1, 20);
    head.writeUInt16LE(1, 22);
    head.writeUInt32LE(44100, 24);
    head.writeUInt32LE(88200, 28);
    head.writeUInt16LE(2, 32);
    head.writeUInt16LE(16, 34);
    head.write('data', 36);
    head.writeUInt32LE(pcm.length, 40);
    fs.writeFileSync(path.join(OUT, `${name}.wav`), Buffer.concat([head, pcm]));
  }
  compressSounds();
}
void main();
