/**
 * The clock of Never Skip a Beat: the music itself. The player says where the music is, and the game's time follows it,
 * so what you see, what you hear and what your taps are judged by can't drift apart. Between two readings (a phone only
 * updates them now and then) time runs on by itself. Without music (it doesn't load, or a test) it's a plain clock.
 */
import type { AudioPlayer } from 'expo-audio';
import { holdSong } from '../../sound';
import { useFeel, volumeOf } from '../../state/feel';

/** wait this long for the music to start before going on without it */
const WAIT_MS = 2500;
/** further off than this: jump to the music; closer: slide towards it */
const JUMP = 0.08;
const SLIDE = 0.12;
/** the music takes a moment to go somewhere else: wait for it, but not longer than this */
const SEEK_MS = 600;

/** How late your taps get here (seconds), as the last music game you played found out (since the app opened): the next one starts with it */
export const tapDelay = { known: 0 };

export interface BeatClock {
  /** seconds into the song now (0 until it starts) */
  now: () => number;
  /** once a frame: listen where the music is */
  tick: () => number;
  /** the music goes to `to` (seconds into the song), and time stands still until it's there */
  seek: (to: number) => void;
  /** on its way there */
  seeking: () => boolean;
  /** the app was away: go on from where the music stopped */
  resume: () => void;
  stop: () => void;
}

export function beatClock(source: number | null): BeatClock {
  let player: AudioPlayer | null = null;
  // (the game's own song waits)
  holdSong(true);
  try {
    if (source !== null) {
      // (asked for here, not at the top: an app built without it must still open, only silent)
      const { createAudioPlayer, setAudioModeAsync } = require('expo-audio') as typeof import('expo-audio');
      // like the rest of the phone's games: quiet when the phone is on silent, and only while the game is open
      setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'doNotMix', shouldPlayInBackground: false }).catch(() => {});
      player = createAudioPlayer(source, { updateInterval: 50 });
      player.volume = volumeOf(useFeel.getState().music);
      player.play();
    }
  } catch {
    player = null;
  }
  const born = Date.now();
  let started = source === null;
  /** song time `t` was at Date.now() `at` */
  let t = 0;
  let at = born;
  let heard = -1;
  /** going somewhere: since when (the last one asked for is the one that counts) */
  let going: number | null = null;
  let asked = 0;
  const seeking = () => going !== null && Date.now() - going < SEEK_MS;
  const now = () => (seeking() ? t : started ? t + Math.min(0.25, (Date.now() - at) / 1000) : 0);
  const drop = () => {
    try {
      player?.pause();
      player?.remove();
    } catch {
      // already gone
    }
    player = null;
  };
  return {
    now,
    seeking,
    seek: (to) => {
      t = to;
      at = Date.now();
      started = true;
      going = null;
      if (!player) return;
      going = at;
      const mine = ++asked;
      const there = () => {
        if (mine !== asked) return;
        going = null;
        at = Date.now();
        // (what it says until its next reading can be from before)
        heard = player?.currentTime ?? -1;
        if (Math.abs(heard - to) < JUMP * 3) heard = -1;
      };
      try {
        player.seekTo(to, 0, 0).then(there, there);
      } catch {
        there();
      }
    },
    tick: () => {
      if (seeking()) {
        at = Date.now();
        return t;
      }
      going = null;
      const pos = player?.playing ? player.currentTime : 0;
      if (!started) {
        if (pos > 0) started = true;
        else if (Date.now() - born > WAIT_MS) {
          drop();
          started = true;
        }
        t = pos;
        at = Date.now();
        heard = pos;
        return now();
      }
      t = now();
      at = Date.now();
      // a new reading: that's where the music is
      if (player && pos > 0 && pos !== heard) {
        heard = pos;
        const off = pos - t;
        t += Math.abs(off) > JUMP ? off : off * SLIDE;
      }
      return t;
    },
    resume: () => {
      if (player && !player.playing) player.play();
    },
    stop: () => {
      drop();
      holdSong(false);
    },
  };
}
