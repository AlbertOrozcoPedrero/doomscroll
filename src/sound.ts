/**
 * Every sound of the game, and its song. Buttons need nothing (components/Pressable.tsx sounds by itself, as it vibrates);
 * everything else says what happened: `sound('like')`. What each one is made of: scripts/make-sounds.ts.
 * It's quiet when the phone is on silent, and plays along with your own music. Settings: state/feel.ts.
 */
import { Asset } from 'expo-asset';
import type { AudioPlayer } from 'expo-audio';
import { Platform } from 'react-native';
import { SOUNDS } from './sounds.generated';
import { useFeel, volumeOf } from './state/feel';

export type SoundName = keyof typeof SOUNDS;

// (asked for here, not at the top: an app built without it must still open, only silent)
const audio = () => require('expo-audio') as typeof import('expo-audio');
const MODE = { playsInSilentMode: false, interruptionMode: 'mixWithOthers', shouldPlayInBackground: false } as const;
/**
 * `then`, once the file is on the phone (at once if it is). Always this before making a player: one made while its file
 * is still coming is empty, and a play() asked of it is lost for good.
 */
function whenHere(file: number, then: () => void) {
  if (Platform.OS === 'web') return then();
  const asset = Asset.fromModule(file);
  if (asset.downloaded) return then();
  asset.downloadAsync().then(then).catch(() => {});
}

// ---------------- sound effects ----------------
/** the same sound this many times at once, at most */
const VOICES = 3;
type Voice = { player: AudioPlayer; /** it's playing until then */ until: number; rewind?: ReturnType<typeof setTimeout> };
const voices: Partial<Record<SoundName, Voice[]>> = {};
const newVoice = (name: SoundName): Voice => {
  // (the phone's sound stays on between two of them: turning it on takes a moment)
  const v = { player: audio().createAudioPlayer(SOUNDS[name].file, { keepAudioSessionActive: true }), until: 0 };
  (voices[name] ??= []).push(v);
  return v;
};

let count = 0;
/** how many so far (a button whose action already sounded doesn't add its own) */
export const soundCount = () => count;

/** a sound whose file wasn't here yet still plays if it comes this soon (later, its moment is over) */
const LATE_MS = 400;

export function sound(name: SoundName) {
  count++;
  if (!useFeel.getState().effects) return;
  const asked = Date.now();
  try {
    whenHere(SOUNDS[name].file, () => Date.now() - asked < LATE_MS && play(name));
  } catch {
    // no sound: the game goes on
  }
}

function play(name: SoundName) {
  const { effects } = useFeel.getState();
  try {
    const now = Date.now();
    const all = voices[name] ?? [];
    const v = all.find((x) => x.until <= now) ?? (all.length < VOICES ? newVoice(name) : all.reduce((a, b) => (b.until < a.until ? b : a)));
    clearTimeout(v.rewind);
    if (v.until > now) void v.player.seekTo(0).catch(() => {});
    v.player.volume = volumeOf(effects);
    v.player.play();
    v.until = now + SOUNDS[name].ms + 150;
    // back to its start now, so the next time it starts at once
    v.rewind = setTimeout(() => {
      try {
        v.player.pause();
        void v.player.seekTo(0).catch(() => {});
      } catch {
        // gone
      }
    }, SOUNDS[name].ms + 100);
  } catch {
    // no sound: the game goes on
  }
}

/** The notes a hit's numbers climb: how many there are, and which one the nth number gets. Each a bit higher, by less and less: it nears the top and never passes it */
const NOTES = [0, 2, 4, 5, 7, 9, 11, 12, 14];
const EASE = 30;
export const scoreStep = (n: number) => {
  const p = NOTES[NOTES.length - 1] * (1 - Math.exp(-n / EASE));
  return NOTES.reduce((best, x, i) => (Math.abs(x - p) < Math.abs(NOTES[best] - p) ? i : best), 0);
};
/** A number lands in a hit's score: the nth */
export const scoreSound = (kind: 'dopamine' | 'rush' | 'times', n: number) => sound(`${kind}${scoreStep(n)}` as SoundName);

/** Clout you earn, this much at once: a coin, or a handful of them */
export const cloutSound = (n: number) => sound(n > 5 ? 'cloutMany' : 'clout');

// ---------------- the song ----------------
const SONG = require('../assets/music/night-lofi.m4a');
/** while a hit scores: this much of it, and how long it takes to get there and back */
const LOW = 0.3;
const DOWN_MS = 400;
const UP_MS = 1200;
let song: AudioPlayer | null = null;
/** the game is open (startSound) */
let open = false;
/** a minigame has its own music */
let held = false;
let level = 1;
let fading: ReturnType<typeof setInterval> | undefined;
const songVolume = () => volumeOf(useFeel.getState().music) * level;

function playSong() {
  const wanted = () => open && !held && useFeel.getState().music > 0;
  try {
    if (!wanted()) return song?.pause();
    whenHere(SONG, () => {
      if (!wanted()) return;
      if (!song) {
        song = audio().createAudioPlayer(SONG, { keepAudioSessionActive: true });
        song.loop = true;
      }
      song.volume = songVolume();
      song.play();
    });
  } catch {
    song = null;
  }
}

/** The song goes down (a hit scores) or back up */
export function lowerSong(low: boolean) {
  clearInterval(fading);
  const to = low ? LOW : 1;
  if (!song || level === to) return void (level = to);
  const by = ((1 - LOW) * 50) / (low ? DOWN_MS : UP_MS);
  fading = setInterval(() => {
    level = low ? Math.max(to, level - by) : Math.min(to, level + by);
    try {
      if (song) song.volume = songVolume();
    } catch {
      // gone
    }
    if (level === to) clearInterval(fading);
  }, 50);
}

/** A minigame with its own music starts (the song stops) or ends (it goes on) */
export function holdSong(on: boolean) {
  held = on;
  if (!open) return;
  // (it may have changed how the game's sound mixes)
  if (!on) audio().setAudioModeAsync(MODE).catch(() => {});
  playSong();
}

/** Once, as the game opens: the song starts, and the sound effects get ready (one by one, so nothing waits for them) */
export function startSound() {
  try {
    audio().setAudioModeAsync(MODE).catch(() => {});
  } catch {
    return;
  }
  open = true;
  playSong();
  useFeel.subscribe((now, was) => {
    if (now.music !== was.music) playSong();
  });
  // (a browser plays nothing until you touch the page)
  if (Platform.OS === 'web') for (const e of ['pointerdown', 'keydown']) window.addEventListener(e, () => playSong(), { once: true });
  const names = Object.keys(SOUNDS) as SoundName[];
  const ready = () => {
    const name = names.shift();
    if (!name) return;
    try {
      whenHere(SOUNDS[name].file, () => void (voices[name] ?? newVoice(name)));
    } catch {
      return;
    }
    setTimeout(ready, 40);
  };
  setTimeout(ready, 300);
}
