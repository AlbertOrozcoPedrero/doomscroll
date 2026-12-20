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
import { create } from 'zustand';
import { VOICE_CLIPS } from '../components/voices.generated';
import type { VoiceSlot } from '../game/girlVoices';
import { VOICE_COOLDOWN_MS } from '../game/voiceCues';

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
} as const;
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

interface SoundPrefs {
  sfx: boolean;
  voices: boolean;
  set: (p: Partial<Pick<SoundPrefs, 'sfx' | 'voices'>>) => void;
}
export const useSoundPrefs = create<SoundPrefs>()((set, get) => ({
  sfx: true,
  voices: true,
  set: (p) => {
    set(p);
    const { sfx, voices } = get();
    AsyncStorage.setItem(PREFS_KEY, JSON.stringify({ sfx, voices })).catch(() => {});
  },
}));

let ready = false;
/** Load the saved choices and set how the game's audio mixes (once, at start) */
export async function initSound() {
  if (ready) return;
  ready = true;
  try {
    const raw = await AsyncStorage.getItem(PREFS_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      useSoundPrefs.setState({ sfx: p.sfx !== false, voices: p.voices !== false });
    }
  } catch {}
  setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers', shouldPlayInBackground: false }).catch(() => {});
}

const sfxPlayers: Partial<Record<SfxKind, AudioPlayer>> = {};
export function playSfx(kind: SfxKind) {
  if (!useSoundPrefs.getState().sfx) return;
  try {
    const p = (sfxPlayers[kind] ??= createAudioPlayer(SFX[kind]));
    p.seekTo(0).catch(() => {});
    p.play();
  } catch {}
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
    voicePlayer.play();
    lastVoiceAt = now;
    return true;
  } catch {
    return false;
  }
}
