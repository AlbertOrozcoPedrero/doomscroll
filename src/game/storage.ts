import AsyncStorage from '@react-native-async-storage/async-storage';
import { newRun, newSave } from './economy';
import { DEFAULT_LOCATION, isLocationId } from './locations';
import { SaveData } from './types';

const KEY = 'doomscroll/save/v3';

export async function loadSave(): Promise<SaveData> {
  let raw: string | null = null;
  try {
    raw = await AsyncStorage.getItem(KEY);
    if (!raw) return newSave();
    return migrateSave(JSON.parse(raw) as Partial<SaveData>);
  } catch {
    // never lose a save silently: keep the unreadable one aside before starting fresh
    if (raw) await AsyncStorage.setItem(`${KEY}/broken`, raw).catch(() => {});
    return newSave();
  }
}

/** The save format this version writes (types.ts SaveData.version) */
export const SAVE_VERSION = 6;

/**
 * Brings a stored save up to date. One from this version gets defaults for any field it lacks. Anything older
 * (before the cleanup of Nov 2026: apps, shares, saves, the battery, the old categories…) starts a new run,
 * keeping the meta stats, difficulty and location (like after a game over).
 */
export function migrateSave(raw: Partial<SaveData>): SaveData {
  const base = newSave();
  if ((raw as { version?: number }).version === SAVE_VERSION) {
    const location = isLocationId(raw.location) ? raw.location : DEFAULT_LOCATION;
    return { ...base, ...raw, location, upgrades: { ...base.upgrades, ...raw.upgrades }, stats: { ...base.stats, ...raw.stats }, meta: { ...base.meta, ...raw.meta }, version: SAVE_VERSION };
  }
  return newRun({
    ...base,
    difficulty: raw.difficulty ?? base.difficulty,
    location: isLocationId(raw.location) ? raw.location : DEFAULT_LOCATION,
    upgradeMode: raw.upgradeMode ?? base.upgradeMode,
    meta: { ...base.meta, ...raw.meta },
  });
}

export async function writeSave(save: SaveData): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // Storage unavailable: keep playing in memory.
  }
}

export async function resetSave(): Promise<SaveData> {
  const fresh = newSave();
  await writeSave(fresh);
  return fresh;
}
