/** What you hear and feel (Settings): how loud the music and the sound effects are, and whether it vibrates. Kept on this device, apart from the run */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

/** a volume goes from 0 (off) to this */
export const LEVELS = 10;
export type Feel = { music: number; effects: number; vibration: boolean };
const KEY = 'doomscroll.feel';
const FIRST: Feel = { music: 9, effects: 10, vibration: true };

export const useFeel = create<Feel>()(() => FIRST);

/** A level as a player's volume. Each one down is 3 dB quieter, so every step sounds like the same change */
export const volumeOf = (level: number) => (level <= 0 ? 0 : 10 ** ((3 * (level - LEVELS)) / 20));

const levelIn = (kept: unknown, first: number) => (typeof kept === 'number' && kept >= 0 && kept <= LEVELS ? Math.round(kept) : kept === false ? 0 : first);

export async function loadFeel(): Promise<void> {
  try {
    const kept = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}');
    useFeel.setState({ music: levelIn(kept.music, FIRST.music), effects: levelIn(kept.effects, FIRST.effects), vibration: kept.vibration !== false });
  } catch {
    // nothing kept, or it can't be read: as it comes
  }
}

export function setFeel(change: Partial<Feel>) {
  useFeel.setState(change);
  AsyncStorage.setItem(KEY, JSON.stringify(useFeel.getState())).catch(() => {});
}
