import AsyncStorage from '@react-native-async-storage/async-storage';
import { bossOrderFor } from './bosses';
import { defaultTagRecord, defaultTypeRecord, newSave } from './economy';
import { SaveData } from './types';

const KEY = 'doomscroll/save/v3';

export async function loadSave(): Promise<SaveData> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return newSave();
    const p = JSON.parse(raw) as Partial<SaveData>;
    const base = newSave();
    // Merge so fields added in later versions get defaults.
    return {
      ...base,
      ...p,
      upgrades: { ...base.upgrades, ...p.upgrades },
      typeBias: { ...defaultTypeRecord(0), ...p.typeBias },
      tagPerks: { ...defaultTagRecord(0), ...p.tagPerks },
      likePerks: { ...defaultTagRecord(0), ...p.likePerks },
      reportWeights: { ...defaultTypeRecord(1), ...p.reportWeights },
      stats: { ...base.stats, ...p.stats },
      // followed accounts used to be plain channel ids: drop those
      followed: (p.followed ?? []).filter((a) => typeof a === 'object' && a !== null),
      saved: p.saved ?? [],
      batteryPct: p.batteryPct ?? 100,
      sleepPct: p.sleepPct ?? 0,
      apps: p.apps ?? [],
      friends: p.friends ?? [],
      friendLevels: p.friendLevels ?? {},
      items: p.items ?? [],
      nextNightBuffs: p.nextNightBuffs ?? [],
      bossOrder: p.bossOrder?.length ? p.bossOrder : bossOrderFor(p.seed ?? base.seed),
      history: p.history ?? [],
      runWon: p.runWon ?? false,
      weekSeen: p.weekSeen ?? {},
      weekLiked: p.weekLiked ?? {},
      meta: { ...base.meta, ...p.meta },
      version: 3,
    };
  } catch {
    return newSave();
  }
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
