/**
 * The game's sounds: the interface sounds (assets/sfx, Kenney's "Interface Sounds", CC0) and the girls' voices
 * (assets/voices, src/game/girlVoices.ts). Both can be switched off in Settings; the choice is kept on the device,
 * apart from the run's save (abandoning a run doesn't reset it).
 *
 * One voice at a time: a new line stops the one playing. `playVoice` keeps a cooldown for lines that aren't `always`
 * (voiceCues.ts). The game follows the phone's silent switch and plays along with the player's own music.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { VOICE_CLIPS } from '../components/voices.generated';
import type { VoiceSlot } from '../game/girlVoices';
import { VOICE_COOLDOWN_MS } from '../game/voiceCues';
import type { ScoreSound } from '../components/HandScoreLayer';

export const SFX = {
  select: require('../../assets/sfx/select.mp3'),
  light: require('../../assets/sfx/light.mp3'),
  like: require('../../assets/sfx/like.mp3'),
  heavy: require('../../assets/sfx/heavy.mp3'),
  success: require('../../assets/sfx/success.mp3'),
  cashout: require('../../assets/sfx/cashout.mp3'),
  warning: require('../../assets/sfx/warning.mp3'),
  error: require('../../assets/sfx/error.mp3'),
  burst: require('../../assets/sfx/burst.mp3'),
  crack: require('../../assets/sfx/crack.mp3'),
  // the cash out's opening (the whoosh, lower)
  open: require('../../assets/sfx/score/open.mp3'),
} as const;
/** the cash out's tick, a semitone higher each (Kenney tick_001): the pot's numbers climb them, first to last */
const TICKS = [
  require('../../assets/sfx/score/tick0.mp3'),
  require('../../assets/sfx/score/tick1.mp3'),
  require('../../assets/sfx/score/tick2.mp3'),
  require('../../assets/sfx/score/tick3.mp3'),
  require('../../assets/sfx/score/tick4.mp3'),
  require('../../assets/sfx/score/tick5.mp3'),
  require('../../assets/sfx/score/tick6.mp3'),
  require('../../assets/sfx/score/tick7.mp3'),
  require('../../assets/sfx/score/tick8.mp3'),
  require('../../assets/sfx/score/tick9.mp3'),
  require('../../assets/sfx/score/tick10.mp3'),
  require('../../assets/sfx/score/tick11.mp3'),
];
export type SfxKind = keyof typeof SFX;
/** each haptic moment's sound (a like is the medium tap) */
export const HAPTIC_SFX: Record<'select' | 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error', SfxKind> = {
  select: 'select',
  light: 'light',
  medium: 'like',
  heavy: 'heavy',
  success: 'success',
  warning: 'warning',
  error: 'error',
};

const PREFS_KEY = 'doomscroll/sound/v1';

/** on/off and a volume from 1 to 10 for each kind of sound */
interface SoundPrefs {
  sfx: boolean;
  voices: boolean;
  music: boolean;
  sfxVol: number;
  voicesVol: number;
  musicVol: number;
  set: (p: Partial<Omit<SoundPrefs, 'set'>>) => void;
}
const PREF_KEYS = ['sfx', 'voices', 'music', 'sfxVol', 'voicesVol', 'musicVol'] as const;
export const VOLUME_MAX = 10;
/**
 * How loud each kind of sound is at level 10 (the player's volume is 1). The music sits well under the rest: it's
 * mastered loud and plays the whole time, and the voices have to be heard over it.
 */
export const VOLUME_TOP = { sfx: 0.5, voices: 0.7, music: 0.25 } as const;
/** each step down is this much quieter (3 dB: each sounds like the same change, and 1 is still heard) */
const STEP_DB = 3;
/** a level 1–10 → the player's volume */
export const vol = (kind: keyof typeof VOLUME_TOP, level: number) =>
  VOLUME_TOP[kind] * 10 ** ((STEP_DB * (Math.max(1, Math.min(VOLUME_MAX, level)) - VOLUME_MAX)) / 20);
export const useSoundPrefs = create<SoundPrefs>()((set, get) => ({
  sfx: true,
  voices: true,
  music: true,
  sfxVol: 10,
  voicesVol: 10,
  musicVol: 7,
  set: (p) => {
    set(p);
    const st = get();
    AsyncStorage.setItem(PREFS_KEY, JSON.stringify(Object.fromEntries(PREF_KEYS.map((k) => [k, st[k]])))).catch(() => {});
    if (p.music === false) stopMusic();
    if (p.music === true) playCurrent();
    if (p.musicVol !== undefined && musicPlayer) musicPlayer.volume = vol('music', p.musicVol);
    if (p.voicesVol !== undefined && voicePlayer) voicePlayer.volume = vol('voices', p.voicesVol);
  },
}));

let ready: Promise<void> | null = null;
/** Load the saved choices and set how the game's audio mixes (once, at start) */
export function initSound() {
  return (ready ??= loadPrefs());
}
async function loadPrefs() {
  try {
    const raw = await AsyncStorage.getItem(PREFS_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      const level = (v: unknown, d: number) => (typeof v === 'number' && v >= 1 && v <= VOLUME_MAX ? Math.round(v) : d);
      useSoundPrefs.setState({
        sfx: p.sfx !== false,
        voices: p.voices !== false,
        music: p.music !== false,
        sfxVol: level(p.sfxVol, 10),
        voicesVol: level(p.voicesVol, 10),
        musicVol: level(p.musicVol, 7),
      });
    }
  } catch {}
  setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers', shouldPlayInBackground: false }).catch(() => {});
}

const sfxPlayers: Partial<Record<SfxKind, AudioPlayer>> = {};
export function playSfx(kind: SfxKind) {
  if (!useSoundPrefs.getState().sfx) return;
  try {
    const p = (sfxPlayers[kind] ??= createAudioPlayer(SFX[kind]));
    p.volume = vol('sfx', useSoundPrefs.getState().sfxVol);
    p.seekTo(0).catch(() => {});
    p.play();
  } catch {}
}

/** ticks closer than this wait their turn (two numbers landing together still sound as two) */
export const TICK_GAP_MS = 90;
/** The tick for the nth of `of` numbers to land: the lowest first, the highest last */
export const tickIndex = (n: number, of: number) => (of <= 1 ? 0 : Math.round((Math.min(n, of - 1) * (TICKS.length - 1)) / (of - 1)));
/** When a tick asked for `now` plays, the last one having played at `last` */
export const tickAt = (now: number, last: number) => Math.max(now, last + TICK_GAP_MS);

const tickPlayers: AudioPlayer[] = [];
let lastTick = -Infinity;
/** A cash out's sound (HandScoreLayer ScoreSound): its opening, a big pot's name, a number landing, its total */
export function playScoreSound(cue: ScoreSound, n: number, of: number) {
  if (cue === 'open') return playSfx('open');
  if (cue === 'name' || cue === 'total') return playSfx('heavy');
  if (!useSoundPrefs.getState().sfx) return;
  const i = tickIndex(n, of);
  const now = Date.now();
  const at = tickAt(now, lastTick);
  lastTick = at;
  const play = () => {
    try {
      const p = (tickPlayers[i] ??= createAudioPlayer(TICKS[i]));
      p.volume = vol('sfx', useSoundPrefs.getState().sfxVol);
      p.seekTo(0).catch(() => {});
      p.play();
    } catch {}
  };
  if (at > now) setTimeout(play, at - now);
  else play();
}

let voicePlayer: AudioPlayer | null = null;
let lastVoiceAt = -Infinity;
/** Her line, if she has it and voices are on. Returns whether it played. */
export function playVoice(girl: string, slot: VoiceSlot, opts: { always?: boolean; now?: number } = {}): boolean {
  if (!useSoundPrefs.getState().voices) return false;
  const clip = VOICE_CLIPS[girl]?.[slot];
  if (clip === undefined) return false;
  const now = opts.now ?? Date.now();
  if (!opts.always && now - lastVoiceAt < VOICE_COOLDOWN_MS) return false;
  try {
    if (voicePlayer) voicePlayer.replace(clip);
    else voicePlayer = createAudioPlayer(clip);
    voicePlayer.volume = vol('voices', useSoundPrefs.getState().voicesVol);
    voicePlayer.play();
    lastVoiceAt = now;
    return true;
  } catch {
    return false;
  }
}

/**
 * The game's music (assets/music; TRIAL: CC0 tracks from OpenGameArt plus one made in code by
 * scripts/compose-night-song.ts): one playlist, started when the menu first shows and playing everywhere after,
 * each song once and then the next, round and round. A new song shows its name (NowPlaying). Settings can switch it
 * off or skip to the next song.
 */
export const MUSIC = [
  { title: 'Night Lo-fi (made in code)', author: 'Claude', file: require('../../assets/music/night-lofi-claude.mp3') },
  { title: 'Nighttime Solitude', author: 'celestialghost8', file: require('../../assets/music/nighttime-solitude.mp3') },
  { title: 'Starlight City', author: 'Zane Little Music', file: require('../../assets/music/starlight-city.mp3') },
  { title: 'Wednesday Night', author: 'Zane Little Music', file: require('../../assets/music/wednesday-night.mp3') },
  { title: 'Yoiyami Core Theme', author: 'Yoiyami', file: require('../../assets/music/yoiyami-core-theme.mp3') },
  { title: 'I Dreamt Of You Last Night', author: 'Pro Sensory', file: require('../../assets/music/i-dreamt-of-you.mp3') },
  { title: 'Night Escape', author: 'Agecaf', file: require('../../assets/music/night-escape.mp3') },
  { title: 'On a Bright Night', author: 'haruta', file: require('../../assets/music/on-a-bright-night.mp3') },
  { title: 'City Loop', author: 'wipics', file: require('../../assets/music/city-loop.mp3') },
  { title: 'Cyberpunk Beauty', author: 'Tarush Singhal', file: require('../../assets/music/cyberpunk-beauty.mp3') },
  { title: 'Daydream', author: 'Adiutorium', file: require('../../assets/music/daydream.mp3') },
  { title: 'Midnight Cruiser', author: 'Zane Little Music', file: require('../../assets/music/midnight-cruiser.mp3') },
  { title: 'Since 2 A.M.', author: 'TAD', file: require('../../assets/music/since-2-am.mp3') },
  { title: 'Chill Lofi Inspired', author: 'omfgdude', file: require('../../assets/music/chill-lofi.mp3') },
  { title: 'Mocha Frapp', author: 'Pro Sensory', file: require('../../assets/music/mocha-frapp.mp3') },
  { title: 'Apple Cider', author: 'Zane Little Music', file: require('../../assets/music/apple-cider.mp3') },
];
/** `track`: the song playing (-1 before the first); `n` counts song starts, so the same song again is still news */
export const useMusic = create<{ track: number; n: number }>()(() => ({ track: -1, n: 0 }));

let musicPlayer: AudioPlayer | null = null;
let finished = false; // the end of a song reports more than once: move on once
function startTrack(i: number) {
  const track = ((i % MUSIC.length) + MUSIC.length) % MUSIC.length;
  useMusic.setState((s) => ({ track, n: s.n + 1 }));
  playCurrent();
}
function playCurrent() {
  const { track } = useMusic.getState();
  if (track < 0 || !useSoundPrefs.getState().music) return;
  finished = false;
  try {
    if (musicPlayer) musicPlayer.replace(MUSIC[track].file);
    else {
      musicPlayer = createAudioPlayer(MUSIC[track].file);
      musicPlayer.addListener('playbackStatusUpdate', (st) => {
        if (st.didJustFinish && !finished) {
          finished = true;
          nextSong();
        }
      });
    }
    musicPlayer.loop = false;
    musicPlayer.volume = vol('music', useSoundPrefs.getState().musicVol);
    musicPlayer.play();
  } catch {}
}
/** The playlist's first song, if it hasn't started (the menu calls it) */
export function startMusic() {
  initSound().then(firstSong);
}
function firstSong() {
  if (useMusic.getState().track >= 0) return;
  startTrack(0);
  // web: a browser won't play sound before the player's first tap, so try again on it
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const kick = () => {
      document.removeEventListener('pointerdown', kick, true);
      document.removeEventListener('keydown', kick, true);
      if (useSoundPrefs.getState().music) musicPlayer?.play();
    };
    document.addEventListener('pointerdown', kick, true);
    document.addEventListener('keydown', kick, true);
  }
}
export function nextSong() {
  startTrack(useMusic.getState().track + 1);
}
function stopMusic() {
  try {
    musicPlayer?.pause();
  } catch {}
}
