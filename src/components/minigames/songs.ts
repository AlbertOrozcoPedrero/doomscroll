/**
 * The songs of the rhythm games, as data: which scenes each one has, their rhythms and the speed. A scene (Finn's plates,
 * Freya's push-ups…) belongs to nobody's song: any song can use any of them, which is what the remixes are for.
 *
 *   freya   Freya's own (the menu's Music games): practise six gym exercises, then the song: all of them in a row,
 *           and again mixed and faster
 *   gym     Never Skip a Beat: the whole fitness category. For playable ads (off for now), and for the category's remix
 *
 * Freya's scenes open with a bar of nothing (`title`): its name and what to do are on screen (SkipBeat.tsx TITLE).
 * Then comes a phrase that plays itself. A rhythm that's new later in a scene must be told by its cue
 * (`calls`), never a surprise, and in a song with its practice a scene never asks for a tap sooner than two beats after
 * it appears (`opens`; in the others, one). A new song: its scenes here, its music in scripts/skip-beat-music.ts (then run it), its
 * drawing in SkipBeat.tsx SCENE.
 */
import type { Phrase } from './beatLogic';

export type BeatScene = 'plates' | 'copy' | 'rematch' | 'rope' | 'tread' | 'selfie' | 'pushups' | 'squat' | 'medball' | 'boxes' | 'shaker';
export type Bar = Pick<Phrase, 'scene' | 'beats' | 'calls' | 'notes'>;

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

/** Nothing to do yet: time to read what this scene is, or that the song starts */
export const title = (scene: BeatScene): Bar => ({ scene, beats: 4, calls: [], notes: [] });

/** Down on 1, up on 2; `hold`: Finn counts one, two, three, and up only on 4 */
const pushups = (hold = false): Bar => ({ scene: 'pushups', beats: 4, calls: hold ? [0, 1, 2] : [0, 2], notes: hold ? [3] : [1, 3] });
/** Down on the beat, up between two beats */
const squat = (): Bar => ({ scene: 'squat', beats: 4, calls: [0, 2], notes: [1.5, 3.5] });
/** Finn passes the ball and it's there a beat later */
const medball = (): Bar => ({ scene: 'medball', beats: 4, calls: [0, 2], notes: [1, 3] });
/** One pass, and then he doesn't stop: half a beat each */
const faster = (): Bar => ({ scene: 'medball', beats: 8, calls: [2, 4, 5, 6, 7], notes: [3, 4.5, 5.5, 6.5, 7.5] });
/** A bar as a scene opens with it: only its second half, so there are two beats at least to see where you are */
const opens = (bar: Bar): Bar => ({ ...bar, calls: bar.calls.slice(1), notes: bar.notes.slice(1) });
/** Finn jumps up the three boxes in a rhythm, then she does it in the same one */
const boxes = (on: [number, number, number]): Bar => ({ scene: 'boxes', beats: 8, calls: on, notes: on.map((x) => x + 4) });
/** Ready, set: shake, shake, shake… and flex */
const shaker = (): Bar => ({ scene: 'shaker', beats: 8, calls: [0, 1], notes: [2, 3, 4, 6] });

export interface SongDef {
  /** beats a minute: all of it, then the mix at the end */
  bpm: number;
  remixBpm: number;
  /** the first phrase of each scene with notes plays itself */
  scenes: Bar[][];
  /** with it, `scenes` are only practice (nothing counts, with help all along, and each try repeats until you get it right) and this is the song: everything in a row, without help */
  song?: Bar[];
  remix: Bar[];
}

export const SONGS = {
  gym: {
    bpm: 112,
    remixBpm: 136,
    scenes: [
      [plates(), plates(), plates(), plates(true), plates(true)],
      [copy([0, 2]), copy([0, 1, 2]), copy([0, 1, 3])],
      [rematch(), rematch(), rematch(), rematch(true), rematch()],
      [rope(), rope(), rope(true)],
      [selfie(), selfie(), selfie(2), selfie(1)],
      [tread([0, 2, 4]), tread([0, 1.5, 4]), tread([0, 1, 2.5, 4])],
    ],
    remix: [plates(), rematch(), selfie(), plates(true), tread([0, 1.5], 4), rematch(), copy([0, 1, 2]), selfie(1), rope(true), rematch(true), plates(true), rematch()],
  },
  freya: {
    bpm: 116,
    remixBpm: 120,
    scenes: [
      // (each: its name, it shows itself, and three tries)
      [title('plates'), plates(), plates(), plates(), plates(true)],
      [title('pushups'), pushups(), pushups(), pushups(), pushups(true)],
      [title('medball'), medball(), medball(), medball(), faster()],
      [title('squat'), squat(), squat(), squat(), squat()],
      [title('boxes'), boxes([0, 1.5, 3]), boxes([0, 1.5, 3]), boxes([0, 1.5, 3]), boxes([0, 1, 2.5])],
      [title('shaker'), shaker(), shaker(), shaker(), shaker()],
    ],
    // a while in each one, harder as it goes
    song: [
      ...[plates(), plates(), plates(true), plates(true)],
      ...[opens(pushups()), pushups(), pushups(true), pushups(true)],
      ...[opens(medball()), medball(), faster()],
      ...[opens(squat()), squat(), squat(), squat()],
      ...[boxes([0, 1.5, 3]), boxes([0, 1, 2.5])],
      ...[shaker(), shaker()],
    ],
    // eight beats (four seconds) in each one
    remix: [
      ...[plates(), plates(true)],
      ...[opens(pushups()), pushups()],
      boxes([0, 1.5, 3]),
      faster(),
      ...[opens(squat()), squat()],
      shaker(),
      ...[plates(true), plates(true)],
      ...[opens(pushups()), pushups(true)],
      shaker(),
    ],
  },
} satisfies Record<string, SongDef>;
export type SongId = keyof typeof SONGS;
/** The songs on the menu's Music games: each girl's, by her id (`gym` isn't one: it's nobody's) */
export const hasSong = (girl: string): girl is SongId => girl !== 'gym' && girl in SONGS;
