import AsyncStorage from '@react-native-async-storage/async-storage';
import { defaultWeights, newSave } from './economy';
import { SaveData } from './types';

const KEY = 'doomscroll/save/v1';

export async function loadSave(): Promise<SaveData> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return newSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const base = newSave();
    // Merge so new fields added in later versions get defaults.
    return {
      ...base,
      ...parsed,
      upgrades: { ...base.upgrades, ...parsed.upgrades },
      weights: { ...defaultWeights(), ...parsed.weights },
      stats: { ...base.stats, ...parsed.stats },
      version: 1,
    };
  } catch {
    return newSave();
  }
}

export async function writeSave(save: SaveData): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // Storage full or unavailable: the game keeps running in memory.
  }
}

export async function resetSave(): Promise<SaveData> {
  const fresh = newSave();
  await writeSave(fresh);
  return fresh;
}
