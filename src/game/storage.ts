import AsyncStorage from '@react-native-async-storage/async-storage';
import { newRun, newSave } from './economy';
import { DEFAULT_LOCATION, isLocationId } from './locations';
import { SaveData } from './types';
import { FRIEND_MAP } from './friends';
import { isItemKey } from './items';
import { PACK_MAP } from './shop';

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
export const SAVE_VERSION = 7;

/**
 * Brings a stored save up to date. One from this version gets defaults for any field it lacks, and loses any friend,
 * item or pack the game doesn't have (e.g. sample cards). Anything older starts a new run, keeping the meta stats,
 * difficulty and location (like after a game over): v6 is from before the cleanup of the friends and items
 * (30 Nov 2026), older ones from before the cleanup of apps, shares, saves, the battery and the old categories.
 */
export function migrateSave(raw: Partial<SaveData>): SaveData {
  const base = newSave();
  if ((raw as { version?: number }).version === SAVE_VERSION) {
    const location = isLocationId(raw.location) ? raw.location : DEFAULT_LOCATION;
    const s: SaveData = { ...base, ...raw, location, upgrades: { ...base.upgrades, ...raw.upgrades }, stats: { ...base.stats, ...raw.stats }, meta: { ...base.meta, ...raw.meta }, version: SAVE_VERSION };
    return withoutUnknownCards(s);
  }
  return newRun({
    ...base,
    difficulty: raw.difficulty ?? base.difficulty,
    location: isLocationId(raw.location) ? raw.location : DEFAULT_LOCATION,
    upgradeMode: raw.upgradeMode ?? base.upgradeMode,
    meta: { ...base.meta, ...raw.meta },
  });
}

/** Drops friends, items and packs the game doesn't have (a save written with the sample cards loaded, say) */
function withoutUnknownCards(s: SaveData): SaveData {
  return {
    ...s,
    friends: s.friends.filter((id) => FRIEND_MAP[id]),
    items: s.items.filter(isItemKey),
    openPack: s.openPack && PACK_MAP[s.openPack.pack.id] ? s.openPack : s.openPack?.pack.id === 'prize' ? s.openPack : null,
    shop: s.shop ? { ...s.shop, offers: s.shop.offers.filter((o) => (o.kind === 'friends' ? FRIEND_MAP[o.key] : o.kind === 'items' ? isItemKey(o.key) : true)), packs: s.shop.packs.filter((p) => PACK_MAP[p.packId]) } : s.shop,
  };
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
