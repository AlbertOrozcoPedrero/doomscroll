import { FRIEND_MAP } from './friends';
import { OBJECT_MAP } from './objects';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { newRun, newSave } from './economy';
import { DEFAULT_LOCATION, isLocationId } from './locations';
import { SaveData } from './types';
import { PACK_MAP } from './shop';
import { picFromIndex, pinDeckArt } from './postArt';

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
export const SAVE_VERSION = 8;

/**
 * Brings a stored save up to date. One from this version gets defaults for any field it lacks, and loses any pack
 * the game doesn't have. Anything older starts a new run, keeping the meta stats, difficulty and location (like
 * after a game over): v7 is from before the old friends and items were removed (15 Dec 2026), v6 from before their
 * roster was emptied (30 Nov 2026), older ones from before the cleanup of apps, shares, saves, the battery and the
 * old categories.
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

/**
 * Friends and objects renamed: with their hashtag (19 Dec 2026: #relatable and #motivation, were onrepeat /
 * sponsored), the ×2 friends that became +2 Mult (19 Dec 2026: `bw.seen.x2` → `bw.like.2`), and the friends whose
 * number went up (25 Dec 2026: `viral.seen.10` → `viral.seen.40`)
 */
const RETUNED: Record<string, string> = {
  'bw.seen.10': 'bw.seen.15', 'bw.like.2': 'bw.like.3',
  'sparkle.seen.10': 'sparkle.seen.15', 'sparkle.like.2': 'sparkle.like.3',
  'motivation.seen.10': 'motivation.seen.15', 'motivation.like.2': 'motivation.like.3',
  'goldhour.seen.10': 'goldhour.seen.20', 'goldhour.like.2': 'goldhour.like.4',
  'hyped.seen.10': 'hyped.seen.20', 'hyped.seen.15': 'hyped.seen.20', 'hyped.like.2': 'hyped.like.4', 'hyped.like.3': 'hyped.like.4',
  'trending.seen.10': 'trending.seen.30', 'trending.seen.20': 'trending.seen.30', 'trending.like.2': 'trending.like.6', 'trending.like.4': 'trending.like.6',
  'viral.seen.10': 'viral.seen.40', 'viral.seen.30': 'viral.seen.40', 'viral.like.2': 'viral.like.8', 'viral.like.6': 'viral.like.8',
  'relatable.seen.10': 'relatable.seen.25', 'relatable.like.2': 'relatable.like.5',
  'duet.seen.10': 'duet.seen.30', 'duet.seen.20': 'duet.seen.30', 'duet.like.2': 'duet.like.6', 'duet.like.4': 'duet.like.6',
};
const renamed = (old: string) => {
  const id = old.replace(/^(make\.)?onrepeat\b/, '$1relatable').replace(/^(make\.)?sponsored\b/, '$1motivation').replace(/\.seen\.x2$/, '.like.2');
  return RETUNED[id] ?? id;
};

/** Drops packs, friends and objects the game doesn't have; a kept picture by its old index becomes its id */
function withoutUnknownCards(raw: SaveData): SaveData {
  const shop = raw.shop && {
    ...raw.shop,
    friends: raw.shop.friends?.map((o) => ({ ...o, friend: renamed(o.friend) })),
    objects: raw.shop.objects?.map((o) => ({ ...o, object: renamed(o.object) })),
    gift: raw.shop.gift && { ...raw.shop.gift, boxes: raw.shop.gift.boxes.map((b) => ({ ...b, friend: renamed(b.friend) })) },
  };
  const s: SaveData = {
    ...raw,
    friends: (raw.friends ?? []).map(renamed),
    objects: (raw.objects ?? []).map(renamed),
    objectPack: raw.objectPack && { ...raw.objectPack, objects: raw.objectPack.objects.map(renamed) },
    shop,
  };
  return {
    ...s,
    // (a run from before every post had a picture: they get theirs now)
    deck: pinDeckArt(
      (s.deck ?? []).map(({ pic, ...c }) => {
        const id = pic === undefined ? undefined : picFromIndex(c.type, pic);
        return id ? { ...c, pic: id } : c;
      }),
      s.seed ?? 0,
    ),
    friends: (s.friends ?? []).filter((id) => FRIEND_MAP[id]),
    objects: (s.objects ?? []).filter((id) => OBJECT_MAP[id]),
    objectPack: s.objectPack && s.objectPack.objects.every((id) => OBJECT_MAP[id]) ? s.objectPack : null,
    openPack: s.openPack && PACK_MAP[s.openPack.pack.id] ? s.openPack : s.openPack?.pack.id === 'prize' ? s.openPack : null,
    shop: s.shop ? { ...s.shop, packs: s.shop.packs.filter((p) => PACK_MAP[p.packId]) } : s.shop,
  };
}

export async function writeSave(save: SaveData): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // Storage unavailable: keep playing in memory.
  }
}

