/**
 * The rhythm games: a song as phrases and notes, and how a tap is judged. Pure (no drawing, no clock of its own).
 *
 * A song (songs.ts) is a row of phrases. In each one somebody gives the cue on the beat (`calls`) and you answer
 * (`notes`): Finn throws and Freya catches, he counts and she does push-ups, he jumps up three boxes and she copies his rhythm… Every
 * scene opens with a phrase that plays itself (`demo`; before it, an empty one where its name and what to do show), then it's your turn, and the remix at the end mixes them all,
 * faster. The music is made from this very data (scripts/skip-beat-music.ts): change a song or its speed and make it
 * again (a test checks they match).
 */
import type { Balance } from '../../game/balance';
import { hash } from '../../game/rng';
import { Bar, BeatScene, SONGS, SongDef, SongId, title } from './songs';

export type BeatConfig = Balance['playables']['skipBeat'];
export type { BeatScene } from './songs';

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
  /** before the song (songs.ts `song`): it doesn't count */
  practice: boolean;
  remix: boolean;
}

export interface Note {
  id: number;
  phrase: number;
  /** seconds */
  t: number;
  demo: boolean;
  practice: boolean;
}

export interface Song {
  /** seconds of count-in before the first phrase */
  intro: number;
  phrases: Phrase[];
  notes: Note[];
  end: number;
}

/** `speed`: times as fast (the tests') */
export function newSong(id: SongId, speed = 1): Song {
  const def: SongDef = SONGS[id];
  const beat = 60 / (def.bpm * speed);
  const intro = 4 * beat;
  let t = intro;
  const phrases: Phrase[] = [];
  const add = (bar: Bar, b: number, demo: boolean, remix: boolean, practice = false) => {
    phrases.push({ ...bar, start: t, beat: b, demo, practice, remix });
    t += bar.beats * b;
  };
  for (const scene of def.scenes) {
    const shows = scene.findIndex((bar) => bar.notes.length);
    scene.forEach((bar, i) => add(bar, beat, i <= shows, false, !!def.song));
  }
  if (def.song) for (const [i, bar] of [title(def.song[0].scene), ...def.song].entries()) add(bar, beat, !i, false);
  for (const bar of def.remix) add(bar, 60 / (def.remixBpm * speed), false, true);
  const notes = phrases.flatMap((p, i) => p.notes.map((n) => ({ phrase: i, t: p.start + n * p.beat, demo: p.demo, practice: p.practice }))).map((n, id) => ({ ...n, id }));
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

/** You're still learning it: the practice, or in a song without one, while a scene shows itself and on your first go at it. Only then the screen shows when to tap (BeatLane.tsx); after that you're on your own. */
export function learning(song: Song, i: number) {
  const shows = (p?: Phrase) => !!p?.demo && p.notes.length > 0;
  return song.phrases[i].practice || shows(song.phrases[i]) || shows(song.phrases[i - 1]);
}

/** What's going on: only a title, it shows itself, you practise, the song is about to start, it's your turn */
export type Turn = 'title' | 'watch' | 'practice' | 'song' | 'yours';
/** Every moment that changes, in order. In some scenes you answer halfway: the first half is to watch. */
export function turns(song: Song): { t: number; turn: Turn }[] {
  const out: { t: number; turn: Turn }[] = [];
  const add = (t: number, turn: Turn) => out[out.length - 1]?.turn !== turn && out.push({ t, turn });
  song.phrases.forEach((p) => {
    if (!p.notes.length) return add(p.start, p.practice ? 'title' : 'song');
    if (p.demo) return add(p.start, 'watch');
    const answer = p.scene === 'copy' || p.scene === 'boxes' ? 3.6 * p.beat : 0;
    if (answer) add(p.start, 'watch');
    add(p.start + answer, p.practice ? 'practice' : 'yours');
  });
  return out;
}

export type Hit = 'perfect' | 'ok' | 'miss';
export interface Play {
  /** what happened to each note, when, and how late it was judged to be (note id → …) */
  hits: Record<number, { hit: Hit; at: number; off: number }>;
  /** seconds: how late your taps get here (the phone's sound and screen, and you), from the practice; taps are judged without it */
  delay: number;
  /** how late each tap of the practice was */
  offs: number[];
  /** taps on nothing in the song, and when the last one was (in the practice too) */
  strays: number;
  strayAt?: number;
  /** notes lost to a tap on nothing just before them */
  spoiled: Record<number, true>;
  /** missed notes whose late tap has come already */
  late: Record<number, true>;
  /** tries of the practice (phrases) you got right, or skipped; and the one that's being repeated */
  done: Record<number, true>;
  again?: number;
}
/** `delay`: what's known already, from another time */
export const newPlay = (delay = 0): Play => ({ hits: {}, delay, offs: [], strays: 0, spoiled: {}, late: {}, done: {} });

const reach = (n: Note, cfg: BeatConfig) => (n.practice ? cfg.learn : cfg.ok);
/** This many taps of the practice before it says anything */
const ENOUGH = 5;
/** A tap of the practice, this late: the middle one of them all is your delay */
function learnDelay(play: Play, off: number, cfg: BeatConfig) {
  play.offs.push(off);
  if (play.offs.length < ENOUGH) return;
  const mid = [...play.offs].sort((a, b) => a - b)[play.offs.length >> 1];
  play.delay = Math.max(-cfg.maxDelay, Math.min(cfg.maxDelay, mid));
}

/** Time goes on: the demo's notes play themselves, and yours that went by untouched are missed. Returns what's new. */
export function passBeat(play: Play, song: Song, t: number, cfg: BeatConfig): Hit[] {
  const out: Hit[] = [];
  for (const n of song.notes) {
    if (play.hits[n.id]) continue;
    if (n.t > t) break;
    if (n.demo) play.hits[n.id] = { hit: 'perfect', at: n.t, off: 0 };
    else if (t - play.delay - n.t > reach(n, cfg)) play.hits[n.id] = { hit: 'miss', at: t, off: t - play.delay - n.t };
    else continue;
    out.push(play.hits[n.id].hit);
  }
  return out;
}

/**
 * A tap: the closest note of yours it can reach. null = nothing there, and then it costs: it counts against you and your
 * next note is lost if it was about to come (so tapping at random gets you nowhere). Free while a scene shows itself.
 */
export function tapBeat(play: Play, song: Song, at: number, cfg: BeatConfig): Hit | null {
  // (without your delay: when you meant it)
  const t = at - play.delay;
  let best: Note | null = null;
  for (const n of song.notes) if (!n.demo && !play.hits[n.id] && !play.spoiled[n.id] && Math.abs(n.t - t) <= reach(n, cfg) && (!best || Math.abs(n.t - t) < Math.abs(best.t - t))) best = n;
  if (!best) {
    const p = song.phrases[phraseAt(song, t)];
    if (t < song.intro || p.demo || t >= song.end) return null;
    const mine = song.notes.filter((n) => !n.demo);
    if (mine.some((n) => play.hits[n.id] && play.hits[n.id].hit !== 'miss' && at - play.hits[n.id].at < cfg.bounce)) return null;
    const gone = mine.find((n) => play.hits[n.id]?.hit === 'miss' && !play.spoiled[n.id] && !play.late[n.id] && t - n.t <= cfg.late);
    if (gone) {
      play.late[gone.id] = true;
      return null;
    }
    if (!p.practice) play.strays += 1;
    play.strayAt = at;
    const next = mine.find((n) => !play.hits[n.id] && n.t > t);
    if (next && next.t - t <= cfg.spoil * p.beat) play.spoiled[next.id] = true;
    return null;
  }
  const hit: Hit = Math.abs(best.t - t) <= cfg.perfect ? 'perfect' : 'ok';
  play.hits[best.id] = { hit, at, off: t - best.t };
  if (best.practice) learnDelay(play, at - best.t, cfg);
  return hit;
}

export const endOf = (p: Phrase) => p.start + p.beats * p.beat;
/** The practice: every phrase of it that's yours is a try, a heart */
const isTry = (p?: Phrase) => !!p?.practice && !p.demo;

/** How a try is going (null: it isn't one). One note missed or one tap on nothing and it's wrong. */
export function tryOf(play: Play, song: Song, i: number): 'going' | 'right' | 'wrong' | null {
  const p = song.phrases[i];
  if (!isTry(p)) return null;
  const mine = song.notes.filter((n) => n.phrase === i);
  if ((play.strayAt ?? -1) >= p.start || mine.some((n) => play.hits[n.id]?.hit === 'miss')) return 'wrong';
  return mine.every((n) => play.hits[n.id]) ? 'right' : 'going';
}

/** The tries of the scene you're practising, and how many you've got (null: you aren't) */
export function hearts(play: Play, song: Song, i: number): { got: number; of: number } | null {
  if (!isTry(song.phrases[i])) return null;
  let from = i;
  while (isTry(song.phrases[from - 1])) from--;
  let to = i;
  while (isTry(song.phrases[to + 1])) to++;
  return { got: i - from + (tryOf(play, song, i) === 'right' ? 1 : 0), of: to - from + 1 };
}

/** Once a frame: a try that's over and wasn't right starts again. Returns the time to go back to (null: it just goes on). */
export function settle(play: Play, song: Song, t: number): number | null {
  const i = song.phrases.findIndex((p, k) => isTry(p) && !play.done[k]);
  if (i < 0 || t < endOf(song.phrases[i])) return null;
  const how = tryOf(play, song, i);
  // (its last note can still be answered)
  if (how === 'going') return null;
  if (how === 'right') {
    play.done[i] = true;
    play.again = undefined;
    return null;
  }
  for (const n of song.notes)
    if (n.phrase >= i) {
      delete play.hits[n.id];
      delete play.spoiled[n.id];
      delete play.late[n.id];
    }
  play.strayAt = undefined;
  play.again = i;
  return song.phrases[i].start;
}

/** Leaves the exercise you're practising: the time of the next one, or of the song (null: there's no practice now) */
export function skipPractice(play: Play, song: Song, t: number): number | null {
  const i = phraseAt(song, t);
  const { practice, scene } = song.phrases[i];
  if (!practice) return null;
  const to = song.phrases.findIndex((p, k) => k > i && (!p.practice || p.scene !== scene));
  for (let k = 0; k < to; k++) play.done[k] = true;
  // (long ago, so nothing says it now)
  for (const n of song.notes) if (n.phrase < to && !play.hits[n.id]) play.hits[n.id] = { hit: 'perfect', at: -9, off: 0 };
  play.strayAt = undefined;
  play.again = undefined;
  return song.phrases[to].start;
}

export type Verdict = 'superb' | 'ok' | 'again';

/** 0–1: a perfect is worth 1, an ok `okWorth`, and every tap on nothing takes `strayCost` notes off. The practice doesn't count. */
export function beatScore(play: Play, song: Song, cfg: BeatConfig): number {
  const mine = song.notes.filter((n) => !n.demo && !n.practice);
  const got = mine.reduce((s, n) => s + (play.hits[n.id]?.hit === 'perfect' ? 1 : play.hits[n.id]?.hit === 'ok' ? cfg.okWorth : 0), 0);
  return Math.max(0, (got - play.strays * cfg.strayCost) / mine.length);
}

export const verdict = (score: number, cfg: BeatConfig): Verdict => (score >= cfg.superb ? 'superb' : score >= cfg.pass ? 'ok' : 'again');
