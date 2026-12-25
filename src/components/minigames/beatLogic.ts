/**
 * Never Skip a Beat: the song as data, and how a tap is judged. Pure (no drawing, no clock of its own).
 *
 * The song is a row of phrases. In each one somebody gives the cue on the beat (`calls`) and you answer on
 * the beat (`notes`): Finn throws and Freya catches, Ren moves and the class repeats, Kenji counts and Kaede
 * smashes, a rope comes round and Finn jumps, things roll down Kenji's treadmill and he hops over them, a phone
 * counts down and Nia poses. Every scene opens with a phrase that plays itself (`demo`), then it's your turn, and
 * the remix at the end mixes them all, faster. The music is made from this very data (scripts/skip-beat-music.ts):
 * change the song or its speed and make it again (a test checks they match).
 */
import type { Balance } from '../../game/balance';
import { hash } from '../../game/rng';

export type BeatConfig = Balance['playables']['skipBeat'];
export type BeatScene = 'plates' | 'copy' | 'rematch' | 'rope' | 'tread' | 'selfie';

export interface Phrase {
  scene: BeatScene;
  /** seconds: when it starts, how long a beat is */
  start: number;
  beat: number;
  /** how many beats it lasts */
  beats: number;
  /** the beats of the cue, and the beats you tap on */
  calls: number[];
  notes: number[];
  /** it plays itself, to show the rhythm */
  demo: boolean;
  remix: boolean;
}

export interface Note {
  id: number;
  phrase: number;
  /** seconds */
  t: number;
  demo: boolean;
}

export interface Song {
  /** seconds of count-in before the first phrase */
  intro: number;
  phrases: Phrase[];
  notes: Note[];
  end: number;
}

type Bar = Pick<Phrase, 'scene' | 'beats' | 'calls' | 'notes'>;
/** Finn throws on `hup, hup`; one plate lands on 3, or two on 3 and 4 */
const plates = (two = false): Bar => ({ scene: 'plates', beats: 4, calls: two ? [0, 1] : [0], notes: two ? [2, 3] : [2] });
/** Ren's four beats, then the same ones for you */
const copy = (on: number[]): Bar => ({ scene: 'copy', beats: 8, calls: on, notes: on.map((x) => x + 4) });
/** one, two, smash on three; `slow`: he counts at half the speed */
const rematch = (slow = false): Bar => ({ scene: 'rematch', beats: slow ? 8 : 4, calls: slow ? [0, 2] : [0, 1], notes: slow ? [4] : [2] });

/** The rope comes round every two beats; `fast`: he calls "faster!" on 3 and then it's every beat */
const rope = (fast = false): Bar => ({ scene: 'rope', beats: 8, calls: fast ? [3] : [], notes: fast ? [2, 4, 5, 6] : [2, 4, 6] });
/** Something drops on the treadmill and is at his feet two beats later (it can come between two beats) */
const tread = (drops: number[], beats = 8): Bar => ({ scene: 'tread', beats, calls: drops, notes: drops.map((x) => x + 2) });
/** 3, 2, 1, pose; with fewer numbers the phone stops counting and you do it in your head */
const selfie = (numbers = 3): Bar => ({ scene: 'selfie', beats: 4, calls: [0, 1, 2].slice(0, numbers), notes: [3] });

const SCENES: Bar[][] = [
  [plates(), plates(), plates(), plates(true), plates(true)],
  [copy([0, 2]), copy([0, 1, 2]), copy([0, 1, 3])],
  [rematch(), rematch(), rematch(), rematch(true), rematch()],
  [rope(), rope(), rope(true)],
  [selfie(), selfie(), selfie(2), selfie(1)],
  [tread([0, 2, 4]), tread([0, 1.5, 4]), tread([0, 1, 2.5, 4])],
];
const REMIX: Bar[] = [
  plates(), rematch(), selfie(), plates(true), tread([0, 1.5], 4), rematch(), copy([0, 1, 2]), selfie(1), rope(true), rematch(true), plates(true), rematch(),
];

export function newSong(cfg: BeatConfig): Song {
  const beat = 60 / cfg.bpm;
  const intro = 4 * beat;
  let t = intro;
  const phrases: Phrase[] = [];
  const add = (bar: Bar, b: number, demo: boolean, remix: boolean) => {
    phrases.push({ ...bar, start: t, beat: b, demo, remix });
    t += bar.beats * b;
  };
  for (const scene of SCENES) scene.forEach((bar, i) => add(bar, beat, i === 0, false));
  for (const bar of REMIX) add(bar, 60 / cfg.remixBpm, false, true);
  const notes = phrases.flatMap((p, i) => p.notes.map((n) => ({ phrase: i, t: p.start + n * p.beat, demo: p.demo }))).map((n, id) => ({ ...n, id }));
  return { intro, phrases, notes, end: t };
}

/** What the music has to match: every cue, note and phrase to the millisecond */
export const songKey = (song: Song) => String(hash('beat', ...song.phrases.flatMap((p) => [p.scene, ...[p.start, p.beat, ...p.calls, 99, ...p.notes].map((x) => Math.round(x * 1000))]), Math.round(song.end * 1000)));

/** Which phrase is on at `t` (the first one during the count-in, the last one after the end) */
export function phraseAt(song: Song, t: number): number {
  let i = 0;
  while (i < song.phrases.length - 1 && t >= song.phrases[i + 1].start) i++;
  return i;
}

export type Hit = 'perfect' | 'ok' | 'miss';
export interface Play {
  /** what happened to each note, and when (note id → …) */
  hits: Record<number, { hit: Hit; at: number }>;
  /** taps on nothing */
  strays: number;
}
export const newPlay = (): Play => ({ hits: {}, strays: 0 });

/** Time goes on: the demo's notes play themselves, and yours that went by untouched are missed. Returns what's new. */
export function passBeat(play: Play, song: Song, t: number, cfg: BeatConfig): Hit[] {
  const out: Hit[] = [];
  for (const n of song.notes) {
    if (play.hits[n.id]) continue;
    if (n.t > t) break;
    if (n.demo) play.hits[n.id] = { hit: 'perfect', at: n.t };
    else if (t - n.t > cfg.ok) play.hits[n.id] = { hit: 'miss', at: t };
    else continue;
    out.push(play.hits[n.id].hit);
  }
  return out;
}

/** A tap: the closest note of yours it can reach. null = nothing there (it counts against you, except while a scene shows itself) */
export function tapBeat(play: Play, song: Song, t: number, cfg: BeatConfig): Hit | null {
  let best: Note | null = null;
  for (const n of song.notes) if (!n.demo && !play.hits[n.id] && Math.abs(n.t - t) <= cfg.ok && (!best || Math.abs(n.t - t) < Math.abs(best.t - t))) best = n;
  if (!best) {
    if (t >= song.intro && !song.phrases[phraseAt(song, t)].demo) play.strays += 1;
    return null;
  }
  const hit: Hit = Math.abs(best.t - t) <= cfg.perfect ? 'perfect' : 'ok';
  play.hits[best.id] = { hit, at: t };
  return hit;
}

export type Verdict = 'superb' | 'ok' | 'again';

/** 0–1: a perfect is worth 1, an ok `okWorth`, and every tap on nothing takes `strayCost` off */
export function beatScore(play: Play, song: Song, cfg: BeatConfig): number {
  const mine = song.notes.filter((n) => !n.demo);
  const got = mine.reduce((s, n) => s + (play.hits[n.id]?.hit === 'perfect' ? 1 : play.hits[n.id]?.hit === 'ok' ? cfg.okWorth : 0), 0);
  return Math.max(0, (got - play.strays * cfg.strayCost) / mine.length);
}

export const verdict = (score: number, cfg: BeatConfig): Verdict => (score >= cfg.superb ? 'superb' : score >= cfg.pass ? 'ok' : 'again');
